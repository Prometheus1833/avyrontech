set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
insert into public.avy_studio_workspaces(display_name) values ('History owner');
insert into public.avy_studio_client_documents(id,title,body) values
  ('b1100000-0000-4000-8000-000000000001','Ofertă','Varianta inițială');
update public.avy_studio_client_documents set body='Varianta actualizată' where revision=1;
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
do $$ begin if exists(select from public.avy_studio_document_history) then raise exception 'Cross-owner history'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://other.invalid"}',true);
do $$ begin if exists(select from public.avy_studio_document_history) then raise exception 'Wrong issuer'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
delete from public.avy_studio_client_documents;
reset role;
do $$ begin if exists(select from public.avy_studio_document_history) then raise exception 'Orphan history'; end if; end $$;
