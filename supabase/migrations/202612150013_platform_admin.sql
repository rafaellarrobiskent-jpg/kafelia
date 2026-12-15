-- ============================================================================
-- Migration 0013: Platform Administrator Role, Suspension, Platform Events,
--                 Reports, Admin Activity Logs, and Admin RLS Policies
-- ============================================================================

-- 1. Extend profiles with Platform Admin flag & non-destructive suspension
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_platform_admin boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended')),
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS suspended_reason text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS profiles_is_platform_admin_idx
  ON public.profiles (is_platform_admin) WHERE is_platform_admin = true;
CREATE INDEX IF NOT EXISTS profiles_account_status_idx
  ON public.profiles (account_status);

-- 2. Extend businesses status to support non-destructive 'suspended' state
ALTER TABLE public.businesses
  DROP CONSTRAINT IF EXISTS businesses_status_check;

ALTER TABLE public.businesses
  ADD CONSTRAINT businesses_status_check
  CHECK (status IN ('active', 'paused', 'suspended', 'closed'));

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS suspended_reason text NOT NULL DEFAULT '';

-- 3. Extend events to support Platform-Wide Events (business_id IS NULL)
ALTER TABLE public.events
  ALTER COLUMN business_id DROP NOT NULL;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'business'
    CHECK (scope IN ('business', 'platform'));

CREATE INDEX IF NOT EXISTS events_scope_idx ON public.events (scope);

-- 4. Platform Reports table (reported users & reported businesses)
CREATE TABLE IF NOT EXISTS public.platform_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_type text NOT NULL CHECK (target_type IN ('user', 'business')),
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 160),
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  resolution_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_reports_target_check CHECK (
    (target_type = 'user' AND target_user_id IS NOT NULL)
    OR (target_type = 'business' AND target_business_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS platform_reports_status_idx ON public.platform_reports (status);
CREATE INDEX IF NOT EXISTS platform_reports_created_at_idx ON public.platform_reports (created_at DESC);

ALTER TABLE public.platform_reports ENABLE ROW LEVEL SECURITY;

-- 5. Admin Activity Logs table (audit trail, never stores secrets/passwords)
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_activity_logs_created_at_idx
  ON public.admin_activity_logs (created_at DESC);

ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- 6. Helper function: is_platform_admin()
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_platform_admin = true
      AND account_status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- 7. Anti-escalation & last-admin protection trigger on profiles
CREATE OR REPLACE FUNCTION public.guard_profile_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_caller_is_admin boolean := false;
  v_remaining_admins integer := 0;
BEGIN
  -- Allow direct SQL Editor / postgres migrations when auth.uid() is NULL
  IF v_caller IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_caller AND is_platform_admin = true AND account_status = 'active'
  ) INTO v_caller_is_admin;

  -- Block ordinary users from modifying admin or suspension fields
  IF NOT v_caller_is_admin THEN
    IF NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin
       OR NEW.account_status IS DISTINCT FROM OLD.account_status
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason THEN
      RAISE EXCEPTION 'Unauthorized modification of administrative or account status fields';
    END IF;
    RETURN NEW;
  END IF;

  -- Prevent removing or suspending the last active Platform Admin
  IF (OLD.is_platform_admin = true AND OLD.account_status = 'active')
     AND (NEW.is_platform_admin = false OR NEW.account_status <> 'active') THEN
    SELECT count(*) INTO v_remaining_admins
    FROM public.profiles
    WHERE is_platform_admin = true
      AND account_status = 'active'
      AND id <> OLD.id;

    IF v_remaining_admins = 0 THEN
      RAISE EXCEPTION 'Cannot remove or suspend the last active Platform Administrator';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_admin_fields ON public.profiles;
CREATE TRIGGER trg_guard_profile_admin_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_admin_fields();

-- 8. Admin SECURITY DEFINER RPCs (with audit logging)
CREATE OR REPLACE FUNCTION public.admin_set_user_status(
  p_user_id uuid,
  p_status text,
  p_reason text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin privileges required';
  END IF;

  IF p_status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Invalid account status';
  END IF;

  UPDATE public.profiles
  SET account_status = p_status,
      suspended_at = CASE WHEN p_status = 'suspended' THEN now() ELSE NULL END,
      suspended_reason = CASE WHEN p_status = 'suspended' THEN trim(coalesce(p_reason, '')) ELSE '' END,
      updated_at = now()
  WHERE id = p_user_id;

  INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
  VALUES (
    v_admin_id,
    CASE WHEN p_status = 'suspended' THEN 'user.suspended' ELSE 'user.reactivated' END,
    'profile',
    p_user_id::text,
    jsonb_build_object('status', p_status, 'reason', trim(coalesce(p_reason, '')))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_status(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_business_status(
  p_business_id uuid,
  p_status text,
  p_reason text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_current_status text;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin privileges required';
  END IF;

  IF p_status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Admin may only set business status to active or suspended';
  END IF;

  SELECT status INTO v_current_status FROM public.businesses WHERE id = p_business_id;
  IF v_current_status IS NULL THEN
    RAISE EXCEPTION 'Business not found';
  END IF;
  IF v_current_status = 'closed' THEN
    RAISE EXCEPTION 'Permanently closed businesses cannot be reactivated';
  END IF;

  UPDATE public.businesses
  SET status = p_status,
      suspended_at = CASE WHEN p_status = 'suspended' THEN now() ELSE NULL END,
      suspended_reason = CASE WHEN p_status = 'suspended' THEN trim(coalesce(p_reason, '')) ELSE '' END,
      updated_at = now()
  WHERE id = p_business_id;

  INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
  VALUES (
    v_admin_id,
    CASE WHEN p_status = 'suspended' THEN 'business.suspended' ELSE 'business.reactivated' END,
    'business',
    p_business_id::text,
    jsonb_build_object('status', p_status, 'reason', trim(coalesce(p_reason, '')))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_business_status(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_business_status(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_upsert_platform_event(
  p_event_id uuid,
  p_name text,
  p_description text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_min_orders integer,
  p_reward_border_id uuid,
  p_is_active boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_id uuid;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin privileges required';
  END IF;

  IF p_event_id IS NULL THEN
    INSERT INTO public.events (
      business_id,
      scope,
      name,
      description,
      starts_at,
      ends_at,
      participation_requirement,
      reward_border_id,
      is_active
    )
    VALUES (
      NULL,
      'platform',
      trim(p_name),
      trim(coalesce(p_description, '')),
      p_starts_at,
      p_ends_at,
      jsonb_build_object('min_completed_orders', GREATEST(1, coalesce(p_min_orders, 1))),
      p_reward_border_id,
      coalesce(p_is_active, true)
    )
    RETURNING id INTO v_id;

    INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
    VALUES (v_admin_id, 'platform_event.created', 'event', v_id::text, jsonb_build_object('name', trim(p_name)));
  ELSE
    UPDATE public.events
    SET name = trim(p_name),
        description = trim(coalesce(p_description, '')),
        starts_at = p_starts_at,
        ends_at = p_ends_at,
        participation_requirement = jsonb_build_object('min_completed_orders', GREATEST(1, coalesce(p_min_orders, 1))),
        reward_border_id = p_reward_border_id,
        is_active = coalesce(p_is_active, true),
        updated_at = now()
    WHERE id = p_event_id AND scope = 'platform'
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Platform event not found';
    END IF;

    INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
    VALUES (v_admin_id, 'platform_event.updated', 'event', v_id::text, jsonb_build_object('name', trim(p_name), 'is_active', p_is_active));
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_platform_event(uuid, text, text, timestamptz, timestamptz, integer, uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_platform_event(uuid, text, text, timestamptz, timestamptz, integer, uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_upsert_profile_border(
  p_border_id uuid,
  p_slug text,
  p_name text,
  p_description text,
  p_css_config jsonb,
  p_is_active boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_id uuid;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin privileges required';
  END IF;

  IF p_border_id IS NULL THEN
    INSERT INTO public.profile_borders (slug, name, description, css_config, is_default, is_active)
    VALUES (
      lower(trim(p_slug)),
      trim(p_name),
      trim(coalesce(p_description, '')),
      coalesce(p_css_config, '{"variant":"event"}'::jsonb),
      false,
      coalesce(p_is_active, true)
    )
    RETURNING id INTO v_id;

    INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
    VALUES (v_admin_id, 'border.created', 'profile_border', v_id::text, jsonb_build_object('slug', lower(trim(p_slug)), 'name', trim(p_name)));
  ELSE
    UPDATE public.profile_borders
    SET name = trim(p_name),
        description = trim(coalesce(p_description, '')),
        css_config = coalesce(p_css_config, css_config),
        is_active = coalesce(p_is_active, is_active)
    WHERE id = p_border_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Profile border not found';
    END IF;

    INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
    VALUES (v_admin_id, 'border.updated', 'profile_border', v_id::text, jsonb_build_object('name', trim(p_name), 'is_active', p_is_active));
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_profile_border(uuid, text, text, text, jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_profile_border(uuid, text, text, text, jsonb, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_resolve_report(
  p_report_id uuid,
  p_status text,
  p_note text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin privileges required';
  END IF;

  IF p_status NOT IN ('reviewed', 'resolved', 'dismissed') THEN
    RAISE EXCEPTION 'Invalid report status';
  END IF;

  UPDATE public.platform_reports
  SET status = p_status,
      reviewed_by = v_admin_id,
      reviewed_at = now(),
      resolution_note = trim(coalesce(p_note, ''))
  WHERE id = p_report_id;

  INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
  VALUES (
    v_admin_id,
    'report.' || p_status,
    'platform_report',
    p_report_id::text,
    jsonb_build_object('status', p_status, 'note', trim(coalesce(p_note, '')))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_resolve_report(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_resolve_report(uuid, text, text) TO authenticated;

-- 9. Platform Admin RLS Policies (additive; preserves all existing policies)
DROP POLICY IF EXISTS "Platform admin reads all profiles" ON public.profiles;
CREATE POLICY "Platform admin reads all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all businesses" ON public.businesses;
CREATE POLICY "Platform admin reads all businesses"
  ON public.businesses FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all memberships" ON public.business_memberships;
CREATE POLICY "Platform admin reads all memberships"
  ON public.business_memberships FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all orders" ON public.orders;
CREATE POLICY "Platform admin reads all orders"
  ON public.orders FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all order items" ON public.order_items;
CREATE POLICY "Platform admin reads all order items"
  ON public.order_items FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all products" ON public.products;
CREATE POLICY "Platform admin reads all products"
  ON public.products FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all events" ON public.events;
CREATE POLICY "Platform admin reads all events"
  ON public.events FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all event participations" ON public.event_participations;
CREATE POLICY "Platform admin reads all event participations"
  ON public.event_participations FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all user borders" ON public.user_borders;
CREATE POLICY "Platform admin reads all user borders"
  ON public.user_borders FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin reads all reward grants" ON public.reward_grants;
CREATE POLICY "Platform admin reads all reward grants"
  ON public.reward_grants FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Authenticated users can submit platform reports" ON public.platform_reports;
CREATE POLICY "Authenticated users can submit platform reports"
  ON public.platform_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid());

DROP POLICY IF EXISTS "Platform admin reads all platform reports" ON public.platform_reports;
CREATE POLICY "Platform admin reads all platform reports"
  ON public.platform_reports FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR reporter_id = auth.uid());

DROP POLICY IF EXISTS "Platform admin reads activity logs" ON public.admin_activity_logs;
CREATE POLICY "Platform admin reads activity logs"
  ON public.admin_activity_logs FOR SELECT TO authenticated
  USING (public.is_platform_admin());
