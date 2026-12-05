-- Run as an authorized database operator. No test rows or request links survive.
BEGIN;
DO $test$
DECLARE
  actor uuid; us uuid; uk uuid; item uuid; request_id uuid; request2 uuid;
  invalid jsonb; houses uuid[]; result jsonb; saved public.order_library_items%ROWTYPE;
BEGIN
  SELECT user_id INTO actor FROM public.user_roles WHERE role='master_admin' ORDER BY user_id LIMIT 1;
  SELECT id INTO us FROM public.properties WHERE country='USA' ORDER BY id LIMIT 1;
  SELECT id INTO uk FROM public.properties WHERE country='United Kingdom' ORDER BY id LIMIT 1;
  IF actor IS NULL OR us IS NULL OR uk IS NULL THEN RAISE EXCEPTION 'Test needs an administrator and USA/UK houses'; END IF;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  INSERT INTO public.order_library_items(name) VALUES('ROLLBACK TEST - Library availability valid') RETURNING id INTO item;
  -- Both inserts and updates must reject every contradictory combination.
  FOR invalid IN SELECT value FROM jsonb_array_elements(jsonb_build_array(
    jsonb_build_object('not_available_in_uk',false,'send_on_plane',true,'property_ids','[]'::jsonb),
    jsonb_build_object('not_available_in_uk',true,'send_on_plane',true,'uk_website_url','https://uk.test/item','property_ids','[]'::jsonb),
    jsonb_build_object('not_available_in_uk',true,'send_on_plane',true,'uk_asin','B0ABCDEF12','property_ids','[]'::jsonb),
    jsonb_build_object('not_available_in_uk',true,'send_on_plane',false,'property_ids','[]'::jsonb),
    jsonb_build_object('not_available_in_uk',true,'send_on_plane',false,'property_ids',jsonb_build_array(uk)),
    jsonb_build_object('not_available_in_uk',true,'send_on_plane',false,'property_ids',jsonb_build_array(us))
  )) LOOP
    BEGIN
      INSERT INTO public.order_library_items(name,not_available_in_uk,send_on_plane,uk_website_url,uk_asin,property_ids)
      VALUES('ROLLBACK TEST - Library availability invalid',(invalid->>'not_available_in_uk')::boolean,(invalid->>'send_on_plane')::boolean,invalid->>'uk_website_url',invalid->>'uk_asin',ARRAY(SELECT value::uuid FROM jsonb_array_elements_text(invalid->'property_ids')));
      RAISE EXCEPTION 'Contradictory insert unexpectedly succeeded: %',invalid;
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
      UPDATE public.order_library_items SET not_available_in_uk=(invalid->>'not_available_in_uk')::boolean,send_on_plane=(invalid->>'send_on_plane')::boolean,uk_website_url=invalid->>'uk_website_url',uk_asin=invalid->>'uk_asin',property_ids=ARRAY(SELECT value::uuid FROM jsonb_array_elements_text(invalid->'property_ids')) WHERE id=item;
      RAISE EXCEPTION 'Contradictory update unexpectedly succeeded: %',invalid;
    EXCEPTION WHEN check_violation THEN NULL; END;
    INSERT INTO public.shopping_list_items(name,property_id,status,created_by) VALUES('ROLLBACK TEST - Library availability rejected RPC',us,'requested',actor) RETURNING id INTO request_id;
    BEGIN
      PERFORM public.add_request_to_library(request_id,'ROLLBACK TEST - Library availability rejected RPC','other',NULL,NULL,NULL,NULL,true,false,'{}',NULL,NULL,invalid);
      RAISE EXCEPTION 'Contradictory RPC unexpectedly succeeded: %',invalid;
    EXCEPTION WHEN check_violation THEN NULL; END;
    IF EXISTS(SELECT 1 FROM public.shopping_list_items WHERE id=request_id AND library_item_id IS NOT NULL) THEN RAISE EXCEPTION 'Rejected RPC left a request linked'; END IF;
  END LOOP;
  FOREACH houses SLICE 1 IN ARRAY ARRAY[ARRAY[us],ARRAY[uk]] LOOP
    UPDATE public.order_library_items SET not_available_in_uk=true,send_on_plane=true,property_ids=houses WHERE id=item;
    UPDATE public.order_library_items SET notes='Paired flags with specific houses update works' WHERE id=item;
    INSERT INTO public.shopping_list_items(name,property_id,status,created_by) VALUES('ROLLBACK TEST - Library availability paired specific intake',us,'requested',actor) RETURNING id INTO request_id;
    result := public.add_request_to_library(request_id,'ROLLBACK TEST - Library availability paired specific item','other',NULL,NULL,NULL,NULL,false,false,'{}',NULL,NULL,jsonb_build_object('not_available_in_uk',true,'send_on_plane',true,'property_ids',to_jsonb(houses)));
    SELECT * INTO saved FROM public.order_library_items WHERE id=(result->>'item_id')::uuid;
    IF saved.property_ids IS DISTINCT FROM houses OR NOT saved.not_available_in_uk OR NOT saved.send_on_plane THEN RAISE EXCEPTION 'Pair intake changed selected houses'; END IF;
  END LOOP;
  UPDATE public.order_library_items SET not_available_in_uk=true,send_on_plane=true,property_ids=ARRAY[us,uk] WHERE id=item;
  UPDATE public.order_library_items SET property_ids='{}',notes='Plane global update still works' WHERE id=item;
  UPDATE public.order_library_items SET not_available_in_uk=false,send_on_plane=false,uk_website_url='https://uk.test/item',uk_asin='B0ABCDEF12',property_ids=ARRAY[uk] WHERE id=item;
  IF NOT EXISTS(SELECT 1 FROM public.order_library_items WHERE id=item AND NOT not_available_in_uk AND NOT send_on_plane AND uk_asin='B0ABCDEF12') THEN RAISE EXCEPTION 'Both false with UK values rejected'; END IF;

  INSERT INTO public.shopping_list_items(name,property_id,status,created_by) VALUES('ROLLBACK TEST - Library availability global linking',us,'requested',actor) RETURNING id INTO request_id;
  INSERT INTO public.shopping_list_items(name,property_id,status,created_by) VALUES('ROLLBACK TEST - Library availability global linking',uk,'requested',actor) RETURNING id INTO request2;
  result := public.add_request_to_library(request_id,'ROLLBACK TEST - Library availability full intake','other',NULL,'2',NULL,NULL,true,false,ARRAY['original alias'],NULL,'Test notes',jsonb_build_object('not_available_in_uk',true,'send_on_plane',true,'property_ids','[]'::jsonb,'purchase','Subscription','image_url','https://test.invalid/image.jpg'));
  SELECT * INTO saved FROM public.order_library_items WHERE id=(result->>'item_id')::uuid;
  IF NOT saved.not_available_in_uk OR NOT saved.send_on_plane OR cardinality(saved.property_ids)<>0 OR saved.purchase<>'Subscription' OR saved.image_url<>'https://test.invalid/image.jpg' OR (result->>'linked_requests')::int<>2 THEN RAISE EXCEPTION 'Full intake fields or global linking changed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.shopping_list_items WHERE id=request2 AND library_item_id=saved.id) THEN RAISE EXCEPTION 'Global sibling request not linked'; END IF;
  INSERT INTO public.shopping_list_items(name,property_id,status,created_by) VALUES('ROLLBACK TEST - Library availability reuse',us,'requested',actor) RETURNING id INTO request_id;
  result := public.add_request_to_library(request_id,'Ignored','other',NULL,NULL,NULL,NULL,true,false,'{}',saved.id,NULL);
  IF (result->>'item_id')::uuid<>saved.id OR (result->>'created')::boolean THEN RAISE EXCEPTION 'Use existing path changed'; END IF;
  SELECT * INTO saved FROM public.order_library_items WHERE id=saved.id;
  IF NOT saved.not_available_in_uk OR NOT saved.send_on_plane THEN RAISE EXCEPTION 'Reuse overwrote availability'; END IF;
  INSERT INTO public.shopping_list_items(name,property_id,status,created_by) VALUES('ROLLBACK TEST - Library availability legacy',us,'requested',actor) RETURNING id INTO request_id;
  result := public.add_request_to_library(request_id,'ROLLBACK TEST - Library availability legacy item','other',NULL,NULL,NULL,NULL,true,false,'{}',NULL,NULL);
  SELECT * INTO saved FROM public.order_library_items WHERE id=(result->>'item_id')::uuid;
  IF saved.not_available_in_uk OR saved.send_on_plane THEN RAISE EXCEPTION 'Original signature defaults changed'; END IF;
  RAISE NOTICE 'PASS: 18 rejected insert/update/RPC combinations; paired flags with global/USA/UK/mixed houses; full intake linking; existing-item reuse; original signature';
END;
$test$;
ROLLBACK;
