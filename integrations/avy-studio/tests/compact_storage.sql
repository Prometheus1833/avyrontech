insert into storage.buckets(id,public,file_size_limit,allowed_mime_types)
values ('avy-studio-clients',false,1024,array['application/pdf']);
insert into public.avy_studio_storage_budget(project_bytes,workspace_bytes) values(200000000,20000000);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
do $$
declare doc uuid := gen_random_uuid(); entry public.avy_studio_files;
begin
  perform public.avy_studio_create_document(auth.uid(),doc,'Draft',repeat('ș',16384));
  begin
    update public.avy_studio_client_documents set body=repeat('ș',16385) where id=doc;
    raise exception 'Accepted oversized text';
  exception when string_data_right_truncation then null;
  end;
  for i in 1..5 loop
    update public.avy_studio_client_documents set body=i::text where id=doc;
  end loop;
  if (select array_agg(revision order by revision) from public.avy_studio_document_history) <> array[3,4,5] then
    raise exception 'History did not keep the latest three versions';
  end if;
  for i in 1..10 loop
    entry := public.avy_studio_reserve_file(gen_random_uuid(),'small.pdf',12);
  end loop;
  if entry.upload_until <> now()+interval '10 minutes' then raise exception 'Unexpected window'; end if;
  if not exists(select from public.avy_studio_file_usage() where used_files=10 and used_bytes=10240 and limit_bytes=10485760) then raise exception 'Invalid usage'; end if;
  begin
    perform public.avy_studio_reserve_file(gen_random_uuid(),'extra.pdf',1);
    raise exception 'File count not enforced';
  exception when raise_exception then if sqlerrm <> 'Studio storage quota exceeded' then raise; end if;
  end;
end $$;
reset role;
update public.avy_studio_files set upload_until=now()-interval '1 minute';
select public.avy_studio_release_expired_reservations();
do $$ begin
 if (select count(*) from public.avy_studio_files where state='released' and released_at is not null) <> 10 then raise exception 'Missing retry window'; end if;
end $$;
update public.avy_studio_files set released_at=now()-interval '25 hours';
select public.avy_studio_release_expired_reservations();
do $$ begin if exists(select from public.avy_studio_files) then raise exception 'Stale retries'; end if; end $$;
update storage.buckets set file_size_limit=2097152 where id='avy-studio-clients';
set local role authenticated;
do $$ begin
  begin
    perform public.avy_studio_reserve_file(gen_random_uuid(),'large.pdf',2097153);
    raise exception 'Accepted oversized file';
  exception when invalid_parameter_value then null;
  end;
  for i in 1..5 loop
    perform public.avy_studio_reserve_file(gen_random_uuid(),'file.pdf',2097152);
  end loop;
  begin
    perform public.avy_studio_reserve_file(gen_random_uuid(),'extra.pdf',1);
    raise exception 'Failed to enforce workspace cap';
  exception when raise_exception then if sqlerrm <> 'Studio storage quota exceeded' then raise; end if;
  end;
end $$;
reset role;
