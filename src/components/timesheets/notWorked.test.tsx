import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./api", () => ({ db: { rpc: vi.fn() }, result: async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.data; }, allRows: vi.fn(), monthEntries: vi.fn(), sheetColumns: "id", sheetById: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), message: vi.fn() } }));
import { db } from "./api";
import { toast } from "sonner";
import { VisitEditor } from "./VisitEditor";
import { TimesheetDetail } from "./TimesheetDetail";
import { buildWorkbook } from "./excel";
import { hoursFor, payPreview, snapshotByEntry, type Entry, type Timesheet } from "./logic";

const house = { id: "house", name: "Grosvenor - Penthouse", timezone: "America/Los_Angeles", latitude: null, longitude: null, geofence_radius_m: 100 };
const entry: Entry = { id: "absent", staff_id: "staff", property_id: "house", visit_date: "2026-10-06", clock_in: "2026-10-06T15:00:00Z", clock_out: "2026-10-06T23:00:00Z", adj_in: null, adj_out: null, adj_reason: "Son was ill", scheduled_start: "08:00", scheduled_end: "16:00", status: "not_worked", rounded_hours: 8, flags: [], reason: "weekly_visit", note: "Son was ill", property: house, timesheet_id: null };
const normal = { ...entry, id: "normal", visit_date: "2026-10-07", status: "approved", rounded_hours: 4 };
const absentLine = { kind: "not_worked", entry_id: "absent", date: "2026-10-06", property: house.name, hours: 0, amount: 0, notes: "Son was ill" };
const sheet = { id: "sheet", staff_id: "staff", period_start: "2026-10-01", period_end: "2026-10-31", status: "issued", version: 1, pay_basis: "daily", day_rate: 200, days_paid: null, hourly_rate: null, currency: "USD", rounding_minutes: 15, total_hours: 4, hours_amount: 200, adjustments_amount: 0, total_amount: 200, issued_at: "2026-11-01T12:00:00Z", lines: [{ kind: "visit", entry_id: "normal", date: "2026-10-07", basis: "daily", hours: 4, rate: 200, amount: 200 }, absentLine] } as Timesheet;
const ok = (data: unknown = null) => Promise.resolve({ data, error: null });
const failed = () => Promise.resolve({ data: null, error: { message: "Mark unavailable" } });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function editor() {
  const saved = vi.fn(), close = vi.fn();
  render(<VisitEditor seed={{ property_id: "house", date: "2026-10-06", start: "08:00", end: "16:00", notWorked: true }} staff="staff" properties={[house]} es={false} onClose={close} onSaved={saved} />);
  return { saved, close };
}
describe("rostered not worked save", () => {
  it("requires a reason before making any RPC call", () => {
    editor(); fireEvent.click(screen.getByRole("button", { name: "Save" })); expect(db.rpc).not.toHaveBeenCalled();
  });
  it("adds roster times and reason then marks the returned ID, refreshing only after success", async () => {
    vi.mocked(db.rpc).mockImplementation((name: string) => name === "add_manual_time_entry" ? ok("created") : ok());
    const { saved, close } = editor();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Son was ill" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(db.rpc).toHaveBeenNthCalledWith(1, "add_manual_time_entry", { _staff: "staff", _property: "house", _in: "2026-10-06T15:00:00.000Z", _out: "2026-10-06T23:00:00.000Z", _visit_reason: "weekly_visit", _note: "Son was ill", _why: "Son was ill" });
    expect(db.rpc).toHaveBeenNthCalledWith(2, "mark_time_entry_not_worked", { _id: "created", _why: "Son was ill" });
    expect(saved).toHaveBeenCalledOnce();
  });
  it("retries marking once and succeeds without a second add", async () => {
    vi.mocked(db.rpc).mockImplementationOnce(() => ok("created")).mockImplementationOnce(failed).mockImplementationOnce(() => ok());
    const { close } = editor();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Son was ill" } }); fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce()); expect(db.rpc).toHaveBeenCalledTimes(3);
    expect(db.rpc.mock.calls.map((c: unknown[]) => c[0])).toEqual(["add_manual_time_entry", "mark_time_entry_not_worked", "mark_time_entry_not_worked"]);
  });
  it("surfaces a partial save and reuses the created ID on the next Save", async () => {
    vi.mocked(db.rpc).mockImplementationOnce(() => ok("created")).mockImplementationOnce(failed).mockImplementationOnce(failed).mockImplementation(() => ok());
    const { close, saved } = editor();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Son was ill" } }); fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce()); expect(close).not.toHaveBeenCalled(); expect(saved).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Save" })); await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(db.rpc.mock.calls.filter((c: unknown[]) => c[0] === "add_manual_time_entry")).toHaveLength(1);
    expect(db.rpc).toHaveBeenLastCalledWith("mark_time_entry_not_worked", { _id: "created", _why: "Son was ill" });
  });
});
function detail(issued = false, list: Entry[] = [], es = false) {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const key = ["timesheet-detail", "admin", "staff", "2026-10-01"];
  const data = { entries: list, visits: [{ visit_date: "2026-10-06", property_id: "house", property_name: house.name, start_time: "08:00", end_time: "16:00" }], sheets: issued ? [sheet] : [], adjustments: [], settings: { pay_basis: "daily", daily_rate: 200, currency: "USD" }, profile: { full_name: "ROLLBACK TEST" }, properties: [house] };
  c.setQueryData(key, data); c.setQueryData(["timesheet-history", "admin", "staff", 25], []); c.setQueryData(["timesheet-audit", "admin", "staff", "2026-10-01", 50], { events: [], names: {} }); c.setQueryData(["timesheet-issuers", "admin", []], {});
  render(<QueryClientProvider client={c}><TimesheetDetail staff="staff" period="2026-10-01" es={es} userId="admin" /></QueryClientProvider>);
  return { c, key, data };
}
describe("not worked persistence presentation", () => {
  it("offers the action for missing days only before issue", () => {
    detail(); fireEvent.click(screen.getByRole("button", { name: /Rostered, no sign-in/ }));
    fireEvent.click(screen.getByRole("button", { name: "Didn't work" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Son was ill" } });
    expect(db.rpc).not.toHaveBeenCalled();
    cleanup(); detail(true); fireEvent.click(screen.getByRole("button", { name: /Rostered, no sign-in/ })); expect(screen.queryByRole("button", { name: "Didn't work" })).toBeNull();
  });
  it("removes the missing row when the confirmed not worked entry reads back", async () => {
    const { c, key, data } = detail(); fireEvent.click(screen.getByRole("button", { name: /Rostered, no sign-in/ }));
    c.setQueryData(key, { ...data, entries: [entry] });
    await waitFor(() => expect(screen.queryByRole("button", { name: /Rostered, no sign-in/ })).toBeNull());
    expect(payPreview([entry], "daily", 200)).toMatchObject({ days: 0, visits: 0, hours: 0, amount: 0 });
  });
  it.each(["hourly", "daily", "payroll"] as const)("excludes absent entries from %s totals and counts", basis => {
    const p = payPreview([entry, normal], basis, basis === "daily" ? 200 : 25);
    expect(p.visits).toBe(1); expect(p.hours).toBe(4); expect(p.amount).toBe(basis === "payroll" ? 0 : basis === "daily" ? 200 : 100); expect(hoursFor(entry)).toBe(0);
  });
  it("treats new snapshot lines as zero-pay without a daily label even if numeric data is bad", () => {
    expect(snapshotByEntry([{ ...absentLine, hours: 8, amount: 200 }]).absent).toMatchObject({ hours: 0, amount: 0, notWorked: true }); expect(snapshotByEntry([absentLine]).absent.label).toBeUndefined();
  });
  it("counts only snapshot visits and paid days after issue, ignoring changed live status", () => {
    detail(true, [{ ...entry, status: "approved", adj_reason: "Changed", note: "Changed" }, normal]);
    expect(screen.getByText("1 day, 4 h")).toBeInTheDocument(); expect(screen.getByText("1 visit")).toBeInTheDocument();
    expect(screen.getByText("Son was ill")).toBeInTheDocument(); expect(screen.queryByText("Changed")).toBeNull();
  });
  it("writes an explicit house/reason/zero row, no daily rate and normal-only totals into Excel", async () => {
    const book = buildWorkbook(sheet, "Test"); const ws = book.getWorksheet("Time sheet"); if (!ws) throw new Error("Worksheet missing");
    expect(ws.getCell("B5").value).toBe(`${house.name}, Not worked`); expect(ws.getCell("C5").value).toBe(0); expect(ws.getCell("D5").value).toBeNull(); expect(ws.getCell("E5").value).toBe(0); expect(ws.getCell("F5").value).toBe("Son was ill");
    expect(ws.getCell("C6").value).toEqual({ formula: "SUBTOTAL(109,C4:C5)", result: 4 }); expect(ws.getCell("E6").value).toEqual({ formula: "SUBTOTAL(109,E4:E5)", result: 200 });
    const buffer = await book.xlsx.writeBuffer(); expect(buffer.byteLength).toBeGreaterThan(100);
  });
});
