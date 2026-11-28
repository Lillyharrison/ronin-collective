import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ exportPDF: vi.fn().mockResolvedValue(undefined), language: "en", reads: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: m.language }) }));
vi.mock("./plannedReportPDF", () => ({ exportPlannedReportPDF: m.exportPDF }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  m.reads(); const q = { select: () => q, gte: () => q, lte: () => q, in: () => q, neq: () => q, eq: () => q, limit: async () => ({ data: [], error: null }) }; return q;
} } }));
import { PlannedReportDialog } from "./PlannedReportDialog";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { localDateKey } from "@/lib/calendarTime";
const properties = [{ id: "a", name: "Normal", status: "active" }, { id: "b", name: "Construction", status: "under_construction" }];
const entry = { id: "e", title: "Service", property_id: "a", date_type: "specific", scheduled_date: localDateKey(new Date()), status: "booked" } as PlannedMaintenanceEntry;
function setup(open = true) {
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 const ui = (isOpen: boolean) => <QueryClientProvider client={client}><PlannedReportDialog open={isOpen} onOpenChange={vi.fn()} properties={properties} entries={[entry]} /></QueryClientProvider>;
 const rendered = render(ui(open)); return { ...rendered, ui };
}
afterEach(() => { cleanup(); m.language = "en"; m.exportPDF.mockClear(); m.reads.mockClear(); });
it("starts repairs on, construction off, permits ticking and resets on reopen", async () => {
 const { rerender, ui } = setup();
 const checks = screen.getAllByRole("checkbox");
 expect(checks[0]).toHaveAttribute("aria-checked", "true");
 expect(checks[1]).toHaveAttribute("aria-checked", "false");
 expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
 fireEvent.click(checks[1]);
 expect(checks[1]).toHaveAttribute("aria-checked", "true");
 fireEvent.click(screen.getByRole("switch"));
 await waitFor(() => expect(screen.getByRole("button", { name: "Download PDF" })).not.toBeDisabled());
 fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
 await waitFor(() => expect(m.exportPDF).toHaveBeenCalledWith(expect.objectContaining({ showRepairVisits: false, entries: [entry], colorHouses: expect.arrayContaining([expect.objectContaining({ name: "Construction" })]) })));
 rerender(ui(false)); rerender(ui(true));
 expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
 expect(screen.getAllByRole("checkbox")[1]).toHaveAttribute("aria-checked", "false");
});
it("switch off suppresses repair fetching and preserves planned download", async () => {
 const { rerender, ui } = setup(false);
 expect(m.reads).not.toHaveBeenCalled();
 rerender(ui(true));
 await waitFor(() => expect(m.reads).toHaveBeenCalled());
 fireEvent.click(screen.getByRole("switch"));
 expect(screen.getAllByRole("checkbox")[2]).toHaveAttribute("aria-checked", "true");
 await waitFor(() => expect(screen.getByRole("button", { name: "Download PDF" })).not.toBeDisabled());
});
