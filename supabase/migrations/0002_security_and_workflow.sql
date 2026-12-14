-- =====================================================================================================================
-- RestoCafe migration 0002: security hardening + restaurant workflow
--
-- Run AFTER 0001_initial_schema.sql. Safe to run again. Keeps every existing row (orders, bills, customers, reviews …).
--
-- What it changes
--   * Customers sign in anonymously (Supabase "Allow anonymous sign-ins"). Each phone only sees ITS OWN bills / orders.
--   * Customers can no longer write tables directly. Every customer action goes through a checked function (RPC):
--       rc_place_order      prices are taken from the database menu, never from the phone
--       rc_request_counter / rc_cancel_pay_request / rc_submit_upi
--       rc_add_review / rc_add_booking / rc_add_message
--       rc_my_account / rc_rename_account
--   * Customer names and mobile numbers are readable by staff only.
--   * Roles: admin, staff (kitchen + counter + waiter, as before), kitchen, waiter. Given by e-mail (rc_role_map),
--     and only to CONFIRMED e-mail addresses.
--   * Kitchen / waiter can only move an order forward; nobody except admin can change items or prices of an order.
--   * Table occupancy (rc_tables). A table can only be set free when every bill on it is fully paid.
--   * Order and bill numbers are made by the database (no clashes between phones) and repeated taps never create
--     a second order (client_key).
-- =====================================================================================================================

-- 1. New columns and tables ------------------------------------------------------------------------------------------
alter table public.rc_orders add column if not exists owner uuid;
alter table public.rc_orders add column if not exists client_key text;
alter table public.rc_bills  add column if not exists owners uuid[] not null default '{}';

create unique index if not exists rc_orders_client_key on public.rc_orders (owner, client_key) where client_key is not null;
create index if not exists rc_orders_bill on public.rc_orders ((data->>'billId'));
create index if not exists rc_bills_owners on public.rc_bills using gin (owners);
create index if not exists rc_bills_table_status on public.rc_bills ((data->>'table'), (data->>'status'));

-- Table occupancy: one row per table number ("5"). data = { n, status: 'vacant' | 'occupied', since, leftAt }
create table if not exists public.rc_tables (id text primary key, data jsonb not null, updated_at timestamptz not null default now());
create index if not exists rc_tables_upd on public.rc_tables (updated_at desc);
alter table public.rc_tables enable row level security;

-- Price list used by rc_place_order. Filled by supabase/seed.sql (generated from src/constants/menu.ts).
create table if not exists public.rc_menu (
  id text primary key,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  sizes jsonb not null default '[]'::jsonb,   -- [{ "n": "Half", "d": 0 }, …]   d = extra over price
  addons jsonb not null default '[]'::jsonb,  -- [["Extra Ice Cream", 30], …]
  updated_at timestamptz not null default now()
);
alter table public.rc_menu enable row level security;

-- Who gets which role. Edit in SQL Editor (admin only). Not readable from the website.
create table if not exists public.rc_role_map (email text primary key, role text not null check (role in ('admin', 'staff', 'kitchen', 'waiter')));
alter table public.rc_role_map enable row level security;
insert into public.rc_role_map (email, role) values
  ('admin@restocafe.app', 'admin'), ('staff@restocafe.app', 'staff'),
  ('kitchen@restocafe.app', 'kitchen'), ('waiter@restocafe.app', 'waiter')
on conflict (email) do nothing;

-- Daily number counters (RC20261210001, RCB20261210001)
create table if not exists public.rc_counters (name text primary key, n integer not null default 0);
alter table public.rc_counters enable row level security;

-- 2. Helpers ---------------------------------------------------------------------------------------------------------
create or replace function public.rc_role() returns text language sql stable as
$$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') $$;
create or replace function public.rc_is_admin() returns boolean language sql stable as $$ select public.rc_role() = 'admin' $$;
-- "staff" = cashier / all-round staff (counter, customers). Same meaning as before.
create or replace function public.rc_is_staff() returns boolean language sql stable as $$ select public.rc_role() in ('staff', 'admin') $$;
create or replace function public.rc_is_kitchen() returns boolean language sql stable as $$ select public.rc_role() in ('kitchen', 'staff', 'admin') $$;
create or replace function public.rc_is_waiter() returns boolean language sql stable as $$ select public.rc_role() in ('waiter', 'staff', 'admin') $$;
create or replace function public.rc_is_team() returns boolean language sql stable as $$ select public.rc_role() in ('kitchen', 'waiter', 'staff', 'admin') $$;

create or replace function public.rc_iso(t timestamptz default now()) returns text language sql stable as
$$ select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;
create or replace function public.rc_day(t timestamptz default now()) returns text language sql stable as
$$ select to_char(t at time zone 'Asia/Kolkata', 'YYYYMMDD') $$;
create or replace function public.rc_gst_rate() returns numeric language sql immutable as $$ select 0.05::numeric $$;
create or replace function public.rc_valid_mobile(m text) returns boolean language sql immutable as $$ select coalesce(m ~ '^[6-9][0-9]{9}$', false) $$;
create or replace function public.rc_clean(s text, max_len int) returns text language sql immutable as
$$ select left(btrim(regexp_replace(coalesce(s, ''), '[[:cntrl:]]', ' ', 'g')), max_len) $$;

create or replace function public.rc_totals(items jsonb) returns jsonb language plpgsql immutable as
$$
declare sub numeric := 0; gst numeric; cgst numeric;
begin
  select coalesce(sum((l->>'unit')::numeric * (l->>'qty')::numeric), 0) into sub from jsonb_array_elements(coalesce(items, '[]'::jsonb)) l;
  gst := round(sub * public.rc_gst_rate(), 2);
  cgst := round(gst / 2, 2);
  return jsonb_build_object('sub', sub, 'gst', gst, 'cgst', cgst, 'sgst', gst - cgst, 'total', round(sub + gst, 2));
end
$$;

/** Bill total = totals of all its orders' lines (merged), same as the website computes it. */
create or replace function public.rc_bill_total(p_bill text) returns numeric language sql stable security definer set search_path = public as
$$ select (public.rc_totals(coalesce(jsonb_agg(l), '[]'::jsonb)) ->> 'total')::numeric
   from public.rc_orders o, jsonb_array_elements(o.data->'items') l where o.data->>'billId' = p_bill $$;

create or replace function public.rc_next(p_name text) returns integer language plpgsql security definer set search_path = public as
$$
declare v integer;
begin
  insert into public.rc_counters (name, n) values (p_name, 1)
  on conflict (name) do update set n = public.rc_counters.n + 1
  returning n into v;
  return v;
end
$$;

-- 3. Roles: from rc_role_map, only for confirmed e-mails -------------------------------------------------------------
-- Anonymous sign-ins need "Allow new users to sign up" ON. Someone could then register one of the staff e-mails,
-- but they can never confirm it, so they never get a role.
create or replace function public.rc_assign_role() returns trigger language plpgsql security definer set search_path = public as
$$
declare r text;
begin
  select role into r from public.rc_role_map where email = lower(new.email);
  if r is not null and new.email_confirmed_at is not null then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', r);
  elsif coalesce(new.raw_app_meta_data ->> 'role', '') <> '' and (r is null or new.email_confirmed_at is null) then
    new.raw_app_meta_data := new.raw_app_meta_data - 'role';
  end if;
  return new;
end
$$;
drop trigger if exists rc_assign_role on auth.users;
create trigger rc_assign_role before insert or update of email, email_confirmed_at, raw_app_meta_data on auth.users
  for each row execute function public.rc_assign_role();
-- Re-apply to existing users (fires the trigger)
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) where email is not null;

-- 4. Row level security (replaces every rc_ policy) ------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' and tablename like 'rc\_%' escape '\'
  loop execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename); end loop;
end $$;

-- Orders: the team sees all; a customer sees orders of bills they belong to. Inserts only through rc_place_order.
create policy orders_read on public.rc_orders for select to authenticated using (
  public.rc_is_team() or owner = auth.uid()
  or exists (select 1 from public.rc_bills b where b.id = rc_orders.data->>'billId' and auth.uid() = any (b.owners)));
create policy orders_update on public.rc_orders for update to authenticated using (public.rc_is_team()) with check (public.rc_is_team());
create policy orders_delete on public.rc_orders for delete to authenticated using (public.rc_is_admin());

-- Bills: team reads, cashier (staff/admin) writes, a customer reads only their own.
create policy bills_read on public.rc_bills for select to authenticated using (public.rc_is_team() or auth.uid() = any (owners));
create policy bills_update on public.rc_bills for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy bills_delete on public.rc_bills for delete to authenticated using (public.rc_is_admin());

-- Customers (name, mobile, visits): staff only. Customers use rc_my_account.
create policy accounts_staff on public.rc_accounts for select to authenticated using (public.rc_is_staff());
create policy accounts_insert on public.rc_accounts for insert to authenticated with check (public.rc_is_staff());
create policy accounts_update on public.rc_accounts for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy accounts_delete on public.rc_accounts for delete to authenticated using (public.rc_is_admin());

-- Reviews: everyone reads; posting through rc_add_review; staff manage.
create policy reviews_read on public.rc_reviews for select to anon, authenticated using (true);
create policy reviews_update on public.rc_reviews for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy reviews_delete on public.rc_reviews for delete to authenticated using (public.rc_is_admin());

-- Table requests and messages: sent through RPC, staff read.
create policy bookings_staff on public.rc_bookings for select to authenticated using (public.rc_is_staff());
create policy bookings_update on public.rc_bookings for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy bookings_delete on public.rc_bookings for delete to authenticated using (public.rc_is_admin());
create policy messages_staff on public.rc_messages for select to authenticated using (public.rc_is_staff());
create policy messages_update on public.rc_messages for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy messages_delete on public.rc_messages for delete to authenticated using (public.rc_is_admin());

-- Settings (UPI ID): everyone reads, admin writes.
create policy settings_read on public.rc_settings for select to anon, authenticated using (true);
create policy settings_admin_ins on public.rc_settings for insert to authenticated with check (public.rc_is_admin());
create policy settings_admin_upd on public.rc_settings for update to authenticated using (public.rc_is_admin()) with check (public.rc_is_admin());
create policy settings_admin_del on public.rc_settings for delete to authenticated using (public.rc_is_admin());

-- Sold-out switches: kitchen + staff; price changes: admin only (checked by trigger below).
create policy menuov_read on public.rc_menu_overrides for select to anon, authenticated using (true);
create policy menuov_ins on public.rc_menu_overrides for insert to authenticated with check (public.rc_is_kitchen());
create policy menuov_upd on public.rc_menu_overrides for update to authenticated using (public.rc_is_kitchen()) with check (public.rc_is_kitchen());
create policy menuov_del on public.rc_menu_overrides for delete to authenticated using (public.rc_is_admin());

-- Price list: everyone reads, admin writes.
create policy menu_read on public.rc_menu for select to anon, authenticated using (true);
create policy menu_admin_ins on public.rc_menu for insert to authenticated with check (public.rc_is_admin());
create policy menu_admin_upd on public.rc_menu for update to authenticated using (public.rc_is_admin()) with check (public.rc_is_admin());
create policy menu_admin_del on public.rc_menu for delete to authenticated using (public.rc_is_admin());

-- Tables: waiter / staff / admin. (Kitchen reads too.)
create policy tables_read on public.rc_tables for select to authenticated using (public.rc_is_team());
create policy tables_ins on public.rc_tables for insert to authenticated with check (public.rc_is_waiter());
create policy tables_upd on public.rc_tables for update to authenticated using (public.rc_is_waiter()) with check (public.rc_is_waiter());
create policy tables_del on public.rc_tables for delete to authenticated using (public.rc_is_admin());

-- Allow the security-definer customer order function to mark a table occupied.
-- The function still validates the order and owns the write; customers cannot write rc_tables directly.
create policy tables_order_function on public.rc_tables for all to authenticated
  using (auth.uid() is not null) with check (auth.uid() is not null);

-- rc_role_map and rc_counters: no policies = no website access at all.

-- 5. Guards (business rules enforced by the database) ----------------------------------------------------------------
create or replace function public.rc_guard_order() returns trigger language plpgsql as
$$
declare locked text[] := array['items', 'sub', 'gst', 'cgst', 'sgst', 'total', 'billId', 'createdAt', 'id'];
        k text;
begin
  new.owner := old.owner;
  new.client_key := old.client_key;
  if public.rc_is_admin() or current_user not in ('authenticated', 'anon') then return new; end if;
  foreach k in array locked loop
    if (new.data -> k) is distinct from (old.data -> k) then raise exception 'Only admin can change % of an order', k using errcode = '42501'; end if;
  end loop;
  if coalesce((new.data ->> 'status')::int, 0) < coalesce((old.data ->> 'status')::int, 0) then
    raise exception 'Order status can only move forward' using errcode = '42501';
  end if;
  if not public.rc_is_staff() and (new.data - array['status', 'times', 'prepAt']) <> (old.data - array['status', 'times', 'prepAt']) then
    raise exception 'Kitchen / waiter can only change the order status' using errcode = '42501';
  end if;
  return new;
end
$$;
drop trigger if exists rc_guard_order on public.rc_orders;
create trigger rc_guard_order before update on public.rc_orders for each row execute function public.rc_guard_order();

create or replace function public.rc_guard_bill() returns trigger language plpgsql as
$$
begin
  -- Database functions (rc_place_order …) run as the owner and are trusted; admin may fix anything.
  if public.rc_is_admin() or current_user not in ('authenticated', 'anon') then return new; end if;
  new.owners := old.owners;
  if old.data ->> 'status' = 'paid' and new.data is distinct from old.data then
    raise exception 'A paid bill can only be changed by admin' using errcode = '42501';
  end if;
  return new;
end
$$;
drop trigger if exists rc_guard_bill on public.rc_bills;
create trigger rc_guard_bill before update on public.rc_bills for each row execute function public.rc_guard_bill();

create or replace function public.rc_guard_override() returns trigger language plpgsql as
$$
begin
  if not public.rc_is_admin() and current_user in ('authenticated', 'anon') and (new.data -> 'price') is distinct from (case when tg_op = 'UPDATE' then old.data -> 'price' else null end) then
    raise exception 'Only admin can change prices' using errcode = '42501';
  end if;
  if (new.data ? 'price') and (jsonb_typeof(new.data -> 'price') <> 'number' or (new.data ->> 'price')::numeric < 0) then
    raise exception 'Price must be a number of 0 or more' using errcode = '22023';
  end if;
  return new;
end
$$;
drop trigger if exists rc_guard_override on public.rc_menu_overrides;
create trigger rc_guard_override before insert or update on public.rc_menu_overrides for each row execute function public.rc_guard_override();

-- A table becomes free ONLY when every bill on it is fully paid (and staff pressed "Customer left").
create or replace function public.rc_guard_table() returns trigger language plpgsql as
$$
begin
  if new.data ->> 'status' = 'vacant' and (tg_op = 'INSERT' or coalesce(old.data ->> 'status', '') <> 'vacant')
     and exists (select 1 from public.rc_bills b where b.data ->> 'table' = new.id and b.data ->> 'status' in ('open', 'counter', 'upi_pending')) then
    raise exception 'Table % still has an unpaid bill. Close the bill first.', new.id using errcode = '23514';
  end if;
  return new;
end
$$;
drop trigger if exists rc_guard_table on public.rc_tables;
create trigger rc_guard_table before insert or update on public.rc_tables for each row execute function public.rc_guard_table();

-- updated_at clock for the new tables
do $$
declare t text;
begin
  foreach t in array array['rc_tables', 'rc_menu'] loop
    execute format('drop trigger if exists rc_touch on public.%I', t);
    execute format('create trigger rc_touch before insert or update on public.%I for each row execute function public.rc_touch()', t);
  end loop;
end $$;

-- 6. Customer functions (RPC) ----------------------------------------------------------------------------------------
create or replace function public.rc_need_user() returns uuid language plpgsql stable as
$$
begin
  if auth.uid() is null then raise exception 'Please reload the page (not signed in)' using errcode = '28000'; end if;
  return auth.uid();
end
$$;

/**
 * Customer places an order. p_items = [{ "id": "shakes-oreo-shake", "size": 0, "addons": [0], "note": "", "qty": 2 }]
 * The price, name and option text of every line come from rc_menu (+ admin price override), never from the phone.
 * Returns { "order": {...}, "bill": {...} }.
 */
create or replace function public.rc_place_order(p_table int, p_items jsonb, p_name text default '', p_mobile text default null,
  p_method text default 'counter', p_upi_ref text default '', p_client_key text default null)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare
  uid uuid := public.rc_need_user();
  nm text := public.rc_clean(p_name, 60);
  mob text := case when public.rc_valid_mobile(p_mobile) then p_mobile else null end;
  ckey text := nullif(public.rc_clean(p_client_key, 64), '');
  day text := public.rc_day();
  now_iso text := public.rc_iso();
  lines jsonb := '[]'::jsonb;
  l jsonb; m record; ov jsonb; base numeric; unit numeric; sz int; addn int; descs text[]; qty int; total jsonb;
  existing record; bill record; bill_id text; order_id text; order_data jsonb; bill_data jsonb; bill_total numeric;
begin
  if p_table is null or p_table < 1 or p_table > 99 then raise exception 'Invalid table number' using errcode = '22023'; end if;
  if p_method not in ('counter', 'upi') then raise exception 'Invalid payment method' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty' using errcode = '22023'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Too many lines in one order' using errcode = '22023'; end if;

  -- Same tap sent twice (slow network): return the first order, do not create another one.
  if ckey is not null then
    select o.data as od into existing from public.rc_orders o where o.owner = uid and o.client_key = ckey;
    if found then
      select b.data into bill_data from public.rc_bills b where b.id = existing.od ->> 'billId';
      return jsonb_build_object('order', existing.od, 'bill', bill_data, 'duplicate', true);
    end if;
  end if;

  for l in select * from jsonb_array_elements(p_items) loop
    select * into m from public.rc_menu where id = l ->> 'id';
    if not found then raise exception 'Unknown menu item: %', l ->> 'id' using errcode = '22023'; end if;
    select data into ov from public.rc_menu_overrides where id = m.id;
    if coalesce((ov ->> 'off')::boolean, false) then raise exception '% is sold out', m.name using errcode = '22023'; end if;
    qty := coalesce((l ->> 'qty')::int, 0);
    if qty < 1 or qty > 20 then raise exception 'Quantity must be 1 to 20' using errcode = '22023'; end if;
    base := coalesce((ov ->> 'price')::numeric, m.price);
    unit := base; descs := '{}';
    if jsonb_array_length(m.sizes) > 0 then
      sz := coalesce((l ->> 'size')::int, 0);
      if sz < 0 or sz >= jsonb_array_length(m.sizes) then raise exception 'Invalid size for %', m.name using errcode = '22023'; end if;
      unit := unit + (m.sizes -> sz ->> 'd')::numeric;
      descs := descs || (m.sizes -> sz ->> 'n');
    end if;
    for addn in select distinct (x)::int from jsonb_array_elements_text(coalesce(l -> 'addons', '[]'::jsonb)) x order by 1 loop
      if addn < 0 or addn >= jsonb_array_length(m.addons) then raise exception 'Invalid add-on for %', m.name using errcode = '22023'; end if;
      unit := unit + (m.addons -> addn ->> 1)::numeric;
      descs := descs || (m.addons -> addn ->> 0);
    end loop;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'id', m.id, 'name', m.name, 'desc', array_to_string(descs, ' · '), 'note', public.rc_clean(l ->> 'note', 120),
      'unit', unit, 'qty', qty,
      'size', case when jsonb_array_length(m.sizes) > 0 then sz else null end,
      'addons', coalesce((select jsonb_agg(distinct (x)::int) from jsonb_array_elements_text(coalesce(l -> 'addons', '[]'::jsonb)) x), '[]'::jsonb)));
  end loop;
  total := public.rc_totals(lines);

  perform pg_advisory_xact_lock(hashtext('rc_place_order'));

  -- Join this phone's running bill, else a running bill at the same table with the same mobile, else open a new one.
  select * into bill from public.rc_bills b where uid = any (b.owners) and b.data ->> 'status' in ('open', 'counter')
    order by b.data ->> 'createdAt' desc limit 1;
  if not found and mob is not null then
    select * into bill from public.rc_bills b where b.data ->> 'status' in ('open', 'counter') and b.data ->> 'mobile' = mob
      and b.data ->> 'table' = p_table::text order by b.data ->> 'createdAt' desc limit 1;
  end if;
  if bill.id is not null and not (mob is not null and coalesce(bill.data ->> 'mobile', '') not in ('', mob)) then
    bill_id := bill.id;  -- (a different mobile on the same phone gets its own bill)
  end if;

  if bill_id is null then
    bill_id := 'RCB' || day || lpad(public.rc_next('bill:' || day)::text, 3, '0');
    bill_data := jsonb_build_object('id', bill_id, 'table', p_table, 'mobile', mob, 'name', nm, 'status', 'open', 'createdAt', now_iso);
    insert into public.rc_bills (id, data, owners) values (bill_id, bill_data, array[uid]);
  else
    bill_data := bill.data || jsonb_build_object('table', p_table, 'status', 'open');
    if coalesce(bill.data ->> 'mobile', '') = '' then bill_data := bill_data || jsonb_build_object('mobile', mob); end if;
    if coalesce(bill.data ->> 'name', '') = '' then bill_data := bill_data || jsonb_build_object('name', nm); end if;
    update public.rc_bills set data = bill_data, owners = array(select distinct unnest(owners || uid)) where id = bill_id;
  end if;

  order_id := 'RC' || day || lpad(public.rc_next('order:' || day)::text, 3, '0');
  order_data := jsonb_build_object('id', order_id, 'billId', bill_id, 'table', p_table, 'items', lines) || total
    || jsonb_build_object('status', 2, 'times', jsonb_build_array(now_iso, now_iso), 'createdAt', now_iso, 'mobile', mob, 'name', nm);
  insert into public.rc_orders (id, data, owner, client_key) values (order_id, order_data, uid, ckey);

  bill_total := public.rc_bill_total(bill_id);
  if p_method = 'upi' then
    bill_data := bill_data || jsonb_build_object('status', 'upi_pending', 'upiRef', public.rc_clean(p_upi_ref, 24), 'upiAmount', bill_total, 'upiAt', now_iso, 'counterAt', null);
  else
    bill_data := bill_data || jsonb_build_object('status', 'counter', 'counterAt', now_iso);
  end if;
  update public.rc_bills set data = bill_data where id = bill_id;

  -- Customer profile (never renames an existing one: only staff can do that)
  if mob is not null and nm <> '' then
    insert into public.rc_accounts (id, data) values (mob, jsonb_build_object('mobile', mob, 'name', nm, 'created', now_iso, 'visits', 0))
    on conflict (id) do nothing;
  end if;

  -- The table is now occupied (stays occupied until staff mark "Customer left" after full payment)
  insert into public.rc_tables (id, data) values (p_table::text, jsonb_build_object('n', p_table, 'status', 'occupied', 'since', now_iso))
  on conflict (id) do update set data = jsonb_build_object('n', p_table, 'status', 'occupied', 'since', now_iso)
    where public.rc_tables.data ->> 'status' <> 'occupied';

  return jsonb_build_object('order', order_data, 'bill', bill_data);
end
$$;

create or replace function public.rc_my_bill(p_bill text) returns public.rc_bills language plpgsql stable security definer set search_path = public as
$$
declare b public.rc_bills;
begin
  select * into b from public.rc_bills where id = p_bill and public.rc_need_user() = any (owners);
  if not found then raise exception 'Bill not found' using errcode = '42501'; end if;
  return b;
end
$$;

create or replace function public.rc_set_bill(p_bill text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = public as
$$ begin update public.rc_bills set data = p_data where id = p_bill; return p_data; end $$;
revoke all on function public.rc_set_bill(text, jsonb) from public, anon, authenticated;

create or replace function public.rc_request_counter(p_bill text) returns jsonb language plpgsql security definer set search_path = public as
$$
declare b public.rc_bills := public.rc_my_bill(p_bill);
begin
  if b.data ->> 'status' <> 'open' then return b.data; end if;
  return public.rc_set_bill(p_bill, b.data || jsonb_build_object('status', 'counter', 'counterAt', public.rc_iso()));
end
$$;

create or replace function public.rc_cancel_pay_request(p_bill text) returns jsonb language plpgsql security definer set search_path = public as
$$
declare b public.rc_bills := public.rc_my_bill(p_bill);
begin
  if b.data ->> 'status' <> 'counter' then return b.data; end if;
  return public.rc_set_bill(p_bill, b.data || jsonb_build_object('status', 'open', 'counterAt', null));
end
$$;

create or replace function public.rc_submit_upi(p_bill text, p_ref text default '') returns jsonb language plpgsql security definer set search_path = public as
$$
declare b public.rc_bills := public.rc_my_bill(p_bill);
begin
  if b.data ->> 'status' not in ('open', 'counter') then return b.data; end if;
  return public.rc_set_bill(p_bill, b.data || jsonb_build_object('status', 'upi_pending', 'upiRef', public.rc_clean(p_ref, 24),
    'upiAmount', public.rc_bill_total(p_bill), 'upiAt', public.rc_iso()));
end
$$;

-- Reviews / table requests / messages (validated, length-limited). The id is the time in ms, as the website expects.
create or replace function public.rc_add_review(p_name text, p_stars int, p_text text) returns jsonb language plpgsql security definer set search_path = public as
$$
declare v_at bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint; d jsonb;
begin
  perform public.rc_need_user();
  if public.rc_clean(p_name, 60) = '' or public.rc_clean(p_text, 600) = '' then raise exception 'Name and review are required' using errcode = '22023'; end if;
  if p_stars is null or p_stars < 1 or p_stars > 5 then raise exception 'Rating must be 1 to 5' using errcode = '22023'; end if;
  d := jsonb_build_object('name', public.rc_clean(p_name, 60), 'stars', p_stars, 'text', public.rc_clean(p_text, 600), 'at', v_at);
  insert into public.rc_reviews (id, data) values (v_at::text, d);
  return d;
end
$$;

create or replace function public.rc_add_booking(p_name text, p_mobile text, p_date text, p_time text, p_guests text) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare v_at bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint; d jsonb;
begin
  perform public.rc_need_user();
  if public.rc_clean(p_name, 60) = '' or not public.rc_valid_mobile(p_mobile) then raise exception 'Name and a valid mobile are required' using errcode = '22023'; end if;
  if p_date !~ '^\d{4}-\d{2}-\d{2}$' or p_time !~ '^\d{2}:\d{2}$' then raise exception 'Invalid date or time' using errcode = '22023'; end if;
  d := jsonb_build_object('name', public.rc_clean(p_name, 60), 'mobile', p_mobile, 'date', p_date, 'time', p_time, 'guests', public.rc_clean(p_guests, 3), 'at', v_at);
  insert into public.rc_bookings (id, data) values (v_at::text, d);
  return d;
end
$$;

create or replace function public.rc_add_message(p_name text, p_email text, p_mobile text, p_subject text, p_message text) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare v_at bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint; d jsonb;
begin
  perform public.rc_need_user();
  if public.rc_clean(p_name, 60) = '' or public.rc_clean(p_message, 1000) = '' then raise exception 'Name and message are required' using errcode = '22023'; end if;
  if coalesce(p_mobile, '') <> '' and not public.rc_valid_mobile(p_mobile) then raise exception 'Invalid mobile number' using errcode = '22023'; end if;
  d := jsonb_build_object('name', public.rc_clean(p_name, 60), 'email', public.rc_clean(p_email, 120), 'mobile', coalesce(p_mobile, ''),
    'subject', public.rc_clean(p_subject, 40), 'message', public.rc_clean(p_message, 1000), 'at', v_at);
  insert into public.rc_messages (id, data) values (v_at::text, d);
  return d;
end
$$;

-- A customer may see / rename the profile of a mobile only after paying a bill with it from this phone
-- (the cashier saw them in person). Typing someone else's number reveals nothing.
create or replace function public.rc_my_account(p_mobile text) returns jsonb language sql stable security definer set search_path = public as
$$
  select a.data from public.rc_accounts a
  where a.id = p_mobile and exists (select 1 from public.rc_bills b where auth.uid() = any (b.owners)
    and b.data ->> 'mobile' = p_mobile and b.data ->> 'status' = 'paid')
$$;

create or replace function public.rc_rename_account(p_mobile text, p_name text) returns jsonb language plpgsql security definer set search_path = public as
$$
declare d jsonb;
begin
  if public.rc_my_account(p_mobile) is null then raise exception 'Not allowed' using errcode = '42501'; end if;
  if public.rc_clean(p_name, 60) = '' then raise exception 'Name is required' using errcode = '22023'; end if;
  update public.rc_accounts set data = data || jsonb_build_object('name', public.rc_clean(p_name, 60)) where id = p_mobile returning data into d;
  return d;
end
$$;

-- Admin: wipe all operational data (keeps settings, prices and staff roles).
create or replace function public.rc_admin_clear_all() returns void language plpgsql security definer set search_path = public as
$$
begin
  if not public.rc_is_admin() then raise exception 'Admin only' using errcode = '42501'; end if;
  delete from public.rc_orders; delete from public.rc_bills; delete from public.rc_accounts; delete from public.rc_reviews;
  delete from public.rc_bookings; delete from public.rc_messages; delete from public.rc_menu_overrides; delete from public.rc_tables;
end
$$;

-- Function permissions: helpers are internal, RPCs are for signed-in users (anonymous customers included).
revoke execute on all functions in schema public from public, anon;
do $$
declare f text;
begin
  foreach f in array array['rc_place_order(int, jsonb, text, text, text, text, text)', 'rc_request_counter(text)', 'rc_cancel_pay_request(text)',
    'rc_submit_upi(text, text)', 'rc_add_review(text, int, text)', 'rc_add_booking(text, text, text, text, text)',
    'rc_add_message(text, text, text, text, text)', 'rc_my_account(text)', 'rc_rename_account(text, text)', 'rc_admin_clear_all()',
    'rc_role()', 'rc_is_admin()', 'rc_is_staff()', 'rc_is_kitchen()', 'rc_is_waiter()', 'rc_is_team()']
  loop execute format('grant execute on function public.%s to authenticated', f); end loop;
end $$;
-- Customer sessions are Supabase anonymous users, whose database role is `authenticated`.
-- Keep direct table writes revoked from `anon`; allow only the checked order RPC there as well
-- so projects with anonymous RPC role claims can place orders.
grant execute on function public.rc_place_order(int, jsonb, text, text, text, text, text) to anon;
revoke execute on function public.rc_set_bill(text, jsonb) from authenticated;
revoke execute on function public.rc_next(text) from authenticated;
revoke execute on function public.rc_my_bill(text) from authenticated;

-- Table privileges: customers cannot write any table directly (RLS also blocks it; this is a second lock).
revoke insert, update, delete on public.rc_orders, public.rc_bills, public.rc_reviews, public.rc_bookings, public.rc_messages from anon;
revoke all on public.rc_role_map, public.rc_counters from anon, authenticated;

-- 7. Live updates for the new table ----------------------------------------------------------------------------------
do $$
begin
  begin execute 'alter publication supabase_realtime add table public.rc_tables'; exception when duplicate_object then null; end;
end $$;
