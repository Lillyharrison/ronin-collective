ALTER TABLE public.order_library_items
  ADD COLUMN not_available_in_uk boolean NOT NULL DEFAULT false,
  ADD COLUMN send_on_plane boolean NOT NULL DEFAULT false;

-- Backfill the legacy exact-all-USA chip, preserving the house selection.
WITH usa AS (SELECT COALESCE(array_agg(id), '{}'::uuid[]) AS ids FROM public.properties WHERE country = 'USA')
UPDATE public.order_library_items i SET not_available_in_uk = true
FROM usa WHERE cardinality(i.property_ids) > 0
  AND i.property_ids @> usa.ids AND i.property_ids <@ usa.ids
  AND NOT EXISTS (SELECT 1 FROM public.properties p WHERE p.id = ANY(i.property_ids) AND p.country = 'United Kingdom');

UPDATE public.order_library_items
SET not_available_in_uk = true, send_on_plane = true, property_ids = '{}'::uuid[]
WHERE id = '1a596ee5-1434-4edd-ab20-12a327dbefe2' AND name = 'Art of tea Egyptian Chamomile';

ALTER TABLE public.order_library_items
  ADD CONSTRAINT library_plane_requires_unavailable CHECK (NOT send_on_plane OR not_available_in_uk),
  ADD CONSTRAINT library_unavailable_has_no_uk_link CHECK (NOT not_available_in_uk OR (uk_website_url IS NULL AND uk_asin IS NULL));

CREATE OR REPLACE FUNCTION public.validate_library_uk_availability()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.not_available_in_uk AND NOT NEW.send_on_plane THEN
    IF COALESCE(cardinality(NEW.property_ids),0) = 0 OR EXISTS (
      SELECT 1 FROM public.properties p WHERE p.id = ANY(NEW.property_ids) AND p.country = 'United Kingdom'
    ) THEN
      RAISE EXCEPTION 'Items not available in UK without family plane must have houses selected and cannot include UK houses' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.validate_library_uk_availability() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_library_uk_availability
BEFORE INSERT OR UPDATE ON public.order_library_items
FOR EACH ROW EXECUTE FUNCTION public.validate_library_uk_availability();

-- Only extend the full-fields insert. Both signatures and all linking logic remain unchanged.
CREATE OR REPLACE FUNCTION public.add_request_to_library(_request_id uuid, _name text, _category text, _size text, _default_quantity text, _asin text, _website_url text, _all_houses boolean, _substitutions_allowed boolean, _aliases text[], _use_existing_item uuid, _notes text, _fields jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  me uuid := auth.uid(); line record; item_id uuid; item_houses uuid[]; clean_asin text; alias_list text[]; linked int; created boolean := false; original text; clean_uk_asin text;
BEGIN
  IF me IS NULL OR NOT can_edit_orders(me) THEN RAISE EXCEPTION 'Only people with Change on Orders can add to the library'; END IF;
  SELECT * INTO line FROM shopping_list_items WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF line.status = 'draft' THEN RAISE EXCEPTION 'That request has not been sent yet'; END IF;
  IF line.property_id IS NULL OR NOT user_can_access_property(me, line.property_id) THEN RAISE EXCEPTION 'You are not assigned to that house'; END IF;
  IF line.library_item_id IS NOT NULL THEN RAISE EXCEPTION 'This request is already linked to a library item'; END IF;
  original := lower(btrim(line.name));
  alias_list := ARRAY(SELECT DISTINCT lower(btrim(a)) FROM unnest(COALESCE(_aliases, '{}') || ARRAY[line.name]) a WHERE length(btrim(a)) >= 2);

  IF _use_existing_item IS NOT NULL THEN
    SELECT id, property_ids INTO item_id, item_houses FROM order_library_items WHERE id = _use_existing_item;
    IF item_id IS NULL THEN RAISE EXCEPTION 'Library item not found'; END IF;
    UPDATE order_library_items SET search_aliases = ARRAY(SELECT DISTINCT x FROM unnest(search_aliases || alias_list) x WHERE x <> lower(btrim(order_library_items.name))), updated_at = now() WHERE id = item_id;
  ELSE
    IF length(btrim(COALESCE(_name, ''))) < 2 THEN RAISE EXCEPTION 'Please give the item a name'; END IF;
    clean_asin := NULLIF(upper(btrim(COALESCE(_asin, ''))), '');
    IF clean_asin IS NOT NULL AND clean_asin !~ '^[A-Z0-9]{10}$' THEN RAISE EXCEPTION 'An Amazon code is 10 letters and numbers'; END IF;
    clean_uk_asin := NULLIF(upper(btrim(COALESCE(_fields->>'uk_asin', ''))), '');
    IF clean_uk_asin IS NOT NULL AND clean_uk_asin !~ '^[A-Z0-9]{10}$' THEN RAISE EXCEPTION 'An Amazon code is 10 letters and numbers'; END IF;
    IF COALESCE(_fields->>'status', 'preferred') NOT IN ('preferred','no_longer_preferred') THEN RAISE EXCEPTION 'Unknown library status'; END IF;
    item_houses := CASE WHEN _fields ? 'property_ids' THEN ARRAY(SELECT DISTINCT value::uuid FROM jsonb_array_elements_text(_fields->'property_ids')) ELSE CASE WHEN _all_houses THEN '{}'::uuid[] ELSE ARRAY[line.property_id] END END;
    IF EXISTS (SELECT 1 FROM unnest(item_houses) h WHERE NOT COALESCE(user_can_access_property(me,h),false)) THEN RAISE EXCEPTION 'You are not assigned to that house'; END IF;
    INSERT INTO order_library_items (name, category, image_url, website_url, notes, default_quantity, status, substitutions_allowed, search_aliases, size, property_ids, asin, created_by, uk_website_url, uk_asin, purchase, not_available_in_uk, send_on_plane)
    VALUES (btrim(_name), COALESCE(NULLIF(btrim(_category), ''), 'other'), CASE WHEN _fields ? 'image_url' THEN NULLIF(btrim(_fields->>'image_url'),'') ELSE line.photo_url END, NULLIF(btrim(COALESCE(_website_url, '')), ''), NULLIF(btrim(COALESCE(_notes, '')), ''),
            COALESCE(NULLIF(btrim(COALESCE(_default_quantity, '')), ''), line.quantity), COALESCE(_fields->>'status','preferred'), COALESCE(_substitutions_allowed, false),
            ARRAY(SELECT x FROM unnest(alias_list) x WHERE x <> lower(btrim(_name))), NULLIF(btrim(COALESCE(_size, '')), ''), item_houses, clean_asin, me,
            NULLIF(btrim(_fields->>'uk_website_url'),''), clean_uk_asin, NULLIF(btrim(_fields->>'purchase'),''), COALESCE((_fields->>'not_available_in_uk')::boolean,false), COALESCE((_fields->>'send_on_plane')::boolean,false))
    RETURNING id INTO item_id;
    created := true;
  END IF;

  -- Identical linking logic to the original function; scope uses the saved item houses.
  PERFORM set_config('app.shopping_bypass', 'on', true);
  UPDATE shopping_list_items s SET library_item_id = item_id
  WHERE s.library_item_id IS NULL AND s.status <> 'draft' AND s.status <> 'cancelled'
    AND (s.id = _request_id OR (lower(btrim(s.name)) = original AND (array_length(item_houses, 1) IS NULL OR s.property_id = ANY(item_houses))));
  GET DIAGNOSTICS linked = ROW_COUNT;
  PERFORM set_config('app.shopping_bypass', 'off', true);
  RETURN jsonb_build_object('item_id', item_id, 'created', created, 'linked_requests', linked);
END;
$function$;
REVOKE ALL ON FUNCTION public.add_request_to_library(uuid,text,text,text,text,text,text,boolean,boolean,text[],uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.add_request_to_library(uuid,text,text,text,text,text,text,boolean,boolean,text[],uuid,text,jsonb) TO authenticated,service_role;