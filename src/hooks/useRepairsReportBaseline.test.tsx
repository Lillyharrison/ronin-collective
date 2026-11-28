import { cleanup, renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), row: { baseline_at: "2026-11-26T00:00:00Z", set_by: "drew" } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: m.from, rpc: m.rpc } }));
import { useRepairsReportBaseline } from "./useRepairsReportBaseline";
afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });
function mount() {
  m.from.mockImplementation((table: string) => {
    const q: any = { select: vi.fn(() => q), eq: vi.fn(() => q), maybeSingle: vi.fn(async () => ({ data: table === "report_baselines" ? m.row : { full_name: "Drew Smith" }, error: null })) }; return q;
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useRepairsReportBaseline("user"), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
it("reads the shared baseline and setter name, ignoring old device storage", async () => {
  localStorage.setItem("repairs.lastFamilyReportAt", JSON.stringify("2020-01-01T00:00:00Z"));
  const { result } = mount();
  await waitFor(() => expect(result.current.data?.set_by_name).toBe("Drew Smith"));
  expect(result.current.data?.baseline_at).toBe("2026-11-26T00:00:00Z");
});
it("writes exact kind, uses server now by omission, and refetches", async () => {
  m.rpc.mockResolvedValue({ data: "2026-11-28T00:00:00Z", error: null });
  const { result } = mount(); await waitFor(() => expect(result.current.data).toBeTruthy());
  const reads = m.from.mock.calls.length;
  await act(async () => { await result.current.setBaseline(); });
  expect(m.rpc).toHaveBeenCalledWith("set_report_baseline", { _kind: "repairs_family" });
  expect(m.from.mock.calls.length).toBeGreaterThan(reads);
  await act(async () => { await result.current.setBaseline("2026-11-25T08:00:00Z"); });
  expect(m.rpc).toHaveBeenLastCalledWith("set_report_baseline", { _kind: "repairs_family", _at: "2026-11-25T08:00:00Z" });
});
it("surfaces failed writes without silently replacing the shared baseline", async () => {
  m.rpc.mockResolvedValue({ error: new Error("Denied") });
  const { result } = mount(); await waitFor(() => expect(result.current.data).toBeTruthy());
  await expect(result.current.setBaseline()).rejects.toThrow("Denied");
  expect(result.current.data?.baseline_at).toBe("2026-11-26T00:00:00Z");
});
