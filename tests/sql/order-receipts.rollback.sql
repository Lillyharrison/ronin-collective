-- Run atomically. All fixtures and access changes are rolled back.
BEGIN;
DO $$
DECLARE
  house uuid; receiver uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); changer uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
  req uuid:=gen_random_uuid(); ord uuid:=gen_random_uuid(); draft uuid:=gen_random_uuid(); cancelled uuid:=gen_random_uuid(); no_date uuid:=gen_random_uuid();
  cnt integer;
BEGIN
  SELECT id INTO house FROM public.properties ORDER BY id LIMIT 1;
  IF house IS NULL THEN RAISE EXCEPTION 'Needs one existing house'; END IF;
  INSERT INTO public.profiles(id,full_name,is_draft,assigned_property_ids) VALUES
    (receiver,'receipt-rollback-receiver',true,ARRAY[house]),(other,'receipt-rollback-other',true,ARRAY[house]),
    (changer,'receipt-rollback-changer',true,ARRAY[house]),(outsider,'receipt-rollback-outsider',true,'{}');
  INSERT INTO public.user_section_permissions(user_id,section,can_view,can_edit) VALUES(changer,'orders',true,true);
  INSERT INTO public.shopping_list_items(id,name,property_id,status,ordered_at) VALUES
    (req,'receipt-rollback-requested',house,'requested',NULL),(ord,'receipt-rollback-ordered',house,'ordered',now()),
    (draft,'receipt-rollback-draft',house,'draft',NULL),(cancelled,'receipt-rollback-cancelled',house,'cancelled',NULL),
    (no_date,'receipt-rollback-no-date',house,'ordered',NULL);
  PERFORM set_config('request.jwt.claim.sub',receiver::text,true);
  cnt:=public.confirm_items_received(ARRAY[req,ord,draft,cancelled,no_date]);
  IF cnt<>1 THEN RAISE EXCEPTION 'Only dated ordered row should be confirmed: %',cnt; END IF;
  IF EXISTS(SELECT 1 FROM public.shopping_list_items WHERE id=ANY(ARRAY[req,draft,cancelled,no_date]) AND status='received') THEN RAISE EXCEPTION 'Invalid row received'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.shopping_list_items WHERE id=ord AND received_by=receiver AND received_at IS NOT NULL AND status='received') THEN RAISE EXCEPTION 'Receipt missing'; END IF;
  IF public.confirm_items_received(ARRAY[ord])<>0 THEN RAISE EXCEPTION 'Duplicate confirmation'; END IF;
  PERFORM set_config('request.jwt.claim.sub',other::text,true);
  IF public.undo_items_received(ARRAY[ord])<>0 THEN RAISE EXCEPTION 'Other person undo allowed'; END IF;
  PERFORM set_config('request.jwt.claim.sub',receiver::text,true);
  IF public.undo_items_received(ARRAY[ord])<>1 THEN RAISE EXCEPTION 'Receiver undo denied'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.shopping_list_items WHERE id=ord AND status='ordered' AND received_by IS NULL AND received_at IS NULL) THEN RAISE EXCEPTION 'Undo did not restore'; END IF;
  IF public.undo_items_received(ARRAY[ord])<>0 THEN RAISE EXCEPTION 'Duplicate undo'; END IF;
  PERFORM public.confirm_items_received(ARRAY[ord]);
  PERFORM set_config('app.shopping_bypass','on',true);
  UPDATE public.shopping_list_items SET received_at=now()-interval '24 hours' WHERE id=ord;
  PERFORM set_config('app.shopping_bypass','off',true);
  IF public.undo_items_received(ARRAY[ord])<>1 THEN RAISE EXCEPTION '24h boundary denied'; END IF;
  PERFORM public.confirm_items_received(ARRAY[ord]);
  PERFORM set_config('app.shopping_bypass','on',true);
  UPDATE public.shopping_list_items SET received_at=now()-interval '25 hours' WHERE id=ord;
  PERFORM set_config('app.shopping_bypass','off',true);
  IF public.undo_items_received(ARRAY[ord])<>0 THEN RAISE EXCEPTION 'Expired receiver undo allowed'; END IF;
  PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
  IF public.undo_items_received(ARRAY[ord])<>0 THEN RAISE EXCEPTION 'House outsider undo allowed'; END IF;
  PERFORM set_config('request.jwt.claim.sub',changer::text,true);
  IF public.undo_items_received(ARRAY[ord])<>1 THEN RAISE EXCEPTION 'Orders Change older undo denied'; END IF;
  PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
  IF public.confirm_items_received(ARRAY[ord])<>0 THEN RAISE EXCEPTION 'House outsider confirmation allowed'; END IF;
  PERFORM set_config('request.jwt.claim.sub','',true);
  BEGIN
    PERFORM public.undo_items_received(ARRAY[ord]);
    RAISE EXCEPTION 'Signed-out undo allowed';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Not signed in' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
