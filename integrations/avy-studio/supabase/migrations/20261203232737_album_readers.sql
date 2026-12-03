-- An invitation addresses one immutable saved album and one AVYRON account.
create table public.avy_studio_album_readers (
  owner_id uuid not null default auth.uid(),
  file_id uuid not null,
  reader_id uuid not null check (reader_id <> owner_id),
  slot smallint not null check (slot between 1 and 8),
  original_name text not null,
  expected_bytes integer not null check (expected_bytes between 1 and 2097152),
  expires_at timestamptz not null default (now() + interval '7 days'),
  object_name text generated always as (owner_id::text || '/' || file_id::text) stored,
  primary key (owner_id, file_id, reader_id),
  unique (owner_id, file_id, slot),
  foreign key (owner_id, file_id) references public.avy_studio_files(owner_id, request_id) on delete cascade
);
create index avy_studio_albums_by_reader on public.avy_studio_album_readers(reader_id, object_name);
alter table public.avy_studio_album_readers enable row level security;
revoke all on public.avy_studio_album_readers from public, anon, authenticated;
grant select, delete on public.avy_studio_album_readers to authenticated;
grant insert (file_id, reader_id, slot, original_name, expected_bytes) on public.avy_studio_album_readers to authenticated;

create policy studio_album_participants on public.avy_studio_album_readers for select to authenticated using (
  (select auth.jwt()->>'iss') = 'https://auth.avyron.ro'
  and (owner_id = (select auth.uid()) or (reader_id = (select auth.uid()) and expires_at > now()))
);
create policy studio_album_invitation on public.avy_studio_album_readers for insert to authenticated with check (
  (select auth.jwt()->>'iss') = 'https://auth.avyron.ro' and owner_id = (select auth.uid())
  and original_name ~ '^avy-document--(arhiva-familiei|carti-personalizate-copii|cadouri-digitale|pagini-comemorative)--.+[.]json$'
  and exists (select from public.avy_studio_files f where f.owner_id = (select auth.uid()) and f.request_id = file_id
    and f.state = 'ready' and f.original_name = avy_studio_album_readers.original_name
    and f.expected_bytes = avy_studio_album_readers.expected_bytes)
);
create policy studio_album_revoke on public.avy_studio_album_readers for delete to authenticated using (
  (select auth.jwt()->>'iss') = 'https://auth.avyron.ro' and (select auth.uid()) in (owner_id, reader_id)
);

create policy studio_album_read_object on storage.objects for select to authenticated using (
  bucket_id = 'avy-studio-clients' and storage.allow_only_operation('storage.object.get_authenticated')
  and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro'
  and exists (select from public.avy_studio_album_readers r where r.reader_id = (select auth.uid())
    and r.object_name = storage.objects.name and r.owner_id::text = storage.objects.owner_id and r.expires_at > now())
);

-- A saved version may be released before its metadata is pruned. Clean invitations atomically.
create function public.avy_studio_drop_album_readers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.avy_studio_album_readers where owner_id = old.owner_id and file_id = old.request_id;
  return new;
end $$;
revoke all on function public.avy_studio_drop_album_readers() from public, anon, authenticated;
create trigger clear_unavailable_album_readers after update of state on public.avy_studio_files
  for each row when (old.state = 'ready' and new.state <> 'ready') execute function public.avy_studio_drop_album_readers();
