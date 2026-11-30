-- New reservations use a ten-minute upload window. Configured budgets may be lower.
alter table public.avy_studio_files alter column upload_until set default (now() + interval '10 minutes');

create or replace function public.avy_studio_reserve_file(p_request uuid, p_name text, p_size bigint)
returns public.avy_studio_files language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  budget public.avy_studio_storage_budget;
  existing public.avy_studio_files;
  maximum bigint;
  project_usage numeric;
  owner_usage numeric;
  owner_files integer;
begin
  if actor is null or (auth.jwt()->>'iss') is distinct from 'https://auth.avyron.ro' then
    raise exception 'Invalid Studio identity' using errcode = '42501';
  end if;
  if p_request is null or p_name is null or length(trim(p_name)) not between 1 and 255
       or p_size is null or p_size <= 0 then
    raise exception 'Invalid file reservation' using errcode = '22023';
  end if;
  if not exists (select 1 from public.avy_studio_workspaces where owner_id = actor) then
    raise exception 'Workspace required' using errcode = '42501';
  end if;
  update public.avy_studio_storage_budget set allocation_version = allocation_version + 1
    where singleton returning * into budget;
  if not found then raise exception 'Studio uploads are not configured'; end if;
  select * into existing from public.avy_studio_files where owner_id = actor and request_id = p_request;
  if found then
    if existing.original_name <> p_name or existing.expected_bytes <> p_size then
      raise exception 'Reservation key already used for a different file' using errcode = '22023';
    end if;
    return existing;
  end if;
  select file_size_limit into maximum from storage.buckets where id = 'avy-studio-clients' and public = false
    and cardinality(allowed_mime_types) > 0;
  if maximum is null or maximum <= 0 then raise exception 'Private bucket, MIME allowlist and file limit required'; end if;
  if maximum > 2097152 then raise exception 'Set the Studio bucket limit to 2 MiB or less'; end if;
  if p_size > maximum then raise exception 'File exceeds bucket limit' using errcode = '22023'; end if;
  select coalesce(sum(charged_bytes),0), coalesce(sum(charged_bytes) filter (where owner_id = actor),0), count(*) filter (where owner_id = actor)
    into project_usage, owner_usage, owner_files from public.avy_studio_files where state <> 'released';
  if owner_files >= 10 or project_usage + maximum > least(budget.project_bytes,104857600)
     or owner_usage + maximum > least(budget.workspace_bytes,10485760) then
    raise exception 'Studio storage quota exceeded';
  end if;
  insert into public.avy_studio_files(owner_id,request_id,original_name,expected_bytes,charged_bytes)
    values (actor,p_request,p_name,p_size,maximum) returning * into existing;
  return existing;
end $$;


-- Keep up to three prior versions when the content changes. A title-only edit
-- on a legacy document may keep its original size; new text must fit 32 KiB.
create function public.avy_studio_limit_document_body() returns trigger
language plpgsql set search_path = '' as $$
begin
  if octet_length(new.body) > 32768 and
    (tg_op = 'INSERT' or new.body is distinct from old.body) then
    raise exception 'Studio document exceeds 32 KiB' using errcode = '22001';
  end if;
  return new;
end $$;
create trigger limit_avy_studio_body before insert or update of body on public.avy_studio_client_documents
for each row execute function public.avy_studio_limit_document_body();

create or replace function public.avy_studio_archive_document_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.title, new.body) is not distinct from (old.title, old.body) then return null; end if;
  insert into public.avy_studio_document_history(document_id, revision, title, body)
    values (old.id, old.revision, old.title, old.body);
  delete from public.avy_studio_document_history
    where document_id = old.id and revision < (
      select h.revision from public.avy_studio_document_history h
      where h.document_id = old.id order by h.revision desc offset 2 limit 1);
  return null;
end $$;

create function public.avy_studio_file_usage()
returns table(used_bytes bigint, limit_bytes bigint, used_files bigint, file_bytes bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(f.charged_bytes) from public.avy_studio_files f
    where f.owner_id = auth.uid() and f.state <> 'released'),0)::bigint,
    least(b.workspace_bytes,10485760), (select count(*) from public.avy_studio_files f
    where f.owner_id = auth.uid() and f.state <> 'released'), s.file_size_limit
  from public.avy_studio_storage_budget b join storage.buckets s on s.id = 'avy-studio-clients'
  where b.singleton and not s.public and s.file_size_limit between 1 and 2097152
    and cardinality(s.allowed_mime_types) > 0 and auth.uid() is not null
    and auth.jwt()->>'iss' = 'https://auth.avyron.ro';
$$;
revoke all on function public.avy_studio_file_usage() from public, anon;
grant execute on function public.avy_studio_file_usage() to authenticated;

-- Retain retry metadata briefly, then reclaim it during existing maintenance.
alter table public.avy_studio_files add column released_at timestamptz;
update public.avy_studio_files set released_at = now() where state = 'released';
create index avy_studio_files_released on public.avy_studio_files(released_at) where state = 'released';
create function public.avy_studio_stamp_release() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.state = 'released' and old.state <> 'released' then new.released_at := clock_timestamp(); end if;
  return new;
end $$;
create trigger stamp_avy_studio_release before update of state on public.avy_studio_files
for each row execute function public.avy_studio_stamp_release();

create or replace function public.avy_studio_release_expired_reservations()
returns integer language plpgsql volatile security invoker set search_path = '' as $$
declare
  paths text[];
  released integer;
begin
  -- Use a fresh snapshot after locking: an upload may have just committed
  -- between the first object lookup and acquisition of the reservation lock.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Maintenance requires READ COMMITTED';
  end if;
  select array_agg(candidate.object_name) into paths from (
    select f.object_name from public.avy_studio_files f
    where f.state = 'reserved' and f.upload_until <= statement_timestamp()
      and not exists (select from storage.objects o
                      where o.bucket_id = 'avy-studio-clients' and o.name = f.object_name)
    order by f.upload_until, f.object_name
    limit 100 for update of f skip locked
  ) candidate;

  update public.avy_studio_files f set state = 'released', charged_bytes = 0
    where f.object_name = any(paths)
      and not exists (select from storage.objects o
                      where o.bucket_id = 'avy-studio-clients' and o.name = f.object_name);
  get diagnostics released = row_count;
  delete from public.avy_studio_files f using (
    select r.owner_id,r.request_id from public.avy_studio_files r
    where r.state = 'released' and r.released_at <= statement_timestamp() - interval '24 hours'
      and not exists (select from storage.objects o where o.bucket_id='avy-studio-clients' and o.name=r.object_name)
    order by r.released_at limit 100 for update of r skip locked
  ) expired where f.owner_id=expired.owner_id and f.request_id=expired.request_id;
  return released;
end $$;
-- Reclaim capacity on demand. One daily sweep suffices on idle projects with cron.
drop trigger if exists avy_studio_cleanup_before_allocation on public.avy_studio_storage_budget;
create trigger avy_studio_cleanup_before_allocation before update of allocation_version
  on public.avy_studio_storage_budget for each row execute function public.avy_studio_cleanup_before_allocation();
do $$ begin
  if exists (select from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('avy-studio-release-expired', '17 3 * * *',
      'select public.avy_studio_release_expired_reservations()');
  end if;
end $$;
