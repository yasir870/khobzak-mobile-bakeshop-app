DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DROP POLICY IF EXISTS "Drivers view preparing unassigned orders" ON public.orders;

CREATE POLICY "Drivers view available unassigned orders"
ON public.orders
FOR SELECT
TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND driver_id IS NULL
  AND status IN ('preparing', 'ready_for_delivery', 'in_transit')
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.user_type = 'driver'
  )
);

DROP POLICY IF EXISTS "Bakeries update their orders" ON public.orders;

CREATE POLICY "Bakeries update their orders"
ON public.orders
FOR UPDATE
TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND bakery_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.bakeries b
    WHERE b.id = orders.bakery_id
      AND b.owner_user_id = auth.uid()
  )
)
WITH CHECK (
  auth.uid() IS NOT NULL
  AND bakery_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.bakeries b
    WHERE b.id = orders.bakery_id
      AND b.owner_user_id = auth.uid()
  )
  AND (
    (driver_id IS NULL AND status IN ('pending_restaurant', 'preparing', 'ready_for_delivery', 'in_transit', 'rejected'))
    OR
    (driver_id IS NOT NULL AND status IN ('preparing', 'ready_for_delivery', 'in_transit'))
  )
);

CREATE OR REPLACE FUNCTION public.claim_order(_order_id bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _driver_id BIGINT;
  _updated INTEGER;
BEGIN
  SELECT d.id INTO _driver_id
  FROM public.profiles p
  JOIN public.drivers d ON p.phone = d.phone
  WHERE p.id = auth.uid()
    AND p.user_type = 'driver'
    AND COALESCE(d.approved, true) = true
    AND COALESCE(d.suspended, false) = false;

  IF _driver_id IS NULL THEN
    RETURN FALSE;
  END IF;

  UPDATE public.orders
  SET driver_id = _driver_id,
      status = CASE
        WHEN status IN ('ready_for_delivery', 'in_transit') THEN 'in_transit'
        ELSE status
      END,
      updated_at = now()
  WHERE id = _order_id
    AND driver_id IS NULL
    AND status IN ('preparing', 'ready_for_delivery', 'in_transit');

  GET DIAGNOSTICS _updated = ROW_COUNT;
  RETURN _updated > 0;
END;
$function$;