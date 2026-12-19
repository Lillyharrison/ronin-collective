# Job C: navigation tidy
- [x] Audited and removed 16 page-level back controls and repeated headings; dialog Close and calendar/pagination arrows retained.
- [x] Centralized persisted section/inner-screen history and Header titles; duplicate destinations ignored, route deep links coalesced, tabs/filters excluded, empty history returns home.
- [x] 235 affected tests passed; controlled EN/ES Orders flows at 360/390/768/1280/1440px show one Header arrow, retained confirmation/Undo and no overflow. Real signed-in checks blocked by absent requester account and refused test-user creation; no database changes.

# Orders receipt safety
- [x] Job A2: country-first intake, manual-only house choices, required plane resolution, scope-aware hydration/saves and property-based popup wording; backfilled 17 legacy flags without changing house selections, Chamomile remains the only plane item; reciprocal checks replace the house trigger and preserve RLS/RPC linking. 151 Orders tests and EN/ES controlled 360/390/768/1280/1440px checks passed; rollback checks passed with zero fixtures. Real signed-in save/reload blocked by missing self account and test-user creation refusal. Migration 0019 used because 0018 is already the receipt safety migration.
- [x] Job B: PA UK-house plane badges, plane-only US stock grouping and bilingual library detail wording; 144 Orders tests and controlled EN/ES 360/390/768/1280/1440px checks passed with no overflow. Form/database unchanged. Real signed-in PA/Library verification blocked by account absence and test-user creation refusal.
- [x] Separate waiting/ordered screens, confirmation and undo; 131 Orders tests and EN/ES controlled 360/390/1046px flows passed. Receipt/undo rollback checks passed, zero fixtures remain. Real signed-in verification blocked by test-user creation refusal.

# Their view
- [x] Job A/A2: keep both library flags with reciprocal pair checks, clear legacy USA-only flags while preserving their selected houses, retain Chamomile as the sole global plane item and preserve full-fields intake linking.
- [x] Job A/A2: country sections follow house scope only, toggles never alter house choices, incomplete plane choices block Save and out-of-scope values clear; hydration, duplicate/request saves and rollback SQL verified. Controlled EN/ES phone/tablet/desktop checks pass with pinned Save and no horizontal overflow; real signed-in save/reload remains blocked by test-user creation refusal.
- [x] Remove preview UI and add master-admin Their view tabs and confirmed selective alert clearing; 38 focused tests passed. Database unchanged; no browser checks or live alert deletion. Clear-action confirmation counts cover the bounded preview and warn that older alerts may also be cleared.

# Access levels and creation controls
- [x] Add Off/View/Add/Manage levels and dependent child rows; gate creation and Construction visibility. 129 focused tests passed, final 27 level/editor tests passed; one signed-in Spanish 390px/1.4 Access look had no horizontal overflow. Ronin save handling deployed and unauthorized request refused (401); real permission saves were not exercised. Database unchanged.

# Profile switches and roster
- [x] Wire schedulable/draft-week switches, salaried pay and roster eligibility without database changes; 85 focused tests and signed-in 390px Access/Staff Schedule look. Real profile/permission/pay saves were not exercised.

# Notification receipts

# Access checks and completion audience
- [x] Add master-admin Access check, person reports, hourly findings, editor links and notification routing without database changes.
- [x] Restrict completed-task notices to creator and admins, excluding completer; preserve server house filtering and push.
- [x] Full suite 484 passed before final refinements; final focused 37 passed. Signed-in page and controlled populated phone/desktop layouts checked; notify-section deployed and unsigned HTTP returned 401. No real findings dismissed, tasks completed or alerts sent.
- [x] Update Access check for stored timestamps, sequential single-person refresh/progress and isolated retries; 16 tests passed. Real signed-in overview returned nine stored checks with timestamps and HTTP 200 at 390px and desktop, without Retry errors or horizontal overflow. Database structures remain untouched; live checking/dismissal and completion push delivery were intentionally not exercised on production records.

# Accessible text sizing replacement
- [x] Commit 1: gentle shared baseline lift, 13px text floor, larger control targets and contrast; no database changes.
- [x] Commit 2: root/device scaling, persisted Aa/Profile controls and admin member setting; no database changes.
- [x] Test guards/settings (469 tests passed) and signed-in main phone screens at 1.2/1.4, plus read-only staff requester views/library sheet. Aa save survived reload; original setting restored. Live iPhone Dynamic Type remains unverified; PA queue and requester lists were empty in checked data.

# Admin login-email change
- [x] Add protected same-account email change, masked lookup and bilingual member-editor dialog; no database changes.
- [x] Test access, validation, masking and consent (29 focused tests); deploy admin-change-email and shared-recovery ronin-ai; verify unauthenticated 401 and signed-in Joselita masked lookup/consent on phone/desktop. No real accounts changed; live update, revocation, email delivery and audit remain intentionally unverified.

- [x] Attribute human-triggered notification inserts; leave system/anonymous notices actorless and database untouched; owner calendar writer already attributes creators.
- [x] Add shared row/pop-up receipt controls and caller-authorized push-only wrapper without changing dismissal; deployed five updated functions.
- [x] Test eligibility, double taps, one push, Spanish and single pop-up controls; controlled phone/desktop readback checked; audit in notification-receipts-change-report.md.
- [ ] Verify live recipient acknowledgement, originator receipt and phone push: preview signed out and self-session minting has no matching account; no real notifications changed.

# Repair notification reporter names

- [x] Audit Maintenance create/family flow, Dashboard quick report, repair reassignment and Ronin AI; prefix only new/assigned repair bodies from saved reporter profiles.
- [x] Test English/Spanish names, missing names and original reporter attribution; 31 focused tests pass. Live repair creation not exercised (would create actual work and send notifications).

# Staff-only Ronin eligibility

- [x] Restrict time/pay settings to logged-in, non-archived staff with staff role and level; preserve history and show save errors.
- [x] Skip reminder candidates not approved by can_clock_in; 69 Timesheets/clock/reminder/date tests pass and disabled clock remains hidden without edits.

# Entry acknowledgements

- [x] Add shared acknowledgement controls, status and sender readback across repairs, tasks and notification details; database untouched.
- [x] Deploy caller-authorized acknowledgement wrapper with push-only dispatch and entry tap targets; signed-out deployed endpoint returns 401.
- [x] Test permission rules, single/double taps, sender status, chips and notification controls: 79 focused tests pass; controlled phone/desktop note and readback checked.
- [ ] Verify live acknowledgement and sender push receipt: no requesting-user session is available; no real entries acknowledged or notifications sent.

# Timesheets visual redesign

- [x] Replace people/month layouts with a centred, colour-coded single column and one next-step action; persistence/export unchanged.
- [x] Verify visit states, flag priority, next actions and issued read-only cards: 37 Timesheets tests pass; controlled English/Spanish detail views checked at 360/390/430/1280px, including correction sheet and issued/paid menus.
- [ ] Verify against a real signed-in admin's Timesheets: no preview session is available and session minting finds no account matching the requesting user. No real pay records changed.

# Plain DATE task and repair follow-up

- [x] Replace task/repair stamp handling with plain date keys in readers, writers and filters; database untouched.
- [x] Add four-zone and source-regression tests (76 passed); deploy ronin-ai and ronin-event-listener.
- [x] Read-only signed-in Pacific-time repair cards/details show Nov 23; task card/detail checked with Nov 10 (no saves); changed-file report provided.
- [ ] Verify a real Nov 23 task card/detail: no tasks with due_date=2026-11-23 are returned for the signed-in Lilly session; four-zone tests cover Nov 23.

# House-protected roster

# Task and repair date-only stamps

- [x] Share mixed date/moment helpers across task/repair displays, comparisons, forms, calendar and exports; redeploy ronin-ai and ronin-event-listener for task writes/text.
- [x] Test four viewer zones and unchanged date saves (95 tests); signed-in Pacific-time Marble etching card/detail show Nov 23; no records saved.
- [x] Audit other parsing: plain DATE fields using parseISO are already local-date safe; messaging/audit/resolved timestamps remain moments. Server overdue digest uses UTC calendar days because it has no viewer zone; its upstream database trigger is untouched as required.

# Casual staff time tracking

- [x] Switch reminder authorization to private_config and redeploy; invalid Bearer returns 401.
- [x] Add admin Timesheets review, edit, issue, Excel, payment, corrected versions and audit/history.
- [x] Add admin time/pay and property clock-location settings; private admin-only file storage; deploy authenticated time-tracking-staff login lookup.
- [x] Add person-targeted notification routing; 86 focused tests passed and signed-in admin month list checked on desktop/phone without overflow.
- [ ] Verify real visit edit, issue, file upload, payment and corrected-version round trip: requires a designated test person/month and a renewed admin preview session; no actual pay records changed.

- [x] Add bilingual dashboard clock, local-time corrections and durable per-user offline queue.
- [x] Deploy visits/month reminder function and notification destinations without database changes.
- [x] Test clock states, queue ordering/retries and reminder rules (66 tests); Spanish phone flow checked with controlled responses, disabled clock checked with real signed-in session.
- [ ] Owner will configure cron schedules using the Bearer token already stored in private_config (time_tracking_cron_token); no environment secret required.
- [ ] Verify Mercy’s real clock-in/out readback; not exercised because it would record actual working hours.

- [x] Add cached visible_staff_ids lookup and restrictive fallback.
- [x] Filter roster rows, pickers, leave views, exports and signed-in shared views without changing existing scope or anonymous sharing.
- [x] Test hidden staff, own row and failed lookup behavior (11 tests passed); changed StaffCalendarTab and SharedStaffSchedule, downstream pickers/leave inherit filtered props.
- [ ] Verify real signed-in house access; blocked because the preview has no session and the requesting user's email has no matching app account.

# Notification audience rules

- [x] Apply login filtering and multi-recipient exclusions in notify-section.
- [x] Prevent repair duplicates and centralize exact-date planned booking/assignment alerts across mutation paths.
- [x] Limit reminders to logged-in assignee or master admins, preserve status flips and deduplicate.
- [x] Test notification rules and deploy notify-section / planned-maintenance-reminder; unauthenticated notify-section rejects requests.
- [ ] Verify a real signed-in create/book/recipient readback; blocked because no preview session is available and session minting finds no account for the requesting user's email.

# Assignment picker eligibility

- [x] Add cached screen-access lookup and apply to task, family task, planned-maintenance and repair pickers (including Dashboard via shared IssueModal).
- [x] Preserve fallback lists/current assignees, add localized hints, and test eligibility behavior (10 eligibility tests, 11 dashboard regression tests and controlled phone/desktop checks passed).
- [ ] Verify eligibility against real signed-in accounts; blocked because the requesting user's email has no matching auth account and no session is available.

# Notification details

- [x] Share swipe actions and record-detail control between dashboard and bell; preserve dismissal versus deletion.
- [x] Test dashboard viewing/dismissal/swiping and audit other notification surfaces (35 tests and controlled phone/desktop checks passed; header delegates to bell, system push clicks stay separate).

- [x] Add phone swipe-to-reveal deletion, preserve desktop and notification opening, and verify gestures/deletion tests (24 tests and controlled phone/desktop browser checks passed).

- [x] Open repair, planned maintenance, task, calendar event and birthday details above the notification list.
- [x] Reuse repair detail loading without changing Maintenance behaviour; preserve other notification links and permissions.
- [x] Verify loading, inaccessible records, close-to-list, and mobile stacking with automated tests and controlled browser records.
- [ ] Verify real signed-in notification records; blocked because the requesting user's email has no matching auth account and no session is available.

# Staff schedule phone layout

- [x] Add staff-by-staff weekly agenda for read-only users.
- [x] Add compact seven-day grid and tap-to-open shift details for editors.
- [x] Preserve desktop layout and existing schedule visibility/edit permissions.
- [x] Verify phone and desktop rendering and editing access.
- [x] Show half-hour times (e.g. 7:30) on phone shift chips without overflow.

# Property shopping lists

- [x] Move reusable property order lists into Orders & Deliveries → Shopping List; preserve existing ad-hoc shopping list and normal checklists.
- [x] Open submitted requests in Orders and preserve existing property-scoped read access through delivery.
- [x] Verify list editing, saved selections after reload, sending, placement and delivery as the signed-in tester; temporary test data removed.
# Draft-to-live activation

- [x] Atomic activate_draft_profile function (service role only), verified in a rolled-back transaction.
- [x] ronin-ai calls it, checks result, removes new login on failure; drawer uses new id.
- [ ] Live invite of a real draft not exercised (would send a real email).

# Archive people who leave

- [x] Archive dialog with open-work check, Archived view with history and restore (admins only).
- [x] Hide archived people from team list, assignee pickers, chat pickers and birthdays; history names untouched.
- [ ] Click-through as a signed-in admin not done (no preview session).
- [x] Security step 1: lock down push/reminder/calendar-sync/listener/ronin-ai/extract/translate functions; delete vapid debug functions

# Phone-first house requests
- [x] Switch additions to private drafts; single-list send and urgent single-line send; requested/ordered arrivals and batch-grouped PA queue.
- [x] Verify draft/send/receipt rules, bilingual screens and notification batch links (69 focused tests); signed-in PA queue and request controls checked on phone/desktop without overflow. Database untouched; real staff draft/send/receipt and one-alert delivery intentionally unverified to avoid real changes or alerts.
- [x] Add requester Orders, photo requests, library, shared list and receipts; preserve management Orders.
- [x] Add PA queue, single-house order creation, shortcut and notification routing; no database changes.
- [x] Add regression tests and phone/desktop checks; 400 tests passed; signed-in queue read checked, requester layout checked with controlled data. Real camera/phone compression and live create/receive RPCs are unverified (would change real requests/orders).

## Lean Spanish follow-up
- [x] Named quick wins and own-account language persistence.
- [x] Screen-only translation, user-scoped successful cache, original toggle and validation.
- [x] Focused tests, deployment/401, fixture phone/desktop checks and credit report; live signed-in and real phone quality/latency unavailable.

# Repairs report upgrade
- [x] Progress field, reporter attribution and progress-only PDF highlighting.
- [x] Shared database baseline and selectable report entries; focused tests and sample PDF/phone dialog checks. Live saves not exercised because the requesting account has no preview sign-in.

# Desktop entry sizing
- [x] Enlarge only listed entry windows and notes at 1024px and above. 46 touched-form tests passed; preview-style checks at 390/768/1023/1024/1280px confirm unchanged smaller-screen sizing and no horizontal overflow in the checked repair form fixture. Database and save logic unchanged; live signed-in forms were not exercised.

# Planned report follow-up
- [x] Repair-cover switch, stable house colours, status colours, construction defaults and reminder editing; 30 touched-area tests passed, sample PDF cover/sections visually checked, build clean. Live signed-in download unavailable; sample browser mounting failed, so phone/desktop pop-up layout remains unverified. No database changes.

# Planned report wording and cover spans
- [x] Combine consecutive planned cover rows, remove the planned legend, order property groups chronologically after Overdue, and rename completion/booking labels in English and Spanish. Twenty-three focused tests passed; sample PDF cover and property sections visually checked, including single-line span dates and fitted summary labels. Dialog and database unchanged.

# Rostered days not worked
- [x] Add bilingual missing-day action and required reason with existing add/mark RPCs, one mark retry, and created-ID reuse on partial failure.
- [x] Change only issue_timesheet to append zero-pay not_worked lines; exact additive diff and unchanged grants verified. Existing approval, locking, empty-issue and payroll rules retained. Published readers tolerate the new kind but old Excel calls it Adjustment and omits the reason, so publish before new issuing/exporting.
- [x] Update snapshot screen/Excel readers; 71 Timesheets tests passed. Database rollback tests passed for hourly (4h/$100), daily (4h/$200/1 day), payroll rejection and immutable/locked records; zero rows remain across all eight affected tables. Controlled-data phone/desktop/Spanish browser save and Excel flow checked without horizontal overflow or runtime errors. Real signed-in UI not exercised because requester has no app account.

# Explicit early issue
- [x] Extend only issue_timesheet with explicit current-month early issuing and preserve the two-argument call via a false wrapper; both signatures retain SECURITY DEFINER, public search_path and identical EXECUTE grants.
- [x] Add bilingual confirmation, future roster list and UTC issued-date screen/Excel notes; normal issuing payload and exports remain unchanged.
- [x] 86 Timesheets tests passed. Rolled-back hourly/daily tests confirm early issue, future/past refusal, false/two-argument unfinished errors, pending/open/empty blocks, not-worked preservation, immutable snapshots, locks, duplicate refusal and re-open/re-issue. Zero test rows remain across nine tables. Controlled-data phone/desktop/Spanish confirmation, saved-readback and Excel downloads passed without overflow or runtime errors. Real signed-in UI remains unverified because requester has no matching app account. Database change is live; app changes require publishing.

# Shared Add Team Member controls
- [x] Share Access, Houses and Home screen controls without changing the edit drawer; preserve empty defaults and save Add levels.
- [x] Fix Add email validation, error handling and Cancel contrast; remove unused parent form. 68 focused tests passed; controlled-data 390px English/Spanish and 1280px desktop checks found no horizontal overflow. No database or edge-function changes.
- [ ] Verify a real persisted create/readback: requesting user has no app account and temporary test-account creation failed. No real members created or invitations sent.
- Roster creation omitted: existing create actions do not persist is_schedulable. Database and edge functions must remain unchanged.

# Order request library images and details
- [x] Show linked library images in the request queue and open the existing full entry from In library; frontend only, database unchanged.
- [x] 51 request tests passed; signed-in real dish-soap request image and full library details verified at 1123px and 390px, with no horizontal overflow.

# Branded timesheet downloads
- [x] Apply Ronin document colours, table borders, readable spacing and A4 print layout to new and existing Excel downloads without changing figures or stored history.
- [x] All 87 Timesheets tests passed; signed-in Mercy November Excel downloaded without click errors, printed page visually checked and four formulas recalculated with zero errors. Totals remained 15 hours/$750, including the zero-pay Not worked row. Database unchanged.

# Payment-request PDF and contract identity
- [x] Add approved optional address and Social Security fields in Contract; existing admin-write/self-read protection remains.
- [x] Include the full Social Security number in the confidential PDF as explicitly requested; Excel stays unchanged.
- [x] Add Ronin invoice-style PDF from issued snapshots, using the covered year/month and first/last staff initials; corrected versions retain the number and add the version to the filename.
- [x] 143 focused tests passed; signed-in temporary staff address/number save survived reload and pulled through to English/Spanish PDFs, with no horizontal overflow on phone/desktop. Temporary profile removed. Real Mercy November PDF downloaded as 2026.11.MR.pdf, preserving 15 hours/$750 and zero-pay Not worked. PDF renders visually checked without clipping or overlap; build OK. Two optional columns added only, no functions/policies/triggers changed. Identity is current Contract data, pay is the immutable snapshot.

# Quick mark as paid
- [x] Add issued-row payment shortcut with date confirmation, existing RPC and shared refresh; no database changes.
- [x] 13 affected tests passed, including issued-only visibility, confirmation/readback, failed-save retry and Spanish cancellation. Controlled English desktop/Spanish phone flows refreshed to Paid without opening details or horizontal overflow. Real payment was not recorded; requester sign-in was unavailable. Build OK.

# On the way heading wording
- [x] Remove the "Being ordered" / "Se está pidiendo" heading branch; ordered items without a delivery date now read "Ordered {date}, delivery date not set" / "Pedido {fecha}, fecha de entrega sin definir", or just "Ordered" / "Pedido" with no order date. Delivery dates stay optional.
- [x] 17 requester tests passed, including the three new heading checks in English and Spanish. Build OK. Database, layout and every other screen unchanged.

## Library item pop-up: "Not available in UK" toggle
- [x] One chip next to "All properties" ticks every USA house and unticks the rest; tapping again clears back to All properties.
- [x] Selected only while the ticked houses are exactly all the USA houses; helper note, property_ids saving and visibility rule unchanged.

# Full library form from PA requests
- [x] Reuse LibraryItemFormModal with request prefills and duplicate matching; remove the small sheet. Empty property selection remains global.
- [x] Add a non-defaulted full-fields add_request_to_library overload so save and request linking are atomic; original signature unchanged. No tables, policies or triggers changed.
- [x] Rollback tests cover all fields, original-name aliases, house-scoped/global linking and existing-item reuse; zero test requests/items remain. Controlled English/Spanish form save and 360/390/768/1280px checks pass with visible Save and no horizontal overflow.
- [ ] Signed-in UI save/reload unavailable: temporary test-user creation is refused by the app's existing auth trigger; no real requests modified.

# Timesheet month default and Mercy test cleanup
- [x] Default normal Timesheets opening to the current local month; keep historical month selection and notification targeting.
- [x] Remove only Mercy's confirmed unissued 13 December 2026 test visit at 502 Park and its three activity records; verified zero related records remain.
- [x] All 104 Timesheets tests and typecheck passed; signed-in December overview and Mercy opening verified.
