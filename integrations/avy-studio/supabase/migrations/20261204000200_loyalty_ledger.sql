-- Points issued by the workspace owner to their customers. References are per
-- programme and card, and are reused when an operator retries a transaction.
create table public.avy_studio_loyalty_entries (
  entry_no bigint generated always as identity primary key,
  owner_id uuid not null references public.avy_studio_workspaces(owner_id) on delete cascade,
  programme text not null,
  card text not null,
  reference text not null,
  points integer not null check (points <> 0 and points between -99999999 and 99999999),
  balance integer not null check (balance >= 0),
  created_at timestamptz not null default now(),
  unique (owner_id, programme, card, reference)
);
create index avy_studio_card_history on public.avy_studio_loyalty_entries(owner_id, programme, card, entry_no desc);
create index avy_studio_merchant_activity on public.avy_studio_loyalty_entries(owner_id, created_at desc);
alter table public.avy_studio_loyalty_entries enable row level security;
revoke all on public.avy_studio_loyalty_entries from public, anon, authenticated;
grant select on public.avy_studio_loyalty_entries to authenticated;
create policy read_merchant_points on public.avy_studio_loyalty_entries for select to authenticated using (
  owner_id = (select auth.uid()) and (select auth.jwt()->>'iss') = 'https://auth.avyron.ro'
);

create schema if not exists avy_studio_private;
revoke all on schema avy_studio_private from public, anon, authenticated;
grant usage on schema avy_studio_private to authenticated;

-- Optional merchant-specific capacity, managed by the operator.
create table avy_studio_private.loyalty_limits (
  owner_id uuid primary key references public.avy_studio_workspaces(owner_id) on delete cascade,
  daily_entries integer not null check (daily_entries between 1 and 10000)
);
revoke all on avy_studio_private.loyalty_limits from public, anon, authenticated;

create function avy_studio_private.post_loyalty_entry(programme_name text, card_code text, operation_ref text, delta integer)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  merchant uuid := auth.uid();
  previous public.avy_studio_loyalty_entries%rowtype;
  total bigint;
  daily_limit integer;
begin
  if merchant is null or (auth.jwt()->>'iss') is distinct from 'https://auth.avyron.ro' then
    raise insufficient_privilege;
  end if;
  programme_name := trim(programme_name);
  card_code := trim(card_code);
  operation_ref := trim(operation_ref);
  if programme_name is null or length(programme_name) not between 1 and 80 or programme_name ~ '[[:cntrl:]]'
     or card_code is null or card_code !~ '^[A-Za-z0-9._-]{1,64}$'
     or operation_ref is null or operation_ref !~ '^[A-Za-z0-9._/-]{1,80}$'
     or delta is null or delta = 0 or delta not between -99999999 and 99999999 then
    raise invalid_parameter_value;
  end if;
  -- Lock before reading idempotency and balance, including the first accrual.
  -- All writes for a merchant use this short transaction.
  perform 1 from public.avy_studio_workspaces where owner_id = merchant for update;
  if not found then raise exception 'workspace_required' using errcode = 'P0002'; end if;
  select * into previous from public.avy_studio_loyalty_entries
    where owner_id = merchant and programme = programme_name and card = card_code and reference = operation_ref;
  if found then
    if previous.points <> delta then raise exception 'reference_used' using errcode = '23505'; end if;
    return previous.balance;
  end if;
  select coalesce((select daily_entries from avy_studio_private.loyalty_limits where owner_id = merchant),250) into daily_limit;
  if exists (select from public.avy_studio_loyalty_entries
    where owner_id = merchant and created_at > now() - interval '24 hours' limit 1 offset (daily_limit - 1)) then
    raise exception 'loyalty_daily_limit' using errcode = 'P0001';
  end if;
  select balance into total from public.avy_studio_loyalty_entries
    where owner_id = merchant and programme = programme_name and card = card_code order by entry_no desc limit 1;
  total := coalesce(total, 0) + delta;
  if total < 0 then raise exception 'insufficient_points' using errcode = '23514'; end if;
  if total > 2147483647 then raise numeric_value_out_of_range; end if;
  insert into public.avy_studio_loyalty_entries(owner_id, programme, card, reference, points, balance)
    values (merchant, programme_name, card_code, operation_ref, delta, total);
  return total;
end $$;
revoke all on function avy_studio_private.post_loyalty_entry(text,text,text,integer) from public, anon, authenticated;
grant execute on function avy_studio_private.post_loyalty_entry(text,text,text,integer) to authenticated;

create function public.avy_studio_post_loyalty_entry(programme_name text, card_code text, operation_ref text, delta integer)
returns integer language sql volatile security invoker set search_path = '' as $$
  select avy_studio_private.post_loyalty_entry(programme_name, card_code, operation_ref, delta)
$$;
revoke all on function public.avy_studio_post_loyalty_entry(text,text,text,integer) from public, anon, authenticated;
grant execute on function public.avy_studio_post_loyalty_entry(text,text,text,integer) to authenticated;
