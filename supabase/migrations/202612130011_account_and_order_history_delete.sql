-- ============================================================================
-- Migration 0011: Self-service Account Deletion & Business Order History Delete
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Remove orders belonging to businesses owned by this user first
  DELETE FROM public.orders
  WHERE business_id IN (
    SELECT id FROM public.businesses WHERE owner_id = v_user_id
  );

  -- Remove orders placed by this user as a customer
  DELETE FROM public.orders
  WHERE customer_id = v_user_id;

  -- Remove staff invitations and ownership transfers created by this user
  DELETE FROM public.staff_invitations
  WHERE created_by = v_user_id;

  DELETE FROM public.business_ownership_transfers
  WHERE from_owner_id = v_user_id;

  -- Remove businesses owned by this user
  DELETE FROM public.businesses
  WHERE owner_id = v_user_id;

  -- Delete the auth user (cascades profiles, sessions, identities, borders, carts, memberships, reviews)
  DELETE FROM auth.users
  WHERE id = v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_business_order(
  p_business_id uuid,
  p_order_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.businesses
    WHERE id = p_business_id
      AND owner_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Only the business owner can delete order history';
  END IF;

  DELETE FROM public.orders
  WHERE id = p_order_id
    AND business_id = p_business_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_business_order(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_business_order(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.clear_business_order_history(
  p_business_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_deleted integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.businesses
    WHERE id = p_business_id
      AND owner_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Only the business owner can clear order history';
  END IF;

  DELETE FROM public.orders
  WHERE business_id = p_business_id
    AND status IN ('completed', 'cancelled');

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.clear_business_order_history(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clear_business_order_history(uuid) TO authenticated;
