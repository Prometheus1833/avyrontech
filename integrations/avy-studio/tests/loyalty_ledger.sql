set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
insert into public.avy_studio_workspaces(display_name) values ('Owner');
do $$
begin
  if public.avy_studio_post_loyalty_entry('Club','A01','ticket-1',10) <> 10
    then raise exception 'earn'; end if;
  if public.avy_studio_post_loyalty_entry('Club','A01','ticket-2',-6) <> 4
    then raise exception 'redeem'; end if;
  if public.avy_studio_post_loyalty_entry('Club','A01','ticket-1',10) <> 10
    then raise exception 'receipt replay'; end if;
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-1',12);
    raise exception 'changed receipt'; exception when unique_violation then null; end;
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-3',-5);
    raise exception 'overdraw'; exception when check_violation then null; end;
  begin perform public.avy_studio_post_loyalty_entry('Club','B02','ticket-1',-1);
    raise exception 'different card'; exception when check_violation then null; end;
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-3',0);
    raise exception 'empty posting'; exception when invalid_parameter_value then null; end;
  if (select count(*) from public.avy_studio_loyalty_entries) <> 2 then raise exception 'retry wrote twice'; end if;
  begin delete from public.avy_studio_loyalty_entries; raise exception 'mutable'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
do $$ begin
  if exists(select from public.avy_studio_loyalty_entries) then raise exception 'read across owners'; end if;
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-1',1);
    raise exception 'missing workspace'; exception when no_data_found then null; end;
end $$;
insert into public.avy_studio_workspaces(display_name) values ('Other');
do $$ begin
  if public.avy_studio_post_loyalty_entry('Club','A01','ticket-1',2) <> 2 then raise exception 'cross-owner balance'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://other.invalid"}',true);
do $$ begin
  if exists(select from public.avy_studio_loyalty_entries) then raise exception 'issuer'; end if;
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-4',1);
    raise exception 'issuer write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into avy_studio_private.loyalty_limits(owner_id,daily_entries) values ('bbb00000-0000-4000-8000-000000000001',2);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
do $$ begin
  if public.avy_studio_post_loyalty_entry('Club','A01','ticket-2',-6) <> 4 then raise exception 'retry at quota'; end if;
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-3',1);
    raise exception 'unexpected capacity'; exception when raise_exception then
      if sqlerrm <> 'loyalty_daily_limit' then raise; end if;
  end;
end $$;
set local role anon;
do $$ begin
  begin perform public.avy_studio_post_loyalty_entry('Club','A01','ticket-4',1);
    raise exception 'anonymous'; exception when insufficient_privilege then null; end;
end $$;
