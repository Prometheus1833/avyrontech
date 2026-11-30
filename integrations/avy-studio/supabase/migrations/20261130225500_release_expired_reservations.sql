create index avy_studio_files_expiry on public.avy_studio_files(upload_until, object_name)
  where state = 'reserved';

create function public.avy_studio_release_expired_reservations()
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
  return released;
end $$;
revoke all on function public.avy_studio_release_expired_reservations() from public, anon, authenticated;

-- Without pg_cron, the existing reservation path locks and updates the
-- budget before checking capacity. Recover space within that transaction.
create function public.avy_studio_cleanup_before_allocation()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform public.avy_studio_release_expired_reservations();
  return new;
end $$;
revoke all on function public.avy_studio_cleanup_before_allocation() from public, anon, authenticated;

-- Reuse an installed scheduler without enabling an extension or external service.
do $$ begin
  if exists (select from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('avy-studio-release-expired', '*/5 * * * *',
      'select public.avy_studio_release_expired_reservations()');
  else
    create trigger avy_studio_cleanup_before_allocation before update of allocation_version
      on public.avy_studio_storage_budget for each row
      execute function public.avy_studio_cleanup_before_allocation();
  end if;
end $$;
