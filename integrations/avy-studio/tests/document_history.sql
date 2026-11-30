set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
insert into public.avy_studio_workspaces(display_name) values ('History owner');
insert into public.avy_studio_client_documents(id,title,body) values
  ('b1100000-0000-4000-8000-000000000001','Ofertă','Varianta inițială');
update public.avy_studio_client_documents set title='Ofertă actualizată', body='Varianta actualizată' where revision=1;
update public.avy_studio_client_documents set body='Editare expirată' where revision=1;
do $$ begin
  if (select count(*) from public.avy_studio_document_history) <> 1
    or not exists(select from public.avy_studio_document_history where revision=1 and body='Varianta inițială')
    or not exists(select from public.avy_studio_client_documents where revision=2 and body='Varianta actualizată')
  then raise exception 'History did not reflect the committed edit'; end if;
  if has_table_privilege(current_user,'public.avy_studio_document_history','INSERT')
    or has_table_privilege(current_user,'public.avy_studio_document_history','UPDATE')
    or has_table_privilege(current_user,'public.avy_studio_document_history','DELETE')
  then raise exception 'History is writable'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
do $$ begin if exists(select from public.avy_studio_document_history) then raise exception 'Cross-owner history'; end if;
  if exists(select from public.avy_studio_restore_document_revision('b1100000-0000-4000-8000-000000000001',1,2)) then
    raise exception 'Unauthorized restore';
  end if; end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://other.invalid"}',true);
do $$ begin if exists(select from public.avy_studio_document_history) then raise exception 'Wrong issuer'; end if;
  if exists(select from public.avy_studio_restore_document_revision('b1100000-0000-4000-8000-000000000001',1,2)) then
    raise exception 'Unauthorized restore';
  end if; end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
do $$
declare
  doc_id uuid := 'b1100000-0000-4000-8000-000000000001';
  restored public.avy_studio_client_documents;
begin
  if exists(select from public.avy_studio_restore_document_revision(doc_id,99,2)) then
    raise exception 'Missing revision restored';
  end if;
  select * into strict restored from public.avy_studio_restore_document_revision(doc_id,1,2);
  if restored.revision <> 3 or restored.title <> 'Ofertă' or restored.body <> 'Varianta inițială' then
    raise exception 'Incorrect restored document';
  end if;
  if exists(select from public.avy_studio_restore_document_revision(doc_id,1,2)) then
    raise exception 'Repeated restore bypassed the expected revision';
  end if;
  if (select count(*) from public.avy_studio_document_history) <> 2
    or not exists(select from public.avy_studio_document_history where revision=2 and title='Ofertă actualizată' and body='Varianta actualizată') then
    raise exception 'Restore lost the previous revision or duplicated history';
  end if;
  if has_function_privilege('anon','public.avy_studio_restore_document_revision(uuid,integer,integer)','EXECUTE') then
    raise exception 'Anonymous restore permitted';
  end if;
  delete from public.avy_studio_client_documents
    where id=doc_id and owner_id=auth.uid() and revision=2;
  if found then raise exception 'Stale deletion removed a newer revision'; end if;
  delete from public.avy_studio_client_documents
    where id=doc_id and owner_id=auth.uid() and revision=3;
  if not found then raise exception 'Owner could not delete the confirmed revision'; end if;
end $$;
reset role;
do $$ begin if exists(select from public.avy_studio_document_history) then raise exception 'Orphan history'; end if; end $$;
