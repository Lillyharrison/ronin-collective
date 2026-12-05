import * as React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ manage: true, language: "en", export: vi.fn(), baseline: vi.fn(), refetch: vi.fn(), generated: true }));
const issues = [
  { id: "two", title: "New tap", property_name: "Moreno", status: "scheduled", priority: "low", created_at: "2026-11-27T12:00:00Z", description: "Original", category: "General" },
  { id: "one", title: "Old tap", property_name: "Montanan", status: "reported", priority: "medium", created_at: "2026-11-20T12:00:00Z", category: "General" },
];
vi.mock("@/components/EntryAcknowledgement", () => ({ EntryAcknowledgement: () => null }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ userId: "tester", isMasterAdmin: true, assignedPropertyIds: [], canAdd: () => false, canEdit: () => m.manage }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: m.language, t: (key: string) => key }) }));
vi.mock("@/contexts/NavigationContext", () => ({ useScreenTitle: vi.fn(), useScreenState: (_key: string, initial: any) => React.useState(initial), useNavigation: () => ({ pendingMaintenanceIssueIdRef: { current: null }, pendingPlannedMaintenanceEntryIdRef: { current: null } }) }));
vi.mock("@/hooks/useMaintenanceIssues", () => ({ useMaintenanceIssues: () => ({ issues, categories: [], loading: false, fetchIssues: vi.fn() }) }));
vi.mock("@/hooks/usePlannedMaintenance", () => ({ usePlannedMaintenance: () => ({ entries: [], refetch: vi.fn() }) }));
vi.mock("@/hooks/useEntryTranslation", () => ({ useBatchTranslation: (_l: string, items: unknown[]) => ({ items }) }));
vi.mock("@/hooks/useRepairsReportBaseline", () => ({ useRepairsReportBaseline: () => ({ data: { baseline_at: "2026-11-26T00:00:00Z", set_by_name: "Drew" }, refetch: m.refetch, setBaseline: m.baseline }) }));
vi.mock("@/components/maintenance/repairsExportPDF", () => ({ exportRepairsPDF: m.export }));
vi.mock("@/components/maintenance/IssueModal", () => ({ IssueModal: () => null }));
vi.mock("@/components/maintenance/PlannedMaintenanceModal", () => ({ PlannedMaintenanceModal: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const q: any = new Proxy(function () {}, { get: (_t, k) => k === "then" ? (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve) : () => q, apply: () => q });
  return { supabase: { from: () => q } };
});
import { MaintenanceSection } from "./MaintenanceSection";
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); m.manage = true; m.language = "en"; });
function mount() {
  m.export.mockResolvedValue(true); m.baseline.mockResolvedValue(true);
  render(<MaintenanceSection />);
  fireEvent.click(screen.getByTitle("Download current view as PDF"));
  return within(screen.getByRole("dialog"));
}
it("resets all selected on open, disables empty download, and exports only checked entries in existing order", async () => {
  const dialog = mount();
  fireEvent.click(dialog.getByRole("checkbox", { name: "This is the weekly family report" }));
  expect(dialog.getAllByRole("checkbox").slice(1).every(box => box.getAttribute("data-state") === "checked")).toBe(true);
  fireEvent.click(dialog.getByRole("button", { name: "Select none" }));
  expect(dialog.getByRole("button", { name: "Download PDF" })).toBeDisabled();
  fireEvent.click(dialog.getByRole("checkbox", { name: /Old tap/ }));
  fireEvent.click(dialog.getByRole("button", { name: "Download PDF" }));
  await waitFor(() => expect(m.export).toHaveBeenCalled());
  expect(m.export.mock.calls[0][0].issues.map((i: { id: string }) => i.id)).toEqual(["one"]);
  expect(m.baseline).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByTitle("Download current view as PDF"));
  expect(within(screen.getByRole("dialog")).getAllByRole("checkbox").slice(1).every(box => box.getAttribute("data-state") === "checked")).toBe(true);
});
it("sets the weekly baseline only after successful PDF generation", async () => {
  const dialog = mount();
  m.export.mockResolvedValueOnce(false);
  fireEvent.click(dialog.getByRole("button", { name: "Download PDF" }));
  await waitFor(() => expect(m.export).toHaveBeenCalledTimes(1));
  expect(m.baseline).not.toHaveBeenCalled();
  await waitFor(() => expect(dialog.getByRole("button", { name: "Download PDF" })).not.toBeDisabled());
  fireEvent.click(dialog.getByRole("button", { name: "Download PDF" }));
  await waitFor(() => expect(m.baseline).toHaveBeenCalledWith(undefined));
  expect(m.export.mock.invocationCallOrder[1]).toBeLessThan(m.baseline.mock.invocationCallOrder[0]);
});
it("backdates at local midnight", async () => {
  const dialog = mount();
  fireEvent.change(dialog.getByLabelText("Previous report date"), { target: { value: "2026-11-25" } });
  fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(m.baseline).toHaveBeenCalledWith(new Date("2026-11-25T00:00:00").toISOString()));
});
it("lets read-only people download but never exposes baseline write controls, including Spanish", async () => {
  m.manage = false; m.language = "es"; m.export.mockResolvedValue(true);
  render(<MaintenanceSection />);
  fireEvent.click(screen.getByRole("button", { name: "Descargar informe de reparaciones" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.queryByLabelText("Este es el informe familiar semanal")).toBeNull();
  expect(dialog.queryByRole("button", { name: "Aplicar" })).toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "Descargar PDF" }));
  await waitFor(() => expect(m.export).toHaveBeenCalled());
  expect(m.baseline).not.toHaveBeenCalled();
});
