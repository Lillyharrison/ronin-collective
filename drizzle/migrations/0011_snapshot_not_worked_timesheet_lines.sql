CREATE OR REPLACE FUNCTION public.issue_timesheet(_staff_id uuid, _period_start date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  st staff_time_settings%ROWTYPE; per_end date; pend integer; r record; hrs numeric; amt numeric;
  lines jsonb := '[]'::jsonb; hrs_total numeric := 0; hrs_amt numeric := 0; adj_total numeric := 0;
  days integer := 0; last_paid_date date := NULL;
  ver integer; prev_id uuid; ts_id uuid;
BEGIN
  IF NOT is_admin_user(auth.uid()) THEN RAISE EXCEPTION 'Only an admin can issue a timesheet'; END IF;
  IF date_trunc('month', _period_start)::date <> _period_start THEN RAISE EXCEPTION 'A timesheet covers a whole calendar month, starting on the 1st'; END IF;
  per_end := (_period_start + interval '1 month' - interval '1 day')::date;
  IF per_end >= current_date THEN RAISE EXCEPTION 'This month has not finished yet'; END IF;

  SELECT * INTO st FROM staff_time_settings WHERE staff_id = _staff_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Set up pay for this person first'; END IF;
  IF st.pay_basis = 'payroll' THEN RAISE EXCEPTION 'This person is paid through TriNet payroll, so there is no timesheet to issue'; END IF;
  IF st.pay_basis = 'salaried' THEN RAISE EXCEPTION 'This person is salaried, so there is no timesheet to issue'; END IF;
  IF st.pay_basis = 'daily' AND st.daily_rate IS NULL THEN RAISE EXCEPTION 'Set a day rate for this person first'; END IF;
  IF st.pay_basis = 'hourly' AND st.hourly_rate IS NULL THEN RAISE EXCEPTION 'Set an hourly rate for this person first'; END IF;

  SELECT count(*) INTO pend FROM time_entries
  WHERE staff_id = _staff_id AND visit_date BETWEEN _period_start AND per_end AND timesheet_id IS NULL
    AND (status = 'pending' OR clock_out IS NULL);
  IF pend > 0 THEN RAISE EXCEPTION '% visit(s) still need review', pend; END IF;

  IF EXISTS (SELECT 1 FROM timesheets WHERE staff_id = _staff_id AND period_start = _period_start AND status IN ('issued','paid')) THEN
    RAISE EXCEPTION 'This month has already been issued. Re-open it to make a corrected version.';
  END IF;

  FOR r IN SELECT e.*, pr.name AS pname, safe_tz(pr.timezone) AS tz
           FROM time_entries e JOIN properties pr ON pr.id = e.property_id
           WHERE e.staff_id = _staff_id AND e.visit_date BETWEEN _period_start AND per_end
             AND e.timesheet_id IS NULL AND e.status = 'approved'
           ORDER BY e.visit_date, e.clock_in LOOP
    hrs := COALESCE(r.rounded_hours, round_work_hours(extract(epoch FROM (COALESCE(r.adj_out, r.clock_out) - COALESCE(r.adj_in, r.clock_in))) / 60.0, st.rounding_minutes));
    IF st.pay_basis = 'daily' THEN
      IF last_paid_date IS DISTINCT FROM r.visit_date THEN
        amt := st.daily_rate; days := days + 1; last_paid_date := r.visit_date;
      ELSE
        amt := 0;
      END IF;
    ELSE
      amt := round(hrs * st.hourly_rate, 2);
    END IF;
    lines := lines || jsonb_build_object(
      'kind', 'visit', 'entry_id', r.id, 'date', r.visit_date,
      'time_text', lower(to_char(COALESCE(r.adj_in, r.clock_in) AT TIME ZONE r.tz, 'FMHH12:MIAM')) || ' - ' ||
                   lower(to_char(COALESCE(r.adj_out, r.clock_out) AT TIME ZONE r.tz, 'FMHH12:MIAM')),
      'hours', hrs, 'basis', st.pay_basis,
      'rate', CASE WHEN st.pay_basis = 'daily' THEN st.daily_rate ELSE st.hourly_rate END,
      'amount', amt, 'property', r.pname,
      'notes', concat_ws(' - ', visit_reason_label(r.reason), NULLIF(r.note, ''),
                         CASE WHEN st.pay_basis = 'daily' AND amt = 0 THEN 'Same day, already paid' END));
    hrs_total := hrs_total + hrs;
    hrs_amt := hrs_amt + amt;
  END LOOP;

  FOR r IN SELECT * FROM timesheet_adjustments
           WHERE staff_id = _staff_id AND period_start = _period_start AND timesheet_id IS NULL
           ORDER BY occurred_on NULLS LAST, created_at LOOP
    lines := lines || jsonb_build_object('kind', r.kind, 'date', r.occurred_on, 'description', r.description, 'amount', r.amount);
    adj_total := adj_total + r.amount;
  END LOOP;

  IF jsonb_array_length(lines) = 0 THEN RAISE EXCEPTION 'There is nothing to put on this timesheet'; END IF;

  FOR r IN SELECT e.*, pr.name AS pname
           FROM time_entries e JOIN properties pr ON pr.id = e.property_id
           WHERE e.staff_id = _staff_id AND e.visit_date BETWEEN _period_start AND per_end
             AND e.timesheet_id IS NULL AND e.status = 'not_worked'
           ORDER BY e.visit_date, e.clock_in LOOP
    lines := lines || jsonb_build_object(
      'kind', 'not_worked', 'entry_id', r.id, 'date', r.visit_date,
      'property', r.pname, 'hours', 0, 'amount', 0,
      'notes', concat_ws(' - ', NULLIF(r.adj_reason, ''),
                         CASE WHEN r.note IS DISTINCT FROM r.adj_reason THEN NULLIF(r.note, '') END));
  END LOOP;

  SELECT id INTO prev_id FROM timesheets WHERE staff_id = _staff_id AND period_start = _period_start ORDER BY version DESC LIMIT 1;
  SELECT COALESCE(max(version), 0) + 1 INTO ver FROM timesheets WHERE staff_id = _staff_id AND period_start = _period_start;

  INSERT INTO timesheets (staff_id, period_start, period_end, version, payee_name, hourly_rate, pay_basis, day_rate, days_paid, currency, rounding_minutes,
                          total_hours, hours_amount, adjustments_amount, total_amount, lines, issued_by, supersedes_id)
  VALUES (_staff_id, _period_start, per_end, ver, st.payee_name,
          CASE WHEN st.pay_basis = 'hourly' THEN st.hourly_rate ELSE NULL END, st.pay_basis,
          CASE WHEN st.pay_basis = 'daily' THEN st.daily_rate ELSE NULL END,
          CASE WHEN st.pay_basis = 'daily' THEN days ELSE NULL END, st.currency, st.rounding_minutes,
          hrs_total, hrs_amt, adj_total, hrs_amt + adj_total, lines, auth.uid(), prev_id)
  RETURNING id INTO ts_id;

  UPDATE time_entries SET timesheet_id = ts_id
  WHERE staff_id = _staff_id AND visit_date BETWEEN _period_start AND per_end AND timesheet_id IS NULL AND status IN ('approved', 'not_worked');
  UPDATE timesheet_adjustments SET timesheet_id = ts_id
  WHERE staff_id = _staff_id AND period_start = _period_start AND timesheet_id IS NULL;

  INSERT INTO time_entry_events (timesheet_id, staff_id, actor_id, action, detail)
  VALUES (ts_id, _staff_id, auth.uid(), 'issued', jsonb_build_object('version', ver, 'basis', st.pay_basis, 'days', days, 'total_hours', hrs_total, 'total_amount', hrs_amt + adj_total));
  RETURN ts_id;
END;
$function$;
