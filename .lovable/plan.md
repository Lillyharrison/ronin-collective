# Show public holidays to every staff member

## Problem (confirmed)
Staff can only read their own leave entries. So when a holiday is entered on someone else's schedule (Carmen's Thanksgiving, for example), other staff never get that entry. Their calendar shows a normal working day, while an admin looking at the same person sees a day off.

## Change
1. Add one small read-only database lookup that gives back only public-holiday dates and their names (approved entries in a date range). It returns no person, reason or other leave details, and you must be signed in to use it.
2. The staff schedule loads these dates next to its normal leave data and uses them to add the automatic holiday day off. This replaces working the holidays out from whatever leave rows the viewer happens to see.
3. Admin views, exports and the shared schedule work the same way, so everyone sees the same holidays.
4. Add a test showing a staff member with only their own leave still gets the holiday.

## Technical details
- New function: `public_holiday_dates(_from date, _to date) returns table(day date, name text)`. It is `security definer` and `stable`, reads `staff_leave_requests` where `leave_type='public_holiday'` and `status='approved'`, and grants execute to `authenticated` only.
- `withPublicHolidays` will take a holiday-date map as input. It will no longer build that map from `leaves`.
- No changes to tables, policies or existing leave rows.
