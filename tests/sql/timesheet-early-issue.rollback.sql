-- Run as an authorized database operator. All test data and audits are rolled back.
BEGIN;
DO $test$
DECLARE
  staff uuid := '00000000-0000-4000-a000-202611290101';
  actor uuid; house uuid; tz text; normal uuid; pending uuid; absent uuid; future_entry uuid;
  sheet uuid; corrected uuid; saved public.timesheets%ROWTYPE;
  period date := date_trunc('month', current_date)::date;
  end_date date := (date_trunc('month', current_date) + interval '1 month - 1 day')::date;
  pay text; expected numeric; baseline jsonb;
BEGIN
  SELECT user_id INTO actor FROM public.user_roles WHERE role='master_admin' ORDER BY user_id LIMIT 1;
  IF actor IS NULL THEN RAISE EXCEPTION 'No administrator available for test'; END IF;
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  SELECT id, public.safe_tz(timezone) INTO house,tz FROM public.properties ORDER BY id LIMIT 1;
  FOREACH pay IN ARRAY ARRAY['hourly','daily'] LOOP
    staff := CASE pay WHEN 'hourly' THEN '00000000-0000-4000-a000-202611290101'::uuid ELSE '00000000-0000-4000-a000-202611290102'::uuid END;
    INSERT INTO public.profiles(id,full_name,is_draft,is_schedulable)
    VALUES(staff,'ROLLBACK TEST - Explicit early issue - ' || pay,true,true);
    INSERT INTO public.staff_time_settings(staff_id,payee_name,pay_basis,hourly_rate,daily_rate)
    VALUES(staff,'ROLLBACK TEST',pay,25,200);
    BEGIN
      PERFORM public.issue_timesheet(staff,period);
      RAISE EXCEPTION 'Two-argument current-month issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'This month has not finished yet' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.issue_timesheet(staff,period,false);
      RAISE EXCEPTION 'Explicit false current-month issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'This month has not finished yet' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.issue_timesheet(staff,(period + interval '1 month')::date,true);
      RAISE EXCEPTION 'Future early issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Early issue is only allowed for the current month' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.issue_timesheet(staff,(period - interval '1 month')::date,true);
      RAISE EXCEPTION 'Past early issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Early issue is only allowed for the current month' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.issue_timesheet(staff,period,true);
      RAISE EXCEPTION 'Empty early issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'There is nothing to put on this timesheet' THEN RAISE; END IF;
    END;
    normal := public.add_manual_time_entry(staff,house,(current_date + time '08:00') AT TIME ZONE tz,(current_date + time '12:00') AT TIME ZONE tz,'weekly_visit','Normal approved visit','Rollback test');
    pending := public.add_manual_time_entry(staff,house,(current_date + time '13:00') AT TIME ZONE tz,(current_date + time '14:00') AT TIME ZONE tz,'weekly_visit','Pending visit','Rollback test');
    UPDATE public.time_entries SET status='pending' WHERE id=pending;
    BEGIN
      PERFORM public.issue_timesheet(staff,period,true);
      RAISE EXCEPTION 'Pending early issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE '% visit(s) still need review' THEN RAISE; END IF;
    END;
    UPDATE public.time_entries SET status='approved',clock_out=NULL WHERE id=pending;
    BEGIN
      PERFORM public.issue_timesheet(staff,period,true);
      RAISE EXCEPTION 'Still-open early issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE '% visit(s) still need review' THEN RAISE; END IF;
    END;
    UPDATE public.time_entries SET clock_out=(current_date + time '14:00') AT TIME ZONE tz WHERE id=pending;
    PERFORM public.mark_time_entry_not_worked(pending,'Did not work the second visit');
    absent := pending;
    INSERT INTO public.timesheet_adjustments(staff_id,period_start,kind,description,amount,occurred_on,created_by)
    VALUES(staff,period,'expense','Month-to-date expense',10,current_date,actor);
    IF current_date < end_date THEN
      future_entry := public.add_manual_time_entry(staff,house,(end_date + time '08:00') AT TIME ZONE tz,(end_date + time '12:00') AT TIME ZONE tz,'weekly_visit','Future approved visit','Rollback test');
      INSERT INTO public.timesheet_adjustments(staff_id,period_start,kind,description,amount,occurred_on,created_by)
      VALUES(staff,period,'expense','Future expense',99,end_date,actor);
    END IF;
    sheet := public.issue_timesheet(staff,period,true);
    SELECT * INTO saved FROM public.timesheets WHERE id=sheet;
    expected := CASE pay WHEN 'daily' THEN 200 ELSE 100 END;
    IF saved.total_hours<>4 OR saved.hours_amount<>expected OR saved.adjustments_amount<>10 OR saved.total_amount<>expected+10 OR saved.period_end<>end_date THEN RAISE EXCEPTION 'Incorrect month-to-date totals for %',pay; END IF;
    IF pay='daily' AND saved.days_paid<>1 THEN RAISE EXCEPTION 'Incorrect early paid days'; END IF;
    IF (SELECT count(*) FROM jsonb_array_elements(saved.lines) l WHERE l->>'kind'='visit')<>1 THEN RAISE EXCEPTION 'Incorrect early visit count'; END IF;
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(saved.lines) l WHERE l->>'kind'='not_worked' AND l->>'entry_id'=absent::text AND (l->>'hours')::numeric=0 AND (l->>'amount')::numeric=0) THEN RAISE EXCEPTION 'Previous not-worked snapshot behavior lost'; END IF;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(saved.lines) l WHERE (l->>'date')::date>current_date) THEN RAISE EXCEPTION 'Future date included in early snapshot'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.time_entry_events WHERE timesheet_id=sheet AND action='issued' AND detail->'early'='true'::jsonb) THEN RAISE EXCEPTION 'Missing early audit'; END IF;
    IF current_date < end_date AND NOT EXISTS(SELECT 1 FROM public.time_entries WHERE id=future_entry AND timesheet_id IS NULL) THEN RAISE EXCEPTION 'Future visit locked without snapshot'; END IF;
    BEGIN
      PERFORM public.issue_timesheet(staff,period,true);
      RAISE EXCEPTION 'Second early issue unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'This month has already been issued%' THEN RAISE; END IF;
    END;
    BEGIN
      UPDATE public.timesheets SET lines='[]'::jsonb WHERE id=sheet;
      RAISE EXCEPTION 'Early snapshot was mutable';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'An issued timesheet cannot be edited%' THEN RAISE; END IF;
    END;
    BEGIN
      PERFORM public.mark_time_entry_not_worked(normal,'Change locked visit');
      RAISE EXCEPTION 'Early visit was not locked';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM NOT LIKE 'This visit is on an issued timesheet%' THEN RAISE; END IF;
    END;
    baseline := saved.lines;
    PERFORM public.reopen_timesheet(sheet,'Correction after early issue');
    corrected := public.issue_timesheet(staff,period,true);
    SELECT * INTO saved FROM public.timesheets WHERE id=corrected;
    IF saved.version<>2 OR saved.supersedes_id<>sheet OR saved.lines<>baseline OR saved.total_amount<>expected+10 THEN RAISE EXCEPTION 'Early reopen/re-issue changed snapshot or totals'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.timesheets WHERE id=sheet AND status='superseded' AND lines=baseline) THEN RAISE EXCEPTION 'Old early snapshot not retained'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.time_entry_events WHERE timesheet_id=corrected AND action='issued' AND detail->'early'='true'::jsonb) THEN RAISE EXCEPTION 'Missing corrected early audit'; END IF;
    -- Published two-argument call still issues completed months with unchanged audit detail.
    normal := public.add_manual_time_entry(staff,house,((period - interval '1 month')::date + time '08:00') AT TIME ZONE tz,((period - interval '1 month')::date + time '12:00') AT TIME ZONE tz,'weekly_visit','Normal completed-month visit','Rollback test');
    sheet := public.issue_timesheet(staff,(period - interval '1 month')::date);
    IF EXISTS(SELECT 1 FROM public.time_entry_events WHERE timesheet_id=sheet AND action='issued' AND detail ? 'early') THEN RAISE EXCEPTION 'Normal issue audit changed'; END IF;
  END LOOP;
END $test$;
ROLLBACK;