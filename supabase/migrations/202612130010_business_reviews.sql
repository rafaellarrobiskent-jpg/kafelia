-- Customer ratings & reviews for coffee shops (one review per customer per shop, owners cannot rate their own shop)
CREATE TABLE IF NOT EXISTS public.business_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT business_reviews_business_user_unique UNIQUE (business_id, user_id)
);

CREATE INDEX IF NOT EXISTS business_reviews_business_id_idx
  ON public.business_reviews (business_id);

CREATE INDEX IF NOT EXISTS business_reviews_user_id_idx
  ON public.business_reviews (user_id);

ALTER TABLE public.business_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviews_anon_read" ON public.business_reviews;
CREATE POLICY "reviews_anon_read"
  ON public.business_reviews FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.status IN ('active', 'paused')
    )
  );

DROP POLICY IF EXISTS "reviews_auth_read" ON public.business_reviews;
CREATE POLICY "reviews_auth_read"
  ON public.business_reviews FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id AND b.status IN ('active', 'paused')
    )
    OR (SELECT private.is_business_member(business_id))
  );

DROP POLICY IF EXISTS "reviews_customer_insert" ON public.business_reviews;
CREATE POLICY "reviews_customer_insert"
  ON public.business_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id
        AND b.status IN ('active', 'paused')
        AND b.owner_id <> (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "reviews_customer_update" ON public.business_reviews;
CREATE POLICY "reviews_customer_update"
  ON public.business_reviews FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_id
        AND b.status IN ('active', 'paused')
        AND b.owner_id <> (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "reviews_customer_delete" ON public.business_reviews;
CREATE POLICY "reviews_customer_delete"
  ON public.business_reviews FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));
