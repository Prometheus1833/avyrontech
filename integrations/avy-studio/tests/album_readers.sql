insert into public.avy_studio_workspaces(owner_id,display_name) values ('beef0000-0000-4000-8000-000000000001','Album');
insert into public.avy_studio_files(owner_id,request_id,original_name,expected_bytes,charged_bytes,state)
  values ('beef0000-0000-4000-8000-000000000001','feed0000-0000-4000-8000-000000000001','avy-document--cadouri-digitale--one.json',32,32,'ready'),
         ('beef0000-0000-4000-8000-000000000001','feed0000-0000-4000-8000-000000000002','private.pdf',32,32,'ready'),
         ('beef0000-0000-4000-8000-000000000001','feed0000-0000-4000-8000-000000000003','avy-document--arhiva-familiei--private.json',32,32,'ready');
insert into storage.objects(bucket_id,name,owner_id)
  select 'avy-studio-clients',object_name,owner_id::text from public.avy_studio_files;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
insert into public.avy_studio_album_readers(file_id,reader_id,slot,original_name,expected_bytes)
values ('feed0000-0000-4000-8000-000000000001','beef0000-0000-4000-8000-000000000002',1,'avy-document--cadouri-digitale--one.json',32);
do $$ begin
  begin
    insert into public.avy_studio_album_readers(file_id,reader_id,slot,original_name,expected_bytes)
      values ('feed0000-0000-4000-8000-000000000003','beef0000-0000-4000-8000-000000000002',1,'avy-document--arhiva-familiei--private.json',32);
    raise exception 'Unexpected sharing of a hidden service';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.avy_studio_album_readers(file_id,reader_id,slot,original_name,expected_bytes)
      values ('feed0000-0000-4000-8000-000000000002','beef0000-0000-4000-8000-000000000002',1,'avy-document--cadouri-digitale--one.json',32);
    raise exception 'Unexpected invitation for another file';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
select set_config('fixture.storage_operation','storage.object.get_authenticated',true);
do $$ begin
  if (select count(*) from public.avy_studio_album_readers) <> 1 or (select count(*) from storage.objects) <> 1
     or exists(select from public.avy_studio_files) then raise exception 'Wrong private album visibility'; end if;
end $$;
select set_config('fixture.storage_operation','storage.object.sign',true);
do $$ begin if exists(select from storage.objects) then raise exception 'Reader obtained signed URL'; end if; end $$;
select set_config('fixture.storage_operation','storage.object.get_authenticated',true);
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000002","iss":"untrusted"}',true);
do $$ begin if exists(select from storage.objects) or exists(select from public.avy_studio_album_readers) then raise exception 'Untrusted identity'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000003","iss":"https://auth.avyron.ro"}',true);
do $$ begin if exists(select from storage.objects) or exists(select from public.avy_studio_album_readers) then raise exception 'Other account could read album'; end if; end $$;
reset role;
update public.avy_studio_album_readers set expires_at=now()-interval '1 second';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
do $$ begin if exists(select from storage.objects) then raise exception 'Expired reader saw file'; end if; end $$;
reset role;
update public.avy_studio_album_readers set expires_at=now()+interval '1 day';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
delete from public.avy_studio_album_readers;
select set_config('request.jwt.claims','{"sub":"beef0000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
do $$ begin if exists(select from storage.objects) then raise exception 'Revoked reader saw file'; end if; end $$;
reset role;
