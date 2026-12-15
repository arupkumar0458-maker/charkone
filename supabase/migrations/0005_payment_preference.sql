-- RestoCafe migration 0005: customer payment preference on an unpaid bill.
-- Apply AFTER 0004_staff_panel.sql in the Supabase SQL Editor. Keeps every existing row.
--
-- The customer picks how they INTEND to pay (at the counter, cash or UPI to the cashier).
-- This only records that preference on the bill:
--   pref 'upi'     -> bill stays 'open' (running, still accepts orders), payPref = 'upi'
--   pref 'counter' -> bill becomes 'counter' (counter screen highlights it), payPref = 'counter'
-- It NEVER marks a bill paid: only rc_settle_bill (staff/admin) closes a bill with money.
-- Repeating the same preference is a no-op, so duplicate taps cannot corrupt the bill.

create or replace function public.rc_set_pay_preference(p_bill text, p_pref text) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare
  b public.rc_bills := public.rc_my_bill(p_bill);
  now_iso text := public.rc_iso();
  new_data jsonb;
begin
  if p_pref not in ('counter', 'upi') then
    raise exception 'Invalid payment preference' using errcode = '22023';
  end if;
  if b.data ->> 'status' = 'paid' then
    raise exception 'This bill is already paid' using errcode = '22023';
  end if;
  if b.data ->> 'status' = 'upi_pending' then
    raise exception 'A UPI payment is already being confirmed for this bill' using errcode = '22023';
  end if;

  -- Same preference again: return the bill unchanged (idempotent retry).
  if b.data ->> 'payPref' = p_pref then
    if p_pref = 'upi' and b.data ->> 'status' = 'open' then return b.data; end if;
    if p_pref = 'counter' and b.data ->> 'status' = 'counter' then return b.data; end if;
  end if;

  if p_pref = 'counter' then
    new_data := b.data || jsonb_build_object(
      'status', 'counter', 'counterAt', now_iso,
      'payPref', 'counter', 'payPrefAt', now_iso);
  else
    new_data := b.data || jsonb_build_object(
      'status', 'open', 'counterAt', null,
      'payPref', 'upi', 'payPrefAt', now_iso);
  end if;
  return public.rc_set_bill(p_bill, new_data);
end
$$;

revoke execute on function public.rc_set_pay_preference(text, text) from public, anon;
grant execute on function public.rc_set_pay_preference(text, text) to authenticated;
