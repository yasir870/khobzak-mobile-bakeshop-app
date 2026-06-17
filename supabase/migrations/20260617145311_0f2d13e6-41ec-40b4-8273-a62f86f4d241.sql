
-- 1) Add bakery_id to orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS bakery_id BIGINT REFERENCES public.bakeries(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_orders_bakery_id ON public.orders(bakery_id);
CREATE INDEX IF NOT EXISTS idx_orders_status_driver ON public.orders(status, driver_id);

-- 2) Normalize status values to new workflow
UPDATE public.orders SET status = 'pending_restaurant' WHERE status = 'pending';
UPDATE public.orders SET status = 'in_transit' WHERE status IN ('on_the_way', 'in-transit');
-- 'accepted' (driver had accepted under old flow) → treat as preparing-assigned, map to in_transit if assigned, else preparing
-- Keep 'accepted' as 'preparing' so the bakery knows it's at restaurant stage but already claimed (unlikely combo). Safer: map to in_transit if driver_id present.
UPDATE public.orders SET status = 'in_transit' WHERE status = 'accepted' AND driver_id IS NOT NULL;
UPDATE public.orders SET status = 'preparing' WHERE status = 'accepted';

-- 3) Ensure REPLICA IDENTITY FULL so realtime UPDATE payloads include old.driver_id
ALTER TABLE public.orders REPLICA IDENTITY FULL;

-- 4) Drop old conflicting policies on orders
DROP POLICY IF EXISTS "Drivers can view pending unassigned orders" ON public.orders;
DROP POLICY IF EXISTS "Drivers can update pending orders" ON public.orders;
DROP POLICY IF EXISTS "Drivers can accept pending orders" ON public.orders;
DROP POLICY IF EXISTS "Drivers can update only their assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Drivers can view orders assigned to them" ON public.orders;
DROP POLICY IF EXISTS "Customers can confirm receipt" ON public.orders;

-- 5) Driver SELECT: see preparing-unassigned + their own assigned orders
CREATE POLICY "Drivers view preparing unassigned orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND status = 'preparing'
    AND driver_id IS NULL
    AND EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.user_type = 'driver'
    )
  );

CREATE POLICY "Drivers view their assigned orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND driver_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM profiles p
      JOIN drivers d ON p.phone = d.phone
      WHERE p.id = auth.uid() AND p.user_type = 'driver' AND d.id = orders.driver_id
    )
  );

-- 6) Driver UPDATE: only on orders already assigned to them (status transitions on their side)
CREATE POLICY "Drivers update their assigned orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND driver_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM profiles p
      JOIN drivers d ON p.phone = d.phone
      WHERE p.id = auth.uid() AND p.user_type = 'driver' AND d.id = orders.driver_id
    )
  )
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND driver_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM profiles p
      JOIN drivers d ON p.phone = d.phone
      WHERE p.id = auth.uid() AND p.user_type = 'driver' AND d.id = orders.driver_id
    )
  );

-- 7) Customer confirm receipt
CREATE POLICY "Customers can confirm receipt"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND status IN ('in_transit')
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.phone = orders.customer_phone)
  )
  WITH CHECK (
    status = 'received'
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.phone = orders.customer_phone)
  );

-- 8) Bakery owner policies: see and update orders for their bakery
CREATE POLICY "Bakeries view their orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND bakery_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.bakeries b
      WHERE b.id = orders.bakery_id AND b.owner_user_id = auth.uid()
    )
  );

CREATE POLICY "Bakeries update their orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND bakery_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.bakeries b
      WHERE b.id = orders.bakery_id AND b.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    bakery_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.bakeries b
      WHERE b.id = orders.bakery_id AND b.owner_user_id = auth.uid()
    )
    AND status IN ('pending_restaurant','preparing','in_transit','rejected')
    AND driver_id IS NULL OR status IN ('preparing','in_transit')
  );

-- 9) Atomic driver claim function: first driver wins.
CREATE OR REPLACE FUNCTION public.claim_order(_order_id BIGINT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _driver_id BIGINT;
  _updated INTEGER;
BEGIN
  -- Resolve driver id from the authenticated user
  SELECT d.id INTO _driver_id
  FROM profiles p
  JOIN drivers d ON p.phone = d.phone
  WHERE p.id = auth.uid() AND p.user_type = 'driver';

  IF _driver_id IS NULL THEN
    RETURN FALSE;
  END IF;

  UPDATE public.orders
  SET driver_id = _driver_id,
      updated_at = now()
  WHERE id = _order_id
    AND driver_id IS NULL
    AND status = 'preparing';

  GET DIAGNOSTICS _updated = ROW_COUNT;
  RETURN _updated > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_order(BIGINT) TO authenticated;
