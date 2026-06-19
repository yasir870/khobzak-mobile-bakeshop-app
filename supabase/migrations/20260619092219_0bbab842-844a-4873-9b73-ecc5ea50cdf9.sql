
-- 1) Drivers: avatar + suspension
ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT false;

-- 2) App pages (About / Privacy editable from Admin)
CREATE TABLE IF NOT EXISTS public.app_pages (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_pages TO anon, authenticated;
GRANT ALL ON public.app_pages TO service_role;
ALTER TABLE public.app_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read app pages" ON public.app_pages;
CREATE POLICY "Public can read app pages" ON public.app_pages FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admins manage app pages" ON public.app_pages;
CREATE POLICY "Admins manage app pages" ON public.app_pages FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO public.app_pages(slug, title, content) VALUES
  ('about', 'حول التطبيق', 'تطبيق خبزك لتوصيل الخبز الطازج إلى باب منزلك.'),
  ('privacy', 'سياسة الخصوصية', 'نحن نحترم خصوصيتك ولا نشارك بياناتك مع أي طرف ثالث.')
ON CONFLICT (slug) DO NOTHING;

-- 3) Bakery reviews
CREATE TABLE IF NOT EXISTS public.bakery_reviews (
  id BIGSERIAL PRIMARY KEY,
  bakery_id BIGINT NOT NULL REFERENCES public.bakeries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bakery_id, user_id)
);
GRANT SELECT ON public.bakery_reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.bakery_reviews TO authenticated;
GRANT ALL ON public.bakery_reviews TO service_role;
ALTER TABLE public.bakery_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read reviews" ON public.bakery_reviews;
CREATE POLICY "Public can read reviews" ON public.bakery_reviews FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users manage own reviews" ON public.bakery_reviews;
CREATE POLICY "Users manage own reviews" ON public.bakery_reviews FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_bakery_reviews_bakery ON public.bakery_reviews(bakery_id);

-- 4) Delivery code generator (bypasses RLS edge cases)
CREATE OR REPLACE FUNCTION public.generate_delivery_code(_order_id BIGINT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _driver_id BIGINT;
  _phone TEXT;
  _code TEXT;
BEGIN
  SELECT d.id INTO _driver_id
  FROM profiles p
  JOIN drivers d ON p.phone = d.phone
  WHERE p.id = auth.uid() AND p.user_type = 'driver';

  IF _driver_id IS NULL THEN
    RAISE EXCEPTION 'Not a driver';
  END IF;

  SELECT customer_phone INTO _phone
  FROM orders
  WHERE id = _order_id AND driver_id = _driver_id;

  IF _phone IS NULL THEN
    RAISE EXCEPTION 'Order not assigned to this driver';
  END IF;

  -- Invalidate previous unused codes
  UPDATE delivery_codes SET is_used = true
  WHERE order_id = _order_id AND is_used = false;

  _code := LPAD((floor(random() * 9000) + 1000)::int::text, 4, '0');

  INSERT INTO delivery_codes (order_id, code, driver_id, customer_phone)
  VALUES (_order_id, _code, _driver_id, _phone);

  -- Notify customer
  INSERT INTO notifications (customer_phone, order_id, title, message, type)
  VALUES (
    _phone, _order_id,
    '🔑 رمز تأكيد التسليم',
    'رمز التأكيد لطلبك #' || _order_id || ' هو: ' || _code || ' - أعطِ هذا الرمز للسائق عند الاستلام',
    'delivery_code'
  );

  RETURN _code;
END;
$$;

-- 5) Driver name helper (for "claimed by ... " UI)
CREATE OR REPLACE FUNCTION public.get_driver_name(_driver_id BIGINT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT name FROM drivers WHERE id = _driver_id;
$$;

GRANT EXECUTE ON FUNCTION public.generate_delivery_code(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_driver_name(BIGINT) TO authenticated;

-- 6) Ensure single admin (yh572831@gmail.com)
INSERT INTO public.user_roles(user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE email = 'yh572831@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- 7) Realtime
ALTER TABLE public.bakery_reviews REPLICA IDENTITY FULL;
ALTER TABLE public.drivers REPLICA IDENTITY FULL;
DO $$ BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.bakery_reviews; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.app_pages; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

-- 8) Updated-at trigger for new tables
DROP TRIGGER IF EXISTS trg_app_pages_touch ON public.app_pages;
CREATE TRIGGER trg_app_pages_touch BEFORE UPDATE ON public.app_pages
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_bakery_reviews_touch ON public.bakery_reviews;
CREATE TRIGGER trg_bakery_reviews_touch BEFORE UPDATE ON public.bakery_reviews
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
