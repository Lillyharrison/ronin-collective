# Timesheet rules

- Snapshot not_worked lines are informational zero-pay rows excluded from visit/day counts; missing-day recording uses add then mark with one retry and retains the created ID, preventing double pay and duplicate retries.
- Early issuing uses an explicit three-argument issue_timesheet overload with a two-argument false wrapper, preserving published callers; screen/Excel early notes derive from the UTC issued date versus period_end without extra storage.
- Excel presentation is shared by generated and locally restyled stored workbooks, using fixed document tokens from global CSS; never rewrite a historical stored file just to update styling.
- Payment-request PDFs consume issued snapshot amounts and shared document tokens; identity is supplied separately from current protected contract records, never added to historical snapshots or Excel files.
- Overview payment shortcuts act on the returned issued timesheet ID through mark_timesheet_paid and refresh shared queries after confirmation; keep the shortcut separate from the person-opening button to avoid nested controls.
