import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("./api", () => ({ db: { rpc: vi.fn() }, result: async (q: Promise<{ data: unknown; error: { message: string } | null }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.data; }, allRows: vi.fn(), monthEntries: vi.fn(), sheetColumns: "id", sheetById: vi.fn() }));
vi.mock("./excel", () => ({ downloadSheet: vi.fn(async () => true) }));
import { db, sheetById } from "./api";
import { downloadSheet } from "./excel";
import { TimesheetDetail } from "./TimesheetDetail";
import { canIssue, canIssueEarly, earlyIssuedDate, type Entry, type Timesheet } from "./logic";

const now = new Date("2026-11-29T12:27:00Z");
const entry = { id: "visit", staff_id: "staff", property_id: "house", visit_date: "2026-11-10", clock_in: "2026-11-10T08:00:00Z", clock_out: "2026-11-10T12:00:00Z", status: "approved", timesheet_id: null, flags: [], rounded_hours: 4, property: { id: "house", name: "Aman Residence", timezone: "UTC" } } as Entry;
const sheet = { id: "issued", staff_id: "staff", status: "issued", period_start: "2026-11-01", period_end: "2026-11-30", issued_at: "2026-11-29T12:27:00Z", issued_by: "admin", version: 1, hourly_rate: 25, currency: "USD", total_hours: 4, hours_amount: 100, adjustments_amount: 0, total_amount: 100, lines: [{ kind: "visit", entry_id: "visit", date: entry.visit_date, hours: 4, amount: 100 }], file_path: null } as Timesheet;
const adjustment = { id: "adjustment", kind: "expense", description: "Taxi", amount: 10, occurred_on: "2026-11-29", timesheet_id: null };
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

it("allows early issue on November 29 for the current month only", () => {
  expect(canIssueEarly("2026-11-01", [entry], [], "hourly", 25, false, now)).toBe(true);
  expect(canIssueEarly("2026-12-01", [entry], [], "hourly", 25, false, now)).toBe(false);
  expect(canIssueEarly("2026-10-01", [entry], [], "hourly", 25, false, now)).toBe(false);
  expect(canIssueEarly("2026-11-01", [entry], [], "hourly", 25, false, new Date("2026-11-30T12:00:00Z"))).toBe(true);
});
it("keeps normal current-month issue unavailable", () => {
  expect(canIssue("2026-11-01", [entry], 25, false, now)).toBe(false);
  expect(canIssue("2026-10-01", [entry], 25, false, now)).toBe(true);
});
it.each(["payroll", "salaried"])("does not offer early issuing for %s", basis => {
  expect(canIssueEarly("2026-11-01", [entry], [], basis, 25, false, now)).toBe(false);
});
it("requires a set rate", () => expect(canIssueEarly("2026-11-01", [entry], [], "hourly", null, false, now)).toBe(false));
it("blocks pending visits", () => expect(canIssueEarly("2026-11-01", [{ ...entry, status: "pending" }], [], "hourly", 25, false, now)).toBe(false));
it("blocks still-open visits even with adjusted end times", () => expect(canIssueEarly("2026-11-01", [{ ...entry, clock_out: null, adj_out: entry.clock_out }], [], "hourly", 25, false, now)).toBe(false));
it("blocks an already-issued month", () => expect(canIssueEarly("2026-11-01", [entry], [], "hourly", 25, true, now)).toBe(false));
it("requires a payable approved visit or unissued adjustment up to today", () => {
  expect(canIssueEarly("2026-11-01", [], [], "hourly", 25, false, now)).toBe(false);
  expect(canIssueEarly("2026-11-01", [{ ...entry, status: "not_worked" }], [], "hourly", 25, false, now)).toBe(false);
  expect(canIssueEarly("2026-11-01", [], [adjustment], "daily", 200, false, now)).toBe(true);
  expect(canIssueEarly("2026-11-01", [{ ...entry, visit_date: "2026-11-30" }], [{ ...adjustment, occurred_on: "2026-11-30" }], "hourly", 25, false, now)).toBe(false);
});
it("derives early issue only from issued_at before period_end", () => {
  expect(earlyIssuedDate(sheet)).toBe("2026-11-29");
  expect(earlyIssuedDate({ ...sheet, issued_at: "2026-11-30T12:00:00Z" })).toBeNull();
  expect(earlyIssuedDate({ ...sheet, issued_at: "2026-12-01T12:00:00Z" })).toBeNull();
  expect(earlyIssuedDate({ ...sheet, issued_at: "2026-11-30T00:30:00+02:00" })).toBe("2026-11-29");
});

function show({ period = "2026-11-01", es = false, future = true, issued = false } = {}) {
  vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(now);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const entries = [{ ...entry, visit_date: `${period.slice(0, 7)}-10` }];
  const visits = future ? [{ visit_date: "2026-11-30", property_id: "house", property_name: "Grosvenor - Penthouse", start_time: "08:00", end_time: "12:00" }, { visit_date: "2026-11-28", property_id: "house", property_name: "Past roster house", start_time: "08:00", end_time: "12:00" }] : [];
  const key = ["timesheet-detail", "admin", "staff", period];
  const data = { entries, visits, sheets: issued ? [sheet] : [], adjustments: [], settings: { pay_basis: "hourly", hourly_rate: 25, currency: "USD" }, profile: { full_name: "ROLLBACK TEST" }, properties: [entry.property] };
  client.setQueryData(key, data); client.setQueryData(["timesheet-history", "admin", "staff", 25], []); client.setQueryData(["timesheet-audit", "admin", "staff", period, 50], { events: [], names: {} }); client.setQueryData(["timesheet-issuers", "admin", []], {});
  vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  render(<QueryClientProvider client={client}><TimesheetDetail staff="staff" period={period} es={es} userId="admin" /></QueryClientProvider>);
  return { client, key, data };
}
it.each([false, true])("issues early only after explicit confirmation and downloads the saved snapshot, Spanish %s", async es => {
  const { client, key, data } = show({ es });
  vi.mocked(db.rpc).mockResolvedValue({ data: "issued", error: null }); vi.mocked(sheetById).mockResolvedValue(sheet);
  fireEvent.click(screen.getByRole("button", { name: es ? "Emitir antes" : "Issue early" }));
  expect(db.rpc).not.toHaveBeenCalled();
  const dialog = screen.getByRole("alertdialog");
  expect(dialog.textContent).toContain("Grosvenor - Penthouse"); expect(dialog.textContent).not.toContain("Past roster house");
  fireEvent.click(screen.getByRole("button", { name: es ? "Emitir ahora" : "Issue now" }));
  await waitFor(() => expect(downloadSheet).toHaveBeenCalledWith(sheet, "ROLLBACK TEST"));
  expect(db.rpc).toHaveBeenCalledWith("issue_timesheet", { _staff_id: "staff", _period_start: "2026-11-01", _early: true });
  client.setQueryData(key, { ...data, sheets: [sheet] });
  await waitFor(() => expect(screen.queryByRole("button", { name: es ? "Emitir antes" : "Issue early" })).toBeNull());
});
it("cancelling early issue performs no save", () => {
  show({ future: false }); fireEvent.click(screen.getByRole("button", { name: "Issue early" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" })); expect(db.rpc).not.toHaveBeenCalled(); expect(downloadSheet).not.toHaveBeenCalled();
});
it("normal issue keeps the published two-argument RPC payload", async () => {
  show({ period: "2026-10-01" }); vi.mocked(db.rpc).mockResolvedValue({ data: "issued", error: null }); vi.mocked(sheetById).mockResolvedValue(sheet);
  fireEvent.click(screen.getByRole("button", { name: "Issue timesheet" })); fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("issue_timesheet", { _staff_id: "staff", _period_start: "2026-10-01" }));
});