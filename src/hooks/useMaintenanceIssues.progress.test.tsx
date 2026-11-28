import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ update: vi.fn(), selects: [] as string[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const q: any = { select: (cols: string) => { m.selects.push(cols); return q; }, update: (patch: unknown) => { m.update(patch); return q; }, eq: () => q, order: () => q, limit: () => q, range: () => q, in: () => q,
    then: (resolve: any) => Promise.resolve({ error: null, data: table === "maintenance_issues" ? [{ id: "repair", reported_by: "carmen", progress_note: "Parts fitted", progress_note_at: "2026-11-27T12:00:00Z", progress_note_by: "drew" }] : table === "profiles" ? [{ id: "drew", full_name: "Drew Smith" }, { id: "carmen", full_name: "Carmen Hernandez" }] : [] }).then(resolve) }; return q;
} } }));
vi.mock("@/hooks/useOfflineSync", async () => { const React = await import("react"); return { OfflineSyncContext: React.createContext(null) }; });
import { useMaintenanceIssues } from "./useMaintenanceIssues";
afterEach(() => { cleanup(); vi.clearAllMocks(); m.selects = []; });
it("reads progress stamps and updater name but never writes server-owned metadata", async () => {
  const { result } = renderHook(() => useMaintenanceIssues());
  await waitFor(() => expect(result.current.issues[0]?.progress_note_by_name).toBe("Drew Smith"));
  expect(m.selects.some(cols => cols.includes("progress_note, progress_note_at, progress_note_by"))).toBe(true);
  await act(async () => { await result.current.updateIssue("repair", { progress_note: "New text", progress_note_at: "fake", progress_note_by: "fake", progress_note_by_name: "Fake" }); });
  expect(m.update).toHaveBeenCalledWith({ progress_note: "New text" });
});
