CREATE OR REPLACE FUNCTION public.confirm_items_received(_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE me uuid := auth.uid(); cnt int := 0; oid uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  PERFORM set_config('app.shopping_bypass', 'on', true);
  UPDATE shopping_list_items SET status = 'received', received_at = now(), received_by = me
    WHERE id = ANY(_ids) AND status = 'ordered' AND ordered_at IS NOT NULL AND property_id IS NOT NULL AND user_can_access_property(me, property_id);
  GET DIAGNOSTICS cnt = ROW_COUNT;
  PERFORM set_config('app.shopping_bypass', 'off', true);
  FOR oid IN SELECT DISTINCT order_id FROM shopping_list_items WHERE id = ANY(_ids) AND order_id IS NOT NULL LOOP
    IF NOT EXISTS (SELECT 1 FROM shopping_list_items WHERE order_id = oid AND status IN ('requested', 'ordered')) THEN
      UPDATE orders SET status = 'delivered', delivered_at = COALESCE(delivered_at, now()) WHERE id = oid AND status <> 'delivered';
    END IF;
  END LOOP;
  RETURN cnt;
END;
$function$;
CREATE OR REPLACE FUNCTION public.undo_items_received(_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE me uuid := auth.uid(); cnt int := 0;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  PERFORM set_config('app.shopping_bypass', 'on', true);
  UPDATE public.shopping_list_items SET status='ordered', received_at=NULL, received_by=NULL
  WHERE id=ANY(_ids) AND status='received' AND property_id IS NOT NULL
    AND public.user_can_access_property(me, property_id)
    AND (public.can_edit_orders(me) OR (received_by=me AND received_at>=now()-interval '24 hours'));
  GET DIAGNOSTICS cnt = ROW_COUNT;
  PERFORM set_config('app.shopping_bypass', 'off', true);
  RETURN cnt;
END;
$function$;
REVOKE ALL ON FUNCTION public.undo_items_received(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.undo_items_received(uuid[]) TO authenticated, service_role;