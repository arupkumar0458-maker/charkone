-- RestoCafe backend schema. Paste this whole file into Supabase -> SQL Editor -> Run. Safe to run again.

-- 1. Tables (all share the same shape: id + data json + updated_at) ------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['rc_orders','rc_bills','rc_accounts','rc_reviews','rc_bookings','rc_messages','rc_settings','rc_menu_overrides']
  loop
    execute format('create table if not exists public.%I (id text primary key, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('create index if not exists %I on public.%I (updated_at desc)', t || '_upd', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- 2. Who is staff / admin: set in app_metadata (only you can edit it, a user cannot change their own) -------------
create or replace function public.rc_role() returns text language sql stable as
$$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') $$;
create or replace function public.rc_is_staff() returns boolean language sql stable as
$$ select public.rc_role() in ('staff', 'admin') $$;
create or replace function public.rc_is_admin() returns boolean language sql stable as
$$ select public.rc_role() = 'admin' $$;

-- 3. Row level security ------------------------------------------------------------------------------------
-- Drop old policies so this file can be re-run.
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename like 'rc\_%' escape '\'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- Orders: anyone can place one (it must start as "placed + confirmed"), only staff can change or delete.
create policy orders_read   on public.rc_orders for select to anon, authenticated using (true);
create policy orders_insert on public.rc_orders for insert to anon, authenticated with check ((data->>'status') = '2');
create policy orders_update on public.rc_orders for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy orders_delete on public.rc_orders for delete to authenticated using (public.rc_is_admin());

-- Bills: customers may open a bill and ask to pay (counter / UPI), but can never mark one "paid" or touch a paid one.
create policy bills_read   on public.rc_bills for select to anon, authenticated using (true);
create policy bills_insert on public.rc_bills for insert to anon, authenticated with check ((data->>'status') <> 'paid');
create policy bills_update_customer on public.rc_bills for update to anon
  using ((data->>'status') <> 'paid') with check ((data->>'status') <> 'paid');
create policy bills_update_staff on public.rc_bills for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy bills_delete on public.rc_bills for delete to authenticated using (public.rc_is_admin());

-- Customer accounts (name + mobile + visits).
create policy accounts_read   on public.rc_accounts for select to anon, authenticated using (true);
create policy accounts_insert on public.rc_accounts for insert to anon, authenticated with check (true);
create policy accounts_update on public.rc_accounts for update to anon, authenticated using (true) with check (true);
create policy accounts_delete on public.rc_accounts for delete to authenticated using (public.rc_is_admin());

-- Reviews: public to read and to post, staff manage.
create policy reviews_read   on public.rc_reviews for select to anon, authenticated using (true);
create policy reviews_insert on public.rc_reviews for insert to anon, authenticated with check (true);
create policy reviews_update on public.rc_reviews for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy reviews_delete on public.rc_reviews for delete to authenticated using (public.rc_is_admin());

-- Table requests and contact messages: visitors can only send, only staff can read them.
create policy bookings_insert on public.rc_bookings for insert to anon, authenticated with check (true);
create policy bookings_staff   on public.rc_bookings for select to authenticated using (public.rc_is_staff());
create policy bookings_update  on public.rc_bookings for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy bookings_delete  on public.rc_bookings for delete to authenticated using (public.rc_is_admin());
create policy messages_insert on public.rc_messages for insert to anon, authenticated with check (true);
create policy messages_staff   on public.rc_messages for select to authenticated using (public.rc_is_staff());
create policy messages_update  on public.rc_messages for update to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());
create policy messages_delete  on public.rc_messages for delete to authenticated using (public.rc_is_admin());

-- Settings (UPI ID and payee name): everyone reads, ONLY admin writes. Nobody else can redirect payments.
create policy settings_read  on public.rc_settings for select to anon, authenticated using (true);
create policy settings_admin on public.rc_settings for all to authenticated using (public.rc_is_admin()) with check (public.rc_is_admin());

-- Menu price / sold-out overrides: everyone reads, staff write.
create policy menuov_read  on public.rc_menu_overrides for select to anon, authenticated using (true);
create policy menuov_staff on public.rc_menu_overrides for all to authenticated using (public.rc_is_staff()) with check (public.rc_is_staff());

-- 3b. Server-side clock: updated_at is always set by the database, so a phone with a wrong clock can never hide its changes --------
create or replace function public.rc_touch() returns trigger language plpgsql as
$$ begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['rc_orders','rc_bills','rc_accounts','rc_reviews','rc_bookings','rc_messages','rc_settings','rc_menu_overrides']
  loop
    execute format('drop trigger if exists rc_touch on public.%I', t);
    execute format('create trigger rc_touch before insert or update on public.%I for each row execute function public.rc_touch()', t);
  end loop;
end $$;

-- 3c. Roles are given automatically to the two café logins (no separate SQL step to forget) -----------------------------------
-- Turn OFF "Allow new users to sign up" in Supabase -> Authentication -> Providers -> Email, so nobody else can register.
create or replace function public.rc_assign_role() returns trigger language plpgsql security definer set search_path = public as
$$
begin
  if lower(new.email) = 'admin@restocafe.app' then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb;
  elsif lower(new.email) = 'staff@restocafe.app' then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role":"staff"}'::jsonb;
  end if;
  return new;
end
$$;
drop trigger if exists rc_assign_role on auth.users;
create trigger rc_assign_role before insert or update of email on auth.users for each row execute function public.rc_assign_role();

-- Also fix users that already exist
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb where lower(email) = 'admin@restocafe.app';
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"staff"}'::jsonb where lower(email) = 'staff@restocafe.app';

-- 4. Live updates -----------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['rc_orders','rc_bills','rc_accounts','rc_reviews','rc_bookings','rc_messages','rc_settings','rc_menu_overrides']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
