-- Only explicitly published text is stored here. Private workspace documents are separate.
create table public.avy_studio_public_links (
  id uuid primary key,
  owner_id uuid not null,
  service text not null check (service in ('carte-de-vizita','meniu-digital','pasaport-produs')),
  title text not null,
  content text not null,
  revision integer not null default 1,
  active boolean not null default true,
  check (not active or (length(trim(title)) between 1 and 150 and length(trim(content)) between 1 and 4000))
);
create index avy_studio_links_owner on public.avy_studio_public_links(owner_id,service) where active;
alter table public.avy_studio_public_links enable row level security;
revoke all on public.avy_studio_public_links from public,anon,authenticated;
grant select on public.avy_studio_public_links to authenticated;
create policy read_own_links on public.avy_studio_public_links for select to authenticated using (
  owner_id=(select auth.uid()) and (select auth.jwt()->>'iss')='https://auth.avyron.ro'
);

-- Writes are conditional on the revision shown in the editor. A revoked link cannot be reused.
create function public.avy_studio_write_link(p_owner uuid,p_id uuid,p_service text,p_revision integer,p_title text,p_content text,p_revoke boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  saved public.avy_studio_public_links;
begin
  if actor is null or actor is distinct from p_owner or (auth.jwt()->>'iss') is distinct from 'https://auth.avyron.ro' then
    raise exception 'Studio identity required' using errcode='42501';
  end if;
  if p_id is null or p_revision is null or p_revoke is null then raise exception 'Missing fields'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
  select * into saved from public.avy_studio_public_links where owner_id=actor and id=p_id and service=p_service for update;
  if found then
    if not saved.active and p_revoke then return saved.revision; end if;
    if saved.active and not p_revoke and saved.title=trim(p_title) and saved.content=trim(p_content) then return saved.revision; end if;
    if not saved.active or saved.revision<>p_revision then raise exception 'Revision changed' using errcode='40001'; end if;
    update public.avy_studio_public_links set title=case when p_revoke then '' else trim(p_title) end,
      content=case when p_revoke then '' else trim(p_content) end,active=not p_revoke,revision=revision+1
      where owner_id=actor and id=p_id returning revision into p_revision;
    return p_revision;
  end if;
  if p_revision<>0 or p_revoke then raise exception 'Unavailable link' using errcode='40001'; end if;
  if (select count(*) from public.avy_studio_public_links where owner_id=actor and active)>=25 then raise exception 'Active link limit'; end if;
  insert into public.avy_studio_public_links(id,owner_id,service,title,content)
    values(p_id,actor,p_service,trim(p_title),trim(p_content));
  return 1;
end;
$$;
revoke all on function public.avy_studio_write_link(uuid,uuid,text,integer,text,text,boolean) from public,anon;
grant execute on function public.avy_studio_write_link(uuid,uuid,text,integer,text,text,boolean) to authenticated;

create function public.avy_studio_read_link(p_id uuid,p_service text)
returns table(title text,content text) language sql stable security definer set search_path='' as $$
  select l.title,l.content from public.avy_studio_public_links l
  where l.id=p_id and l.service=p_service and l.active
$$;
revoke all on function public.avy_studio_read_link(uuid,text) from public;
grant execute on function public.avy_studio_read_link(uuid,text) to anon,authenticated;
