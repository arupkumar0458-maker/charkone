-- =====================================================================================================================
-- RestoCafe migration 0004: Staff Panel workflow
--
-- Run AFTER 0003_cart_sessions.sql. Safe to run again. Keeps every existing row.
--
-- Adds
--   * rc_service_requests: waiter/service calls (Call Waiter, Water, Plate, Cutlery, Bill, Other)
--   * rc_order_stage(): validated, forward-only New -> Preparing -> Ready -> Served transitions
--   * rc_cancel_order(): refusal with reason, restricted to kitchen/staff/admin
--   * rc_set_service_request(): validated New -> Accepted -> In progress -> Completed transitions
--
-- Existing RLS is not weakened. Customers cannot read or write the service table directly; they use the
-- validated RPC below. Direct stage writes by kitchen/waiter are still allowed by rc_guard_order only for
-- status/times/prepAt, but the Staff Panel uses the RPCs for authoritative responses and better errors.
-- =====================================================================================================================

-- 1. Waiter / service requests ----------------------------------------------------------------------------------------
create table if not exists public.rc_service_requests (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists rc_service_requests_upd on public.rc_service_requests (updated_at desc);
create index if not exists rc_service_requests_table on public.rc_service_requests ((data->>'table'));
alter table public.rc_service_requests enable row level security;

-- 2. updated_at trigger (same server clock as the other tables) -------------------------------------------------------
drop trigger if exists rc_touch on public.rc_service_requests;
create trigger rc_touch before insert or update on public.rc_service_requests
  for each row execute function public.rc_touch();

-- 3. RLS --------------------------------------------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = 'rc_service_requests'
  loop execute format('drop policy %I on public.rc_service_requests', r.policyname); end loop;
end $$;

-- Team reads and manages. Customers cannot see other tables' requests and cannot write at all.
create policy service_read on public.rc_service_requests for select to authenticated using (public.rc_is_team());
create policy service_team_write on public.rc_service_requests for all to authenticated
  using (public.rc_is_team()) with check (public.rc_is_team());

-- 4. Order cancellation fields ----------------------------------------------------------------------------------------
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
  -- Cancellation is one-way and only written by rc_cancel_order (runs as owner / table owner).
  if (old.data ? 'cancelledAt') and (new.data ->> 'cancelledAt') is distinct from (old.data ->> 'cancelledAt') then
    raise exception 'Cancellation can only be recorded through the kitchen workflow' using errcode = '42501';
  end if;
  if not (old.data ? 'cancelledAt') and (new.data ? 'cancelledAt')
     and current_user in ('authenticated', 'anon') and public.rc_role() not in ('kitchen', 'staff', 'admin') then
    raise exception 'Only kitchen staff can cancel an order' using errcode = '42501';
  end if;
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

-- 5. Validated kitchen stage transitions -------------------------------------------------------------------------------
-- p_stage: 'preparing' (New -> Preparing), 'ready' (Preparing -> Ready), 'served' (Ready -> Served).
-- The database decides which transition is legal; the browser cannot skip or rewind a stage.
create or replace function public.rc_order_stage(p_order text, p_stage text)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare o public.rc_orders; d jsonb; now_iso text := public.rc_iso(); target integer; times jsonb;
begin
  if public.rc_role() not in ('kitchen', 'waiter', 'staff', 'admin') then
    raise exception 'Team access required' using errcode = '42501';
  end if;
  select * into o from public.rc_orders where id = p_order for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if o.data ? 'cancelledAt' then raise exception 'This order was cancelled' using errcode = '22023'; end if;
  d := o.data;
  times := coalesce(d -> 'times', '[]'::jsonb);

  if p_stage = 'preparing' then
    if coalesce((d ->> 'status')::int, 2) <> 2 or (d ? 'prepAt') then
      raise exception 'This order has already been started' using errcode = '22023';
    end if;
    if public.rc_role() not in ('kitchen', 'staff', 'admin') then
      raise exception 'Only kitchen staff can start preparation' using errcode = '42501';
    end if;
    d := d || jsonb_build_object('prepAt', now_iso);
  elsif p_stage = 'ready' then
    if coalesce((d ->> 'status')::int, 2) <> 2 or not (d ? 'prepAt') then
      raise exception 'Start preparing the order before marking it ready' using errcode = '22023';
    end if;
    if public.rc_role() not in ('kitchen', 'staff', 'admin') then
      raise exception 'Only kitchen staff can mark food ready' using errcode = '42501';
    end if;
    target := 4;
    while jsonb_array_length(times) < 4 loop times := times || to_jsonb(now_iso); end loop;
    times := jsonb_set(times, '{2}', to_jsonb(now_iso));
    times := jsonb_set(times, '{3}', to_jsonb(now_iso));
    d := d || jsonb_build_object('status', target, 'times', times);
  elsif p_stage = 'served' then
    if coalesce((d ->> 'status')::int, 2) <> 4 then
      raise exception 'Only food that is ready can be served' using errcode = '22023';
    end if;
    if public.rc_role() not in ('waiter', 'staff', 'admin') then
      raise exception 'Only the waiter can mark an order served' using errcode = '42501';
    end if;
    target := 5;
    while jsonb_array_length(times) < 5 loop times := times || to_jsonb(now_iso); end loop;
    times := jsonb_set(times, '{4}', to_jsonb(now_iso));
    d := d || jsonb_build_object('status', target, 'times', times);
  else
    raise exception 'Unknown stage: %', p_stage using errcode = '22023';
  end if;

  update public.rc_orders set data = d where id = p_order returning data into d;
  return d;
end
$$;

-- 6. Cancel / reject with a reason (never delete) ---------------------------------------------------------------------
create or replace function public.rc_cancel_order(p_order text, p_reason text, p_by text default '')
returns jsonb language plpgsql security definer set search_path = public as
$$
declare o public.rc_orders; d jsonb; reason text := public.rc_clean(p_reason, 200);
begin
  if public.rc_role() not in ('kitchen', 'staff', 'admin') then
    raise exception 'Only kitchen staff can cancel an order' using errcode = '42501';
  end if;
  if reason = '' then raise exception 'A cancellation reason is required' using errcode = '22023'; end if;
  select * into o from public.rc_orders where id = p_order for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if o.data ? 'cancelledAt' then raise exception 'This order is already cancelled' using errcode = '22023'; end if;
  if coalesce((o.data ->> 'status')::int, 2) >= 5 then
    raise exception 'A served order cannot be cancelled' using errcode = '22023';
  end if;
  d := o.data || jsonb_build_object(
    'cancelledAt', public.rc_iso(),
    'cancelReason', reason,
    'cancelledBy', public.rc_clean(p_by, 60)
  );
  update public.rc_orders set data = d where id = p_order returning data into d;
  return d;
end
$$;

-- 7. Service requests -------------------------------------------------------------------------------------------------
create or replace function public.rc_create_service_request(p_table int, p_type text, p_note text default '', p_client_key text default null)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare uid uuid := public.rc_need_user(); ckey text := nullif(public.rc_clean(p_client_key, 64), '');
        rid text; now_iso text := public.rc_iso(); existing public.rc_service_requests; d jsonb;
begin
  if p_table is null or p_table < 1 or p_table > 99 then raise exception 'Invalid table number' using errcode = '22023'; end if;
  if p_type not in ('waiter', 'water', 'plate', 'cutlery', 'bill', 'other') then
    raise exception 'Unknown request type' using errcode = '22023';
  end if;
  -- Same tap sent twice: return the first request. No duplicates.
  if ckey is not null then
    select * into existing from public.rc_service_requests where data ->> 'clientKey' = ckey limit 1;
    if found then return existing.data; end if;
  end if;
  -- Do not stack identical open requests for the same table (guest pressing the button repeatedly).
  select * into existing from public.rc_service_requests
    where data ->> 'table' = p_table::text and data ->> 'type' = p_type
      and data ->> 'status' in ('new', 'accepted', 'in_progress')
    order by data ->> 'createdAt' desc limit 1;
  if found then return existing.data; end if;

  rid := 'SR' || public.rc_day() || lpad(public.rc_next('service:' || public.rc_day())::text, 4, '0');
  d := jsonb_build_object(
    'id', rid, 'table', p_table, 'type', p_type, 'note', public.rc_clean(p_note, 200),
    'status', 'new', 'createdAt', now_iso, 'updatedAt', now_iso, 'clientKey', coalesce(ckey, '')
  );
  insert into public.rc_service_requests (id, data) values (rid, d);
  return d;
end
$$;

create or replace function public.rc_set_service_request(p_id text, p_status text, p_staff text default '', p_expected text default null)
returns jsonb language plpgsql security definer set search_path = public as
$$
declare r public.rc_service_requests; d jsonb; now_iso text := public.rc_iso(); cur text; rank_old int; rank_new int;
begin
  if public.rc_role() not in ('waiter', 'staff', 'admin') then
    raise exception 'Waiter access required' using errcode = '42501';
  end if;
  if p_status not in ('new', 'accepted', 'in_progress', 'completed') then
    raise exception 'Unknown request status' using errcode = '22023';
  end if;
  select * into r from public.rc_service_requests where id = p_id for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  cur := r.data ->> 'status';
  if p_expected is not null and cur <> p_expected then
    raise exception 'This request was already updated by another staff member' using errcode = '22023';
  end if;
  rank_old := case cur when 'new' then 0 when 'accepted' then 1 when 'in_progress' then 2 when 'completed' then 3 else -1 end;
  rank_new := case p_status when 'new' then 0 when 'accepted' then 1 when 'in_progress' then 2 when 'completed' then 3 end;
  if rank_new < rank_old then raise exception 'A service request cannot move backwards' using errcode = '22023'; end if;
  if rank_new > rank_old + 1 then raise exception 'Accept the request first' using errcode = '22023'; end if;
  d := r.data || jsonb_build_object('status', p_status, 'updatedAt', now_iso);
  if p_status = 'accepted' then
    d := d || jsonb_build_object('acceptedAt', now_iso, 'staff', public.rc_clean(p_staff, 60));
  elsif p_status = 'completed' then
    d := d || jsonb_build_object('completedAt', now_iso);
  end if;
  update public.rc_service_requests set data = d where id = p_id returning data into d;
  return d;
end
$$;

-- 8. Function permissions ---------------------------------------------------------------------------------------------
revoke execute on function public.rc_order_stage(text, text) from public, anon;
revoke execute on function public.rc_cancel_order(text, text, text) from public, anon;
revoke execute on function public.rc_create_service_request(int, text, text, text) from public, anon;
revoke execute on function public.rc_set_service_request(text, text, text, text) from public, anon;
grant execute on function public.rc_order_stage(text, text) to authenticated;
grant execute on function public.rc_cancel_order(text, text, text) to authenticated;
grant execute on function public.rc_create_service_request(int, text, text, text) to authenticated;
grant execute on function public.rc_set_service_request(text, text, text, text) to authenticated;

-- 9. Realtime ---------------------------------------------------------------------------------------------------------
do $$
begin
  begin execute 'alter publication supabase_realtime add table public.rc_service_requests'; exception when duplicate_object then null; end;
end $$;
