-- ===============================================================
-- Security hardening — paste into the Supabase SQL editor and run.
-- Safe to run more than once, and safe to run before or after the
-- other files (stripe.sql, ap.sql, team-portal.sql, overtime.sql).
-- Re-run it after running any of those for the first time.
--
-- What it fixes (from the 2026-12 security audit):
--   1. The public registration form could submit a registration that
--      was already "approved" and "paid", or linked to someone else's
--      player row. Now the public can only create a fresh, unpaid one.
--   2. Only admins can read or change registrations (emails, phone
--      numbers, emergency contacts, payments). Scorekeepers never
--      needed them: their screen is the game sheet.
--   3. The standings and player_stats views ran with the owner's
--      rights (Supabase "Security Definer View" error). They now run
--      with the visitor's rights. Same data, since everything in them
--      is public anyway.
--   4. Functions that run with extra rights get a fixed search_path,
--      and the internal ones (trigger functions, the payments PIN) can
--      no longer be called by logged-out visitors through the API.
-- ===============================================================

-- ---------- 1. public sign-ups: fresh and unpaid only --------------
do $$
begin
  drop policy if exists "public submit" on public.registrations;
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'registrations'
                and column_name = 'stripe_session_id') then
    -- stripe.sql has been run: also block every payment column
    create policy "public submit" on public.registrations for insert with check (
      payment_status = 'unpaid' and status = 'new' and player_id is null
      and coalesce(amount_paid_cents, 0) = 0 and coalesce(installments_paid, 0) = 0
      and payment_type is null and plan_status is null and paid_at is null
      and stripe_customer_id is null and stripe_subscription_id is null and stripe_session_id is null
    );
  else
    create policy "public submit" on public.registrations for insert with check (
      payment_status = 'unpaid' and status = 'new' and player_id is null
    );
  end if;
end $$;

-- ---------- 2. registrations are admin-only ----------------------
drop policy if exists "staff read regs" on public.registrations;
drop policy if exists "admin read regs" on public.registrations;
create policy "admin read regs" on public.registrations for select using (is_admin());

drop policy if exists "staff manage regs" on public.registrations;
drop policy if exists "admin manage regs" on public.registrations;
create policy "admin manage regs" on public.registrations for update using (is_admin()) with check (is_admin());

-- ---------- 3. views run as the visitor --------------------------
alter view public.standings    set (security_invoker = true);
alter view public.player_stats set (security_invoker = true);

-- ---------- 4. functions ----------------------------------------
alter function public.is_staff()               set search_path = public;
alter function public.is_admin()               set search_path = public;
alter function public.registration_to_roster() set search_path = public;

-- Trigger functions are never called directly. (Triggers still fire:
-- Postgres only checks this permission when a trigger is created.)
revoke execute on function public.registration_to_roster() from public, anon, authenticated;

do $$
begin
  -- Payments PIN (created in the dashboard, not in schema.sql).
  -- pgcrypto's crypt() lives in the "extensions" schema.
  if to_regprocedure('public.check_payments_pin(text)') is not null then
    alter function public.check_payments_pin(text) set search_path = public, extensions;
    revoke execute on function public.check_payments_pin(text) from public, anon;
    grant  execute on function public.check_payments_pin(text) to authenticated;
  end if;
  if to_regprocedure('public.set_payments_pin(text)') is not null then
    alter function public.set_payments_pin(text) set search_path = public, extensions;
    revoke execute on function public.set_payments_pin(text) from public, anon;
    grant  execute on function public.set_payments_pin(text) to authenticated;
  end if;
  -- Event-trigger helper that switches RLS on for new tables.
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
