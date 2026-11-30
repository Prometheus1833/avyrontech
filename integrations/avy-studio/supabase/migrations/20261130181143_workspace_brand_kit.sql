-- Personal workspaces use the immutable AVYRON user UUID as their key.
-- The Supabase project must trust AVYRON's issuer before granting access.
create table public.avy_studio_workspaces (
  owner_id uuid primary key default auth.uid(),
  display_name text not null check (length(trim(display_name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.avy_studio_brand_kits (
  owner_id uuid primary key references public.avy_studio_workspaces(owner_id) on delete cascade,
  brand_name text not null check (length(trim(brand_name)) between 1 and 120),
  primary_color text not null check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  revision integer not null default 1 check (revision >= 1)
);

alter table public.avy_studio_workspaces enable row level security;
alter table public.avy_studio_brand_kits enable row level security;

revoke all on public.avy_studio_workspaces, public.avy_studio_brand_kits from public, anon, authenticated;
grant select, delete on public.avy_studio_workspaces, public.avy_studio_brand_kits to authenticated;
grant insert (owner_id, display_name), update (display_name) on public.avy_studio_workspaces to authenticated;
grant insert (owner_id, brand_name, primary_color), update (brand_name, primary_color)
  on public.avy_studio_brand_kits to authenticated;

create policy own_avy_workspace on public.avy_studio_workspaces for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro');
create policy own_avy_brand_kit on public.avy_studio_brand_kits for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro');

-- Callers update with WHERE revision = the revision they read; zero rows means conflict.
create function public.avy_studio_increment_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function public.avy_studio_increment_revision() from public, anon, authenticated;
create trigger avy_studio_brand_revision before update on public.avy_studio_brand_kits
  for each row execute function public.avy_studio_increment_revision();
