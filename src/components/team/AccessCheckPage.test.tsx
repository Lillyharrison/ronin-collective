import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessCheckPage } from "./AccessCheckPage";
const mock = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), master: true, language: "en" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mock.rpc, from: mock.from } }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ userId: "lilly", isMasterAdmin: mock.master }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: mock.language }) }));
vi.mock("@/contexts/NavigationContext", () => ({ useScreenTitle: vi.fn(), useScreenState: (_key: string, initial: any) => React.useState(initial), useNavigation: () => ({ registerBackHandler: vi.fn() }) }));

const person = { id: "julia", name: "Julia", level: "staff", role: "staff", houses: ["Rockingham"] };
const row = { person, is_admin_level: false, issues: [{ rule: "other_house_data", count: 29 }], ok: false };
const finding = { id: "f1", person_id: "julia", person_name: "Julia", rule: "wrong_alert", status: "open", detail: { rule: "wrong_alert", what: "Alert from another house", count: 3 } };
let open = [finding];
const update = vi.fn();
function query() { let mutation = false; const q: Record<string, unknown> = {}; for (const m of ["select", "eq", "order", "limit"]) q[m] = vi.fn(() => q); q.update = vi.fn(v => { mutation = true; update(v); return q; }); q.single = vi.fn(async () => { open = []; return { data: { id: "f1" }, error: null }; }); q.then = (r: (v: unknown) => void) => r({ data: mutation ? null : open, error: null }); return q; }
function show() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><AccessCheckPage onClose={vi.fn()}/></QueryClientProvider>); }
beforeEach(() => { mock.master = true; mock.language = "en"; open = [finding]; update.mockClear(); mock.rpc.mockReset(); mock.from.mockClear(); mock.from.mockImplementation(query); mock.rpc.mockImplementation(name => Promise.resolve({ data: name === "admin_access_overview" ? [row] : { alerts: [], tasks: [], repairs: [], orders: [], calendar_next_14_days: [], shifts_next_14_days: [] }, error: null })); });
describe("Access check page", () => {
  it("lists people plainly with no checks, counts or status", async () => {
    show(); expect(await screen.findByRole("button", { name: /Julia.*Staff/ })).toBeInTheDocument();
    expect(screen.queryByText(/Check now|All clear|issues|Last checked/)).not.toBeInTheDocument();
    expect(mock.rpc).not.toHaveBeenCalledWith("admin_access_check_person", expect.anything());
  });
  it("opens a person's view with house chips and no problem summaries", async () => {
    show(); fireEvent.click(await screen.findByRole("button", { name: /Julia.*Staff/ }));
    await waitFor(() => expect(mock.rpc).toHaveBeenCalledWith("admin_their_view", { _target: "julia" }));
    expect(screen.getByText("Rockingham")).toBeInTheDocument();
    expect(screen.queryByText(/Problems|What they can see|Sections on|Alerts in the last 14 days/)).not.toBeInTheDocument();
    expect(mock.rpc).not.toHaveBeenCalledWith("admin_visibility_report", expect.anything());
  });
  it("shows Needs attention with the stored detail and dismisses it", async () => {
    show(); expect(await screen.findByText("Julia: Alert from another house (3)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ status: "dismissed" }));
    await waitFor(() => expect(screen.queryByText("Needs attention")).not.toBeInTheDocument());
  });
  it("shows nothing for findings when none are open, in Spanish too", async () => {
    open = []; mock.language = "es"; show(); expect(await screen.findByRole("button", { name: /Julia.*Personal/ })).toBeInTheDocument();
    expect(screen.queryByText(/Requiere atención|Needs attention/)).not.toBeInTheDocument();
  });
  it("has no duplicate Back button",()=>{show();expect(screen.queryByRole("button",{name:/^(Back|Volver)$/})).toBeNull();});
  it("is master admin only", () => { mock.master = false; show(); expect(screen.queryByText("Access check")).not.toBeInTheDocument(); expect(mock.rpc).not.toHaveBeenCalled(); });
});
