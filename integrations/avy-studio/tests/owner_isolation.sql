-- Run within a transaction against a disposable database with the Studio migrations.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro","role":"authenticated"}',true);
insert into public.avy_studio_workspaces(display_name) values ('Fixture Alpha');
insert into public.avy_studio_brand_kits(owner_id,brand_name,primary_color) values (auth.uid(),'Fixture Alpha','#6633ff');
insert into public.avy_studio_client_documents(title,body) values ('Fixture Alpha','Draft');
update public.avy_studio_brand_kits set brand_name='Alpha 2' where owner_id=auth.uid() and revision=1;

do $$
begin
  if (select count(*) from public.avy_studio_brand_kits where revision=2 and brand_name='Alpha 2') <> 1 then
    raise exception 'Expected updated owner kit';
  end if;
  update public.avy_studio_brand_kits set brand_name='Stale' where revision=1;
  if found then raise exception 'Stale update succeeded'; end if;
end $$;

select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro","role":"authenticated"}',true);
insert into public.avy_studio_workspaces(display_name) values ('Fixture Beta');
do $$
begin
  if exists(select 1 from public.avy_studio_workspaces where display_name='Fixture Alpha')
    or exists(select 1 from public.avy_studio_brand_kits)
    or exists(select 1 from public.avy_studio_client_documents) then raise exception 'Cross-owner visibility'; end if;
  delete from public.avy_studio_client_documents where title='Fixture Alpha';
  if found then raise exception 'Cross-owner deletion'; end if;
  begin
    insert into public.avy_studio_brand_kits(owner_id,brand_name,primary_color)
    values ('bbb00000-0000-4000-8000-000000000001','Wrong owner','#555555');
    raise exception 'Cross-owner insert succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://other.invalid","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.avy_studio_workspaces) then raise exception 'Unexpected issuer'; end if;
end $$;
set local role anon;
do $$ begin
  if has_table_privilege(current_user, 'public.avy_studio_client_documents', 'SELECT') then raise exception 'Anonymous grant'; end if;
end $$;
reset role;
