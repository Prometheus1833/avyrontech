-- First save initializes the personal workspace and the document in one transaction.
create function public.avy_studio_create_document(p_owner uuid, p_id uuid, p_title text, p_body text)
returns setof public.avy_studio_client_documents
language plpgsql security invoker set search_path = '' as $$
begin
  if p_owner is distinct from (select auth.uid()) or p_owner is null then
    raise exception 'Studio account changed' using errcode = '42501';
  end if;

  insert into public.avy_studio_workspaces (owner_id, display_name)
    values (p_owner, 'Workspace') on conflict (owner_id) do nothing;
  insert into public.avy_studio_client_documents (id, title, body)
    values (p_id, p_title, p_body) on conflict (id) do nothing;
  return query select d.* from public.avy_studio_client_documents d
    where d.owner_id = p_owner and d.id = p_id;
end;
$$;
revoke all on function public.avy_studio_create_document(uuid, uuid, text, text) from public, anon;
grant execute on function public.avy_studio_create_document(uuid, uuid, text, text) to authenticated;
