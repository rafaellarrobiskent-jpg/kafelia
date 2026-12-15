-- ============================================================================
-- Migration 0014: Fix admin_upsert_platform_event to use requirement_type / requirement_value
-- ============================================================================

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
      requirement_type,
      requirement_value,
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
      'min_completed_orders',
      GREATEST(1, coalesce(p_min_orders, 1)),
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
        requirement_type = 'min_completed_orders',
        requirement_value = GREATEST(1, coalesce(p_min_orders, 1)),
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
