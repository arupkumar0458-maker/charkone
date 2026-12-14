-- RestoCafe migration 0003: table-scoped sessions and configurable order quantity.
-- Keeps all existing orders and bills. Apply after 0002_security_and_workflow.sql.

-- Default maximum is 20; operators can tune it in Supabase SQL Editor with:
--   UPDATE public.rc_config SET value = 30 WHERE key = 'max_order_qty';
-- Values outside 1..99 are rejected by the helper and fall back to 20.
create table if not exists public.rc_config (
  key text primary key,
  value integer not null check (value between 1 and 99)
);
alter table public.rc_config enable row level security;
insert into public.rc_config (key, value) values ('max_order_qty', 20) on conflict (key) do nothing;

create or replace function public.rc_max_order_qty() returns integer
language plpgsql stable security definer set search_path = public as $$
declare configured integer;
begin
  select value into configured from public.rc_config where key = 'max_order_qty';
  return coalesce(configured, 20);
end
$$;
revoke all on function public.rc_max_order_qty() from public, anon, authenticated;

-- Patch the existing vetted RPC in place so price validation, idempotency, kitchen
-- order records, totals and permissions remain exactly as in migration 0002.
do $$
declare definition text;
begin
  select pg_get_functiondef('public.rc_place_order(int,jsonb,text,text,text,text,text)'::regprocedure) into definition;
  definition := replace(definition, 'qty > 20', 'qty > public.rc_max_order_qty()');
  definition := replace(definition, 'raise exception ''Quantity must be 1 to 20''',
    'raise exception ''Quantity must be 1 to %'', public.rc_max_order_qty()');
  definition := replace(definition, 'where uid = any (b.owners) and b.data ->> ''status'' in (''open'', ''counter'')',
    'where uid = any (b.owners) and b.data ->> ''table'' = p_table::text and b.data ->> ''status'' in (''open'', ''counter'')');
  execute definition;
end
$$;

-- Finalize payment atomically. The server computes the payable total from the
-- immutable order lines and serializes competing cashier confirmations.
create or replace function public.rc_settle_bill(p_bill text, p_method text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.rc_bills; bill_total numeric; settled jsonb;
begin
  if not public.rc_is_staff() then raise exception 'Cashier access required' using errcode = '42501'; end if;
  if p_method not in ('Cash', 'UPI') then raise exception 'Invalid payment method' using errcode = '22023'; end if;
  -- Share the order RPC's transaction lock: settlement cannot race a new ticket
  -- and mark a bill paid before that ticket's amount has been included.
  perform pg_advisory_xact_lock(hashtext('rc_place_order'));
  select * into b from public.rc_bills where id = p_bill for update;
  if not found then raise exception 'Bill not found' using errcode = 'P0002'; end if;
  if b.data ->> 'status' = 'paid' then raise exception 'This bill is already closed' using errcode = '22023'; end if;
  if b.data ->> 'status' not in ('open', 'counter', 'upi_pending') then raise exception 'Bill cannot be settled' using errcode = '22023'; end if;
  bill_total := coalesce(public.rc_bill_total(p_bill), 0);
  settled := b.data || jsonb_build_object('status', 'paid', 'payMethod', p_method,
    'paidAt', public.rc_iso(), 'paidTotal', bill_total);
  update public.rc_bills set data = settled where id = p_bill returning data into settled;
  return settled;
end
$$;
revoke all on function public.rc_settle_bill(text, text) from public, anon;
grant execute on function public.rc_settle_bill(text, text) to authenticated;

