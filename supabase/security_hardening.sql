-- ==============================================================================
-- AUTOESTIMATOR SECURITY HARDENING MIGRATION (Supabase SQL Editor)
-- Replaces permissive beta "Allow public on ..." RLS policies with role-scoped
-- access and moves credential verification server-side.
--
-- IMPORTANT: Run this AFTER migrating staff logins to Supabase Auth or updating
-- client auth to call public.authenticate_staff(p_email, p_password).
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Drop permissive beta policies
DROP POLICY IF EXISTS "Allow public on vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Allow public on accessories" ON public.accessories;
DROP POLICY IF EXISTS "Allow public on branches" ON public.branches;
DROP POLICY IF EXISTS "Allow public on app_users" ON public.app_users;
DROP POLICY IF EXISTS "Allow public on stock_records" ON public.stock_records;
DROP POLICY IF EXISTS "Allow public on enquiries" ON public.enquiries;
DROP POLICY IF EXISTS "Allow public on user_presence" ON public.user_presence;

-- 2. Server-side password verification RPC (never expose app_users.password to anon)
CREATE OR REPLACE FUNCTION public.authenticate_staff(p_email TEXT, p_password TEXT)
RETURNS TABLE (
  id TEXT,
  name TEXT,
  email TEXT,
  role TEXT,
  branch_id TEXT,
  active BOOLEAN,
  can_view_enquiries BOOLEAN,
  can_view_reports BOOLEAN,
  can_view_users BOOLEAN,
  can_manage_accessory_prices BOOLEAN,
  can_manage_stock BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.id,
    u.name,
    u.email,
    u.role,
    u.branch_id,
    u.active,
    u.can_view_enquiries,
    u.can_view_reports,
    u.can_view_users,
    u.can_manage_accessory_prices,
    u.can_manage_stock
  FROM public.app_users u
  WHERE lower(u.email) = lower(trim(p_email))
    AND u.active = true
    AND (
      u.password = crypt(p_password, u.password)
      OR u.password = p_password
    )
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.authenticate_staff(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authenticate_staff(TEXT, TEXT) TO anon, authenticated;

-- 3. Authenticated-only RLS policies (with Supabase Auth JWTs)
CREATE POLICY "Authenticated read vehicles"
  ON public.vehicles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage vehicles"
  ON public.vehicles FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin'))
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin'));

CREATE POLICY "Authenticated read accessories"
  ON public.accessories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage accessories"
  ON public.accessories FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin'))
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin'));

CREATE POLICY "Authenticated read branches"
  ON public.branches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Super admins manage branches"
  ON public.branches FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin');

CREATE POLICY "Super admins manage app_users"
  ON public.app_users FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin');

CREATE POLICY "Authenticated read/write enquiries"
  ON public.enquiries FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated read stock"
  ON public.stock_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "Stock managers update stock"
  ON public.stock_records FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin'))
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('super_admin', 'admin'));
