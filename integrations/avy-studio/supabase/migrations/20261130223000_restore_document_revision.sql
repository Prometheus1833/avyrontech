-- A successful restore archives the previous head through the normal update
-- trigger. Empty results cover stale, missing and inaccessible revisions alike.
create function public.avy_studio_restore_document_revision(
  p_document_id uuid, p_source_revision integer, p_expected_revision integer
) returns setof public.avy_studio_client_documents
language sql volatile security invoker set search_path = '' as $$
  update public.avy_studio_client_documents as doc
  set title = archived.title, body = archived.body
  from public.avy_studio_document_history as archived
  where doc.id = p_document_id
    and doc.revision = p_expected_revision
    and archived.document_id = doc.id
    and archived.revision = p_source_revision
    and archived.revision < doc.revision
  returning doc.*;
$$;
revoke all on function public.avy_studio_restore_document_revision(uuid,integer,integer) from public, anon, authenticated;
grant execute on function public.avy_studio_restore_document_revision(uuid,integer,integer) to authenticated;
