set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbb00000-0000-4000-8000-000000000001","iss":"https://auth.avyron.ro"}',true);
do $$
declare
  doc_id uuid := gen_random_uuid();
  row_data public.avy_studio_client_documents;
begin
  begin
    perform public.avy_studio_create_document(auth.uid(), doc_id, '', '');
    raise exception 'Accepted empty title';
  exception when check_violation then null;
  end;
  if exists(select from public.avy_studio_workspaces) then raise exception 'Partial initialization'; end if;

  select * into strict row_data from public.avy_studio_create_document(auth.uid(), doc_id, 'Original', 'Body');
  if row_data.owner_id <> auth.uid() or row_data.revision <> 1 then raise exception 'Invalid first save'; end if;
  select * into strict row_data from public.avy_studio_create_document(auth.uid(), doc_id, 'Retry', 'Changed');
  if row_data.title <> 'Original' or row_data.revision <> 1 then raise exception 'Retry overwrote document'; end if;

  begin
    perform public.avy_studio_create_document(gen_random_uuid(), gen_random_uuid(), 'Mismatch', '');
    raise exception 'Accepted mismatched owner';
  exception when insufficient_privilege then null;
  end;
end;
$$;
