set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
do $$
declare link uuid:='aaa00000-0000-4000-8000-000000000001';
begin
 if public.avy_studio_write_link(auth.uid(),link,'meniu-digital',0,'Prânz','Supă',false)<>1 then raise exception 'create'; end if;
 if public.avy_studio_write_link(auth.uid(),link,'meniu-digital',0,'Prânz','Supă',false)<>1 then raise exception 'retry'; end if;
 if public.avy_studio_write_link(auth.uid(),link,'meniu-digital',1,'Prânz','Paste',false)<>2 then raise exception 'update'; end if;
 begin
   perform public.avy_studio_write_link(auth.uid(),link,'meniu-digital',1,'Stale','Text',false);
   raise exception 'accepted stale write';
 exception when serialization_failure then null; end;
end; $$;
set local role anon;
do $$ begin
 if (select content from public.avy_studio_read_link('aaa00000-0000-4000-8000-000000000001','meniu-digital')) is distinct from 'Paste' then raise exception 'read'; end if;
 begin perform * from public.avy_studio_public_links; raise exception 'anonymous list'; exception when insufficient_privilege then null; end;
end; $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000002","iss":"https://auth.avyron.ro"}',true);
do $$ begin
 if exists(select from public.avy_studio_public_links) then raise exception 'cross-owner list'; end if;
 begin perform public.avy_studio_write_link(auth.uid(),'aaa00000-0000-4000-8000-000000000001','meniu-digital',2,'','',true);
 raise exception 'cross-owner revoke'; exception when serialization_failure then null; end;
end; $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
select public.avy_studio_write_link(auth.uid(),'aaa00000-0000-4000-8000-000000000001','meniu-digital',2,'','',true);
set local role anon;
do $$ begin
 if exists(select from public.avy_studio_read_link('aaa00000-0000-4000-8000-000000000001','meniu-digital')) then raise exception 'revoked link visible'; end if;
end; $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
do $$ begin
 begin perform public.avy_studio_write_link(auth.uid(),'aaa00000-0000-4000-8000-000000000001','meniu-digital',0,'Restaurare','Old',false);
 raise exception 'revoked token reused'; exception when serialization_failure then null; end;
end; $$;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://other.invalid"}',true);
do $$ begin
 if exists(select from public.avy_studio_public_links) then raise exception 'issuer bypass'; end if;
 begin perform public.avy_studio_write_link(auth.uid(),gen_random_uuid(),'meniu-digital',0,'Title','Body',false);
 raise exception 'untrusted issuer'; exception when insufficient_privilege then null; end;
end; $$;
