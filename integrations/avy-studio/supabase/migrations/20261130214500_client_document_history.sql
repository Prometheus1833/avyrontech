-- The current revision lives on the document. Archive the previous revision
-- in the same transaction so a failed save cannot leave partial history.
create table public.avy_studio_document_history (
  document_id uuid not null references public.avy_studio_client_documents(id) on delete cascade,
  revision integer not null,
  title text not null,
  body text not null,
  archived_at timestamptz not null default now(),
  primary key (document_id, revision)
);
alter table public.avy_studio_document_history enable row level security;
revoke all on public.avy_studio_document_history from public, anon, authenticated;
grant select on public.avy_studio_document_history to authenticated;

-- The parent table's RLS enforces both owner and issuer, also for historical rows.
create policy read_own_document_history on public.avy_studio_document_history
  for select to authenticated using (exists (
    select 1 from public.avy_studio_client_documents d where d.id = document_id
  ));

create function public.avy_studio_archive_document_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.avy_studio_document_history(document_id, revision, title, body)
    values (old.id, old.revision, old.title, old.body);
  return null;
end;
$$;
revoke all on function public.avy_studio_archive_document_revision() from public, anon, authenticated;
create trigger archive_avy_studio_document after update on public.avy_studio_client_documents
  for each row execute function public.avy_studio_archive_document_revision();
