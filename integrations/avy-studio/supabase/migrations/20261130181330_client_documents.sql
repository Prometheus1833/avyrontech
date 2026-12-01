-- Client-authored drafts are distinct from contractual and staff documents in D1.
create table public.avy_studio_client_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.avy_studio_workspaces(owner_id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null default '' check (octet_length(body) <= 65536),
  created_at timestamptz not null default now(),
  revision integer not null default 1 check (revision >= 1)
);
create index avy_studio_client_documents_owner on public.avy_studio_client_documents(owner_id, created_at desc);
alter table public.avy_studio_client_documents enable row level security;
revoke all on public.avy_studio_client_documents from public, anon, authenticated;
grant select, delete on public.avy_studio_client_documents to authenticated;
grant insert (id, title, body), update (title, body) on public.avy_studio_client_documents to authenticated;
create policy own_avy_documents on public.avy_studio_client_documents for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro');
create trigger avy_studio_document_revision before update on public.avy_studio_client_documents
  for each row execute function public.avy_studio_increment_revision();
