-- Run after the Studio migrations in a disposable PostgreSQL fixture. Storage
-- metadata is synthetic here; the hosted Storage service owns those rows.
insert into storage.buckets(id,public,file_size_limit,allowed_mime_types)
values ('avy-studio-clients',false,100,array['application/pdf']);
insert into public.avy_studio_storage_budget(project_bytes,workspace_bytes) values(180,120);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
insert into public.avy_studio_workspaces(display_name) values ('Alpha');
do $$
declare
  req uuid := 'bbb10000-0000-4000-8000-000000000001';
  other_request uuid := 'bbb10000-0000-4000-8000-000000000002';
  entry public.avy_studio_files;
begin
  entry := public.avy_studio_reserve_file(req,'brief.pdf',20);
  if entry.charged_bytes <> 100 then raise exception 'Missing maximum reservation'; end if;
  perform public.avy_studio_reserve_file(req,'brief.pdf',20);
  if (select count(*) from public.avy_studio_files) <> 1 then raise exception 'Duplicate reservation'; end if;
  begin
    perform public.avy_studio_reserve_file(req,'other.pdf',10);
    raise exception 'Request key was reused';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.avy_studio_reserve_file(other_request,'other.pdf',20);
    raise exception 'Workspace quota was bypassed';
  exception when raise_exception then
    if sqlerrm <> 'Studio storage quota exceeded' then raise; end if;
  end;
  if (public.avy_studio_sync_file(req)).charged_bytes <> 100 then raise exception 'Early release'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
insert into public.avy_studio_workspaces(display_name) values ('Beta');
do $$ begin
  if exists(select from public.avy_studio_files) then raise exception 'Cross-owner visibility'; end if;
  if public.avy_studio_can_upload('bbb00000-0000-4000-8000-000000000001/bbb10000-0000-4000-8000-000000000001') then
    raise exception 'Cross-owner upload';
  end if;
  begin
    perform public.avy_studio_reserve_file('bbb10000-0000-4000-8000-000000000002','beta.pdf',10);
    raise exception 'Project quota was bypassed';
  exception when raise_exception then
    if sqlerrm <> 'Studio storage quota exceeded' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
select set_config('fixture.storage_operation','storage.object.sign_upload_url',true);
do $$ begin
  begin
    insert into storage.objects(bucket_id,name,owner_id,metadata)
      select 'avy-studio-clients',object_name,owner_id::text,'{"size":20}'::jsonb from public.avy_studio_files;
    raise exception 'Signed upload policy accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.storage_operation','storage.object.upload',true);
insert into storage.objects(bucket_id,name,owner_id,metadata)
  select 'avy-studio-clients',object_name,owner_id::text,'{"size":20}'::jsonb from public.avy_studio_files;
do $$ declare entry public.avy_studio_files;
begin
  if exists(select from storage.objects) then raise exception 'Unverified file readable'; end if;
  entry := public.avy_studio_sync_file('bbb10000-0000-4000-8000-000000000001');
  if entry.state <> 'ready' or entry.charged_bytes <> 20 then raise exception 'Final size error'; end if;
  if (select count(*) from storage.objects) <> 1 then raise exception 'Owner read failed'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
do $$ begin if exists(select from storage.objects) then raise exception 'Cross-owner download'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
select set_config('fixture.storage_operation','storage.object.delete',true);
delete from storage.objects;
do $$ begin
  if (public.avy_studio_sync_file('bbb10000-0000-4000-8000-000000000001')).state <> 'released'
    then raise exception 'Deleted object was still charged'; end if;
  if (public.avy_studio_reserve_file('bbb10000-0000-4000-8000-000000000001','brief.pdf',20)).state <> 'released'
    then raise exception 'Released path reactivated'; end if;
end $$;
select public.avy_studio_reserve_file('bbb10000-0000-4000-8000-000000000003','abandoned.pdf',10);
reset role;
update public.avy_studio_files set upload_until = now() - interval '1 minute' where original_name = 'abandoned.pdf';
set local role authenticated;
do $$ begin
  if (public.avy_studio_sync_file('bbb10000-0000-4000-8000-000000000003')).charged_bytes <> 0 then raise exception 'Expired reservation leaked quota'; end if;
end $$;
-- Wrong size remains unreadable and continues to consume the original reservation
-- until the owner removes the rejected file through the Storage API.
select public.avy_studio_reserve_file('bbb10000-0000-4000-8000-000000000004','wrong-size.pdf',20);
select set_config('fixture.storage_operation','storage.object.upload',true);
insert into storage.objects(bucket_id,name,owner_id,metadata)
  select 'avy-studio-clients',object_name,owner_id::text,'{"size":21}'::jsonb
  from public.avy_studio_files where original_name = 'wrong-size.pdf';
do $$ declare entry public.avy_studio_files;
begin
  entry := public.avy_studio_sync_file('bbb10000-0000-4000-8000-000000000004');
  if entry.state <> 'rejected' or entry.charged_bytes <> 100 then raise exception 'Size mismatch'; end if;
  if exists(select from storage.objects) then raise exception 'Rejected file readable'; end if;
end $$;
select set_config('fixture.storage_operation','storage.object.delete',true);
delete from storage.objects;
do $$ begin
  if (public.avy_studio_sync_file('bbb10000-0000-4000-8000-000000000004')).charged_bytes <> 0 then raise exception 'Rejected deletion'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://other.invalid"}',true);
do $$ begin
  if exists (select from public.avy_studio_files) then raise exception 'Unexpected issuer read metadata'; end if;
  begin
    perform public.avy_studio_reserve_file(gen_random_uuid(),'x.pdf',1);
    raise exception 'Unexpected issuer reserved space';
  exception when insufficient_privilege then null; end;
end $$;
set local role anon;
do $$ begin
  if has_function_privilege(current_user,'public.avy_studio_reserve_file(uuid,text,bigint)','execute') then raise exception 'Anonymous reserve'; end if;
end $$;
reset role;
