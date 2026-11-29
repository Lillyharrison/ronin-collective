-- Run as an authorized database operator, not through the restricted psql read connection.
-- Everything, including profile-trigger rows and audit records, is rolled back.
BEGIN;
DO $test$
DECLARE
  staff uuid; actor uuid; house uuid; tz text; absent uuid; normal uuid; sheet uuid;
  pay text; expected numeric; saved public.timesheets%ROWTYPE; absent_line jsonb;
BEGIN
  SELECT user_id INTO actor FROM public.user_roles WHERE role='master_admin' ORDER BY user_id LIMIT 1;
  IF actor IS NULL THEN RAISE EXCEPTION 'No administrator available for test'; END IF;
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  SELECT id, public.safe_tz(timezone) INTO house,tz FROM public.properties ORDER BY id LIMIT 1;
  FOREACH pay IN ARRAY ARRAY['hourly','daily','payroll'] LOOP
    staff := CASE pay WHEN 'hourly' THEN '00000000-0000-4000-a000-202611290001'::uuid WHEN 'daily' THEN '00000000-0000-4000-a000-202611290002'::uuid ELSE '00000000-0000-4000-a000-202611290003'::uuid END;
    INSERT INTO public.profiles(id,full_name,is_draft,is_schedulable)
    VALUES(staff,'ROLLBACK TEST - Not worked timesheet - ' || pay,true,true);
    INSERT INTO public.staff_time_settings(staff_id,payee_name,pay_basis,hourly_rate,daily_rate)
    VALUES(staff,'ROLLBACK TEST',pay,25,200);
    INSERT INTO public.staff_shifts(staff_id,property_id,shift_date,start_time,end_time)
    VALUES(staff,house,'2026-10-06','08:00','16:00');
    IF EXISTS(SELECT 1 FROM public.time_entries WHERE staff_id=staff) THEN RAISE EXCEPTION 'Expected rostered day with no entry'; END IF;
    absent := public.add_manual_time_entry(staff,house,'2026-10-06 08:00'::timestamp AT TIME ZONE tz,'2026-10-06 16:00'::timestamp AT TIME ZONE tz,'weekly_visit','Son was ill','Son was ill');
    PERFORM public.mark_time_entry_not_worked(absent,'Son was ill');
    IF NOT EXISTS(SELECT 1 FROM public.time_entries WHERE id=absent AND status='not_worked' AND rounded_hours=0 AND adj_reason='Son was ill' AND shift_id IS NOT NULL) THEN RAISE EXCEPTION 'Roster add/mark failed'; END IF;
    normal := public.add_manual_time_entry(staff,house,'2026-10-07 08:00'::timestamp AT TIME ZONE tz,'2026-10-07 12:00'::timestamp AT TIME ZONE tz,'weekly_visit','Normal approved visit','Test normal visit');
    IF public.approve_time_entries(ARRAY[normal]) <> 1 THEN RAISE EXCEPTION 'Normal approval failed'; END IF;
    IF pay='payroll' THEN
      BEGIN
        PERFORM public.issue_timesheet(staff,'2026-10-01');
        RAISE EXCEPTION 'Payroll issue unexpectedly succeeded';
      EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'This person is paid through TriNet payroll%' THEN RAISE; END IF;
      END;
      IF EXISTS(SELECT 1 FROM public.timesheets WHERE staff_id=staff) THEN RAISE EXCEPTION 'Payroll must not issue'; END IF;
      CONTINUE;
    END IF;
    sheet := public.issue_timesheet(staff,'2026-10-01');
    SELECT * INTO saved FROM public.timesheets WHERE id=sheet;
    expected := CASE pay WHEN 'daily' THEN 200 ELSE 100 END;
    IF saved.total_hours <> 4 OR saved.hours_amount <> expected OR saved.total_amount <> expected OR saved.adjustments_amount <> 0 THEN RAISE EXCEPTION 'Not worked changed totals for %',pay; END IF;
    IF pay='daily' AND saved.days_paid <> 1 THEN RAISE EXCEPTION 'Not worked counted as paid day'; END IF;
    IF pay='hourly' AND saved.days_paid IS NOT NULL THEN RAISE EXCEPTION 'Hourly days changed'; END IF;
    IF (SELECT count(*) FROM jsonb_array_elements(saved.lines) l WHERE l->>'kind'='visit') <> 1 OR jsonb_array_length(saved.lines) <> 2 THEN RAISE EXCEPTION 'Incorrect visit count'; END IF;
    SELECT l INTO absent_line FROM jsonb_array_elements(saved.lines) l WHERE l->>'kind'='not_worked';
    IF absent_line IS NULL OR absent_line->>'entry_id' <> absent::text OR absent_line->>'date' <> '2026-10-06' OR absent_line->>'property' <> (SELECT name FROM public.properties WHERE id=house) OR absent_line->>'notes' <> 'Son was ill' OR (absent_line->>'hours')::numeric <> 0 OR (absent_line->>'amount')::numeric <> 0 THEN RAISE EXCEPTION 'Missing or incorrect not worked snapshot'; END IF;
    IF (SELECT count(*) FROM public.time_entries WHERE staff_id=staff AND timesheet_id=sheet) <> 2 THEN RAISE EXCEPTION 'Both entries must be locked to snapshot'; END IF;
    BEGIN
      PERFORM public.mark_time_entry_not_worked(normal,'Try changing locked entry');
      RAISE EXCEPTION 'Issued entry changed';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'This visit is on an issued timesheet%' THEN RAISE; END IF;
    END;
    BEGIN
      UPDATE public.timesheets SET lines='[]'::jsonb WHERE id=sheet;
      RAISE EXCEPTION 'Snapshot changed';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'An issued timesheet cannot be edited%' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.issue_timesheet(staff,'2026-10-01');
      RAISE EXCEPTION 'Duplicate issue succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'This month has already been issued%' THEN RAISE; END IF;
    END;
  END LOOP;
END $test$;
ROLLBACK;
