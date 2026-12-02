insert into public.avy_studio_workspaces(owner_id,display_name)
values ('bbb00000-0000-4000-8000-000000000001','Maintenance fixture');
insert into public.avy_studio_files(owner_id,request_id,original_name,expected_bytes,charged_bytes,upload_until)
select 'bbb00000-0000-4000-8000-000000000001',gen_random_uuid(),'expired',1,100,now()-interval '1 hour'
from generate_series(1,102);
insert into public.avy_studio_files(owner_id,request_id,original_name,expected_bytes,charged_bytes,upload_until)
select 'bbb00000-0000-4000-8000-000000000001',gen_random_uuid(),label,1,100,
  case when label='active' then now()+interval '1 hour' else now()-interval '2 hours' end
from unnest(array['active','uploaded']) label;
insert into storage.objects(bucket_id,name,owner_id,metadata)
select 'avy-studio-clients',object_name,owner_id::text,'{"size":1}'::jsonb
  from public.avy_studio_files where original_name='uploaded';
do $$ begin
  if public.avy_studio_release_expired_reservations() <> 100 then raise exception 'Incorrect batch size'; end if;
  if public.avy_studio_release_expired_reservations() <> 2 then raise exception 'Remaining batch'; end if;
  if public.avy_studio_release_expired_reservations() <> 0 then raise exception 'Duplicate release'; end if;
  if (select count(*) from public.avy_studio_files where state='released' and charged_bytes=0) <> 102
    or (select count(*) from public.avy_studio_files where original_name in ('active','uploaded') and state='reserved' and charged_bytes=100) <> 2
    or (select count(*) from storage.objects) <> 1 then raise exception 'Unexpected quota or object changes'; end if;
  if has_function_privilege('authenticated','public.avy_studio_release_expired_reservations()','execute')
    or has_function_privilege('anon','public.avy_studio_release_expired_reservations()','execute')
    then raise exception 'Client can invoke maintenance'; end if;
end $$;
-- The CI fixture intentionally lacks pg_cron. Verify the ordinary client RPC
-- reclaims space before enforcing a full project budget.
insert into storage.buckets(id,public,file_size_limit,allowed_mime_types)
values ('avy-studio-clients',false,100,array['application/pdf']);
insert into public.avy_studio_storage_budget(project_bytes,workspace_bytes) values(300,300);
insert into public.avy_studio_files(owner_id,request_id,original_name,expected_bytes,charged_bytes,upload_until)
values ('bbb00000-0000-4000-8000-000000000001',gen_random_uuid(),'abandoned',1,100,now()-interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
select public.avy_studio_reserve_file(gen_random_uuid(),'new.pdf',10);
do $$ begin
  if not exists(select from public.avy_studio_files where original_name='abandoned' and state='released')
    or (select sum(charged_bytes) from public.avy_studio_files) <> 300 then raise exception 'Allocation fallback'; end if;
end $$;
reset role;
