# Timesheet rules

- Snapshot not_worked lines are informational zero-pay rows excluded from visit/day counts; missing-day recording uses add then mark with one retry and retains the created ID, preventing double pay and duplicate retries.
- Early issuing uses an explicit three-argument issue_timesheet overload with a two-argument false wrapper, preserving published callers; screen/Excel early notes derive from the UTC issued date versus period_end without extra storage.
