-- Run with psql against an empty disposable database. All changes roll back.
\set ON_ERROR_STOP on
begin;
create role authenticated;
create role anon;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$
  select nullif(current_setting('request.jwt.claims',true),'')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
grant usage on schema auth to authenticated,anon;
create schema storage;
create table storage.buckets(id text primary key,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,owner_id text,metadata jsonb,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,delete on storage.objects to authenticated;
create function storage.allow_only_operation(text) returns boolean language sql stable as $$
  select current_setting('fixture.storage_operation',true)=$1
$$;
create function storage.allow_any_operation(text[]) returns boolean language sql stable as $$
  select current_setting('fixture.storage_operation',true)=any($1)
$$;
\ir ../supabase/migrations/20261130181143_workspace_brand_kit.sql
\ir ../supabase/migrations/20261130181330_client_documents.sql
\ir ../supabase/migrations/20261130195000_private_files.sql
\ir ../supabase/migrations/20261130214500_client_document_history.sql
\ir ../supabase/migrations/20261130223000_restore_document_revision.sql
\ir ../supabase/migrations/20261130225500_release_expired_reservations.sql
\ir ../supabase/migrations/20261130234000_create_workspace_document.sql
\ir ../supabase/migrations/20261130235500_compact_storage.sql
\ir ../supabase/migrations/20261201010000_studio_public_links.sql
\ir ../supabase/migrations/20261203232737_album_readers.sql
\ir ../supabase/migrations/20261204000200_loyalty_ledger.sql
savepoint owner_cases;
\ir loyalty_ledger.sql
rollback to savepoint owner_cases;
\ir album_readers.sql
rollback to savepoint owner_cases;
\ir public_links.sql
rollback to savepoint owner_cases;
\ir compact_storage.sql
rollback to savepoint owner_cases;
\ir create_document.sql
rollback to savepoint owner_cases;
\ir owner_isolation.sql
rollback to savepoint owner_cases;
\ir document_history.sql
rollback to savepoint owner_cases;
\ir storage_quota.sql
rollback to savepoint owner_cases;
\ir storage_expiry.sql
rollback;
