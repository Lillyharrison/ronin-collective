import * as awaitReact from "react";
import { act, render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({
  back: (() => {}) as () => void,
  admin: true,
  pending: "mercy" as string | null,
  clear: vi.fn(),
  query: vi.fn(),
  rpc: vi.fn(),
  rows: [] as Record<string, unknown>[],
  language: "en",
  failPay: false,
  targetRows: [{ visit_date: "2026-09-12" }] as Record<string, unknown>[],
}));
vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: m.language }),
}));
vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({
    userId: "admin",
    isAdmin: m.admin,
    isMasterAdmin: false,
  }),
}));
vi.mock("@/contexts/NavigationContext", async () => ({
  useScreenTitle: vi.fn(),
  useScreenState: (key: string, initial: any) => { const React = awaitReact; const pair = React.useState(initial); m.back = () => pair[1](initial); return pair; },
  useNavigation: () => ({
    pendingTimesheetStaffId: m.pending,
    setPendingTimesheetStaffId: m.clear,
    registerBackHandler: vi.fn(),
  }),
}));
vi.mock("./TimesheetDetail", () => ({
  TimesheetDetail: ({ staff, period }: { staff: string; period: string }) => (
    <div>
      {staff}:{period}
    </div>
  ),
}));
vi.mock("./Settings", () => ({ TimesheetSettings: () => null }));
vi.mock("./api", () => ({
  db: {
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        lt: () => q,
        in: () => q,
        order: () => q,
        limit: () => {
          m.query();
          return Promise.resolve({
            data: m.targetRows,
            error: null,
          });
        },
      };
      return q;
    },
    rpc: (name: string, args: unknown) => {
      m.rpc(name, args);
      if (name === "mark_timesheet_paid") {
        if (m.failPay) return Promise.resolve({ data: null, error: { message: "Payment rejected" } });
        m.rows = m.rows.map(row => row.timesheet_id === (args as { _timesheet_id: string })._timesheet_id ? { ...row, timesheet_status: "paid" } : row);
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve({ data: m.rows, error: null });
    },
  },
  result: async (q: Promise<{ data: unknown; error?: { message: string } }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.data; },
  allRows: vi.fn(),
}));
import { TimesheetsTab } from "./TimesheetsTab";
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  m.admin = true;
  m.pending = "mercy";
  m.rows = [];
  m.language = "en";
  m.failPay = false;
  m.targetRows = [{ visit_date: "2026-09-12" }];
  vi.useRealTimers();
});

describe("quick payment marking", () => {
  const issued = { staff_id: "mercy", full_name: "Mercy Riviera", timesheet_id: "nov-issued", timesheet_status: "issued", total_hours: 15, pending_count: 0, attention_count: 0 };
  it("only offers payment marking for issued sheets with a saved ID", async () => {
    m.pending = null;
    m.rows = [issued, { ...issued, staff_id: "paid", timesheet_status: "paid" }, { ...issued, staff_id: "ready", timesheet_status: null }, { ...issued, staff_id: "no-id", timesheet_id: null }];
    show();
    expect(await screen.findAllByRole("button", { name: "Mark as paid" })).toHaveLength(1);
  });
  it("confirms the chosen date, refreshes to Paid and never opens the person", async () => {
    m.pending = null; m.rows = [issued]; show();
    fireEvent.click(await screen.findByRole("button", { name: "Mark as paid" }));
    expect(m.rpc).not.toHaveBeenCalledWith("mark_timesheet_paid", expect.anything());
    fireEvent.change(screen.getByLabelText("Paid date"), { target: { value: "2026-12-04" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalledWith("mark_timesheet_paid", { _timesheet_id: "nov-issued", _paid_on: "2026-12-04" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Paid")).toBeInTheDocument();
    expect(screen.queryByText(/^mercy:\d/)).not.toBeInTheDocument();
  });
  it("keeps a failed payment open for retry", async () => {
    m.pending = null; m.rows = [issued]; m.failPay = true; show();
    fireEvent.click(await screen.findByRole("button", { name: "Mark as paid" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalledWith("mark_timesheet_paid", expect.anything()));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirm" })).toBeEnabled());
    m.failPay = false;
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });
  it("cancels without recording payment in Spanish", async () => {
    m.pending = null; m.rows = [issued]; m.language = "es"; show();
    fireEvent.click(await screen.findByRole("button", { name: "Marcar pagado" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(m.rpc).not.toHaveBeenCalledWith("mark_timesheet_paid", expect.anything());
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
const show = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TimesheetsTab />
    </QueryClientProvider>,
  );
describe("timesheet pending targets", () => {
  it.each(["en", "es"])("defaults to December and opens Mercy in the current month (%s)", async language => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 20, 5, 52));
    m.pending = null;
    m.language = language;
    m.rows = [{ staff_id: "mercy", full_name: "Mercy Riviera", total_hours: 0, pending_count: 0, attention_count: 0 }];
    show();
    expect(screen.getByRole("button", { name: language === "es" ? "diciembre de 2026" : "December 2026" })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /Mercy Riviera/ }));
    expect(await screen.findByText("mercy:2026-12-01")).toBeInTheDocument();
    expect(m.rpc).toHaveBeenCalledWith("timesheet_overview", { _period_start: "2026-12-01" });
  });
  it("opens January in the new year and preserves a deliberately selected older month", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 1, 1));
    m.pending = null;
    m.rows = [{ staff_id: "mercy", full_name: "Mercy Riviera", total_hours: 0, pending_count: 0, attention_count: 0 }];
    show();
    fireEvent.click(screen.getByRole("button", { name: "January 2027" }));
    fireEvent.change(screen.getByLabelText("Month"), { target: { value: "2026-11" } });
    fireEvent.click(await screen.findByRole("button", { name: /Mercy Riviera/ }));
    expect(await screen.findByText("mercy:2026-11-01")).toBeInTheDocument();
  });
  it("uses the current month for a notification with no waiting entries", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 20, 5, 52));
    m.targetRows = [];
    show();
    expect(await screen.findByText("mercy:2026-12-01")).toBeInTheDocument();
  });
  it("has no duplicate Timesheets back button",()=>{m.pending=null;show();expect(screen.queryByRole("button",{name:/^(Timesheets|Hojas de horas|Back|Volver)$/})).toBeNull();});
  it("opens the notified person on their most recent waiting month", async () => {
    show();
    expect(await screen.findByText("mercy:2026-09-01")).toBeInTheDocument();
    expect(m.clear).toHaveBeenCalledWith(null);
  });
  it("does not query or render timesheets for a non-admin", async () => {
    m.admin = false;
    const { container } = show();
    await waitFor(() => expect(m.query).not.toHaveBeenCalled());
    expect(m.rpc).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });
  it("keeps the selected month and opens a person needing review", async () => {
    m.pending = null;
    m.rows = [
      { staff_id: "paid", full_name: "Paid person", timesheet_status: "paid", total_hours: 4, pending_count: 0, attention_count: 0 },
      { staff_id: "review", full_name: "Review person", total_hours: 5.75, pending_count: 2, attention_count: 1 },
    ];
    show();
    const person = await screen.findByRole("button", { name: /Review person/ });
    fireEvent.click(person);
    expect(await screen.findByText(/^review:\d{4}-\d{2}-01$/)).toBeInTheDocument();
    act(() => m.back());
    expect(await screen.findByRole("button", { name: /Review person/ })).toBeInTheDocument();
  });
});
