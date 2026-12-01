-- Capacity is opt-in. The operator allocates space available to this bucket after checking
-- the organization's actual Free usage. No rows here means uploads are disabled.
create table public.avy_studio_storage_budget (
  singleton boolean primary key default true check (singleton),
  project_bytes bigint not null check (project_bytes > 0),
  workspace_bytes bigint not null check (workspace_bytes between 1 and project_bytes),
  allocation_version bigint not null default 0
);
alter table public.avy_studio_storage_budget enable row level security;
revoke all on public.avy_studio_storage_budget from public, anon, authenticated;

create table public.avy_studio_files (
  owner_id uuid not null references public.avy_studio_workspaces(owner_id) on delete restrict,
  request_id uuid not null,
  original_name text not null check (length(trim(original_name)) between 1 and 255),
  expected_bytes bigint not null check (expected_bytes > 0),
  charged_bytes bigint not null,
  state text not null default 'reserved',
  upload_until timestamptz not null default (now() + interval '15 minutes'),
  object_name text generated always as (owner_id::text || '/' || request_id::text) stored,
  primary key (owner_id, request_id),
  unique (object_name),
  check ((state = 'reserved' and charged_bytes >= expected_bytes)
    or (state = 'rejected' and charged_bytes >= expected_bytes)
    or (state = 'ready' and charged_bytes = expected_bytes)
    or (state = 'released' and charged_bytes = 0))
);
alter table public.avy_studio_files enable row level security;
revoke all on public.avy_studio_files from public, anon, authenticated;
grant select on public.avy_studio_files to authenticated;
create policy own_avy_studio_file_records on public.avy_studio_files for select to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro');

-- Charge the actual bucket maximum until Storage reports the final size. This also
-- covers a sender declaring a small body and transmitting a larger object.
create function public.avy_studio_reserve_file(p_request uuid, p_name text, p_size bigint)
returns public.avy_studio_files language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  budget public.avy_studio_storage_budget;
  existing public.avy_studio_files;
  maximum bigint;
  project_usage numeric;
  owner_usage numeric;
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
  if p_size > maximum then raise exception 'File exceeds bucket limit' using errcode = '22023'; end if;
  select coalesce(sum(charged_bytes),0), coalesce(sum(charged_bytes) filter (where owner_id = actor),0)
    into project_usage, owner_usage from public.avy_studio_files where state <> 'released';
  if project_usage + maximum > budget.project_bytes or owner_usage + maximum > budget.workspace_bytes then
    raise exception 'Studio storage quota exceeded';
  end if;
  insert into public.avy_studio_files(owner_id,request_id,original_name,expected_bytes,charged_bytes)
    values (actor,p_request,p_name,p_size,maximum) returning * into existing;
  return existing;
end $$;

-- Lock the reservation at the Storage policy check. Expiry reconciliation takes
-- a conflicting row lock, so a finishing insert and a capacity release serialize.
create function public.avy_studio_can_upload(p_path text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  if (auth.jwt()->>'iss') is distinct from 'https://auth.avyron.ro' then return false; end if;
  perform 1 from public.avy_studio_files f join storage.buckets b on b.id = 'avy-studio-clients'
    where f.owner_id = auth.uid() and f.object_name = p_path and f.state = 'reserved'
      and f.upload_until > clock_timestamp() and not b.public and b.file_size_limit <= f.charged_bytes
      and cardinality(b.allowed_mime_types) > 0 for share of f;
  return found;
end $$;
revoke all on function public.avy_studio_can_upload(text) from public, anon, authenticated;
grant execute on function public.avy_studio_can_upload(text) to authenticated;

-- Standard upload with an authenticated JWT only. A signed upload URL could
-- outlive its reservation. TUS needs its own integration verification before enablement.
create policy avy_studio_upload_reserved on storage.objects for insert to authenticated
  with check (bucket_id = 'avy-studio-clients' and owner_id = (select auth.uid()::text)
    and storage.allow_only_operation('storage.object.upload') and public.avy_studio_can_upload(name));

create policy avy_studio_read_ready on storage.objects for select to authenticated
  using (bucket_id = 'avy-studio-clients' and owner_id = (select auth.uid()::text)
    and exists (select 1 from public.avy_studio_files f where f.object_name = name and (f.state = 'ready' or
        (f.state = 'rejected' and storage.allow_any_operation(array['storage.object.delete','storage.object.delete_many'])))));

create policy avy_studio_delete_own_file on storage.objects for delete to authenticated
  using (bucket_id = 'avy-studio-clients' and owner_id = (select auth.uid()::text)
    and exists (select 1 from public.avy_studio_files f where f.object_name = name and f.state in ('ready','rejected')));

create function public.avy_studio_sync_file(p_request uuid)
returns public.avy_studio_files language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  entry public.avy_studio_files;
  observed_bytes bigint;
begin
  if actor is null or (auth.jwt()->>'iss') is distinct from 'https://auth.avyron.ro' then
    raise exception 'Invalid Studio identity' using errcode = '42501';
  end if;
  select * into strict entry from public.avy_studio_files where owner_id = actor and request_id = p_request for update;
  if entry.state = 'released' then return entry; end if;
  select (o.metadata->>'size')::bigint into observed_bytes from storage.objects o
    where o.bucket_id = 'avy-studio-clients' and o.name = entry.object_name and o.owner_id = actor::text;
  if not found then
    if entry.state in ('ready','rejected') or entry.upload_until <= clock_timestamp() then
      update public.avy_studio_files set state = 'released', charged_bytes = 0
        where owner_id = actor and request_id = p_request returning * into entry;
    end if;
  elsif observed_bytes is distinct from entry.expected_bytes then
    update public.avy_studio_files set state = 'rejected'
      where owner_id = actor and request_id = p_request returning * into entry;
  elsif entry.state = 'reserved' then
    update public.avy_studio_files set state = 'ready', charged_bytes = observed_bytes
      where owner_id = actor and request_id = p_request returning * into entry;
  end if;
  return entry;
end $$;
revoke all on function public.avy_studio_reserve_file(uuid,text,bigint), public.avy_studio_sync_file(uuid)
  from public, anon, authenticated;
grant execute on function public.avy_studio_reserve_file(uuid,text,bigint), public.avy_studio_sync_file(uuid)
  to authenticated;
