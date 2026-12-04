import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import type { Timesheet } from "./logic";
const mocks = vi.hoisted(() => ({ from: vi.fn(), build: vi.fn(), deliver: vi.fn(), sheet: vi.fn() }));
vi.mock("./api", () => ({ db: { from: mocks.from }, result: async (p: Promise<{ data: unknown; error?: { message: string } }>) => { const r = await p; if (r.error) throw new Error(r.error.message); return r.data; }, sheetById: mocks.sheet }));
vi.mock("./paymentRequestPDF", () => ({ buildPaymentRequestPDF: mocks.build, deliverPaymentRequest: mocks.deliver, paymentRequestFileName: () => "2026.11.MR.pdf" }));
import { PaymentRequestDialog } from "./PaymentRequestDialog";
const sheet = { id: "s", staff_id: "mercy", period_start: "2026-11-01", payee_name: "Mercy", version: 1, lines: [] } as unknown as Timesheet;
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><PaymentRequestDialog sheet={sheet} fullName="Mercy Riviera" es={false} userId="admin" onClose={vi.fn()} /></QueryClientProvider>);
}
it("fetches current protected details and explicitly includes the full number only in PDF", async () => {
  mocks.from.mockImplementation((table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { address: "Test address", social_security_number: "000-00-1234" } }), single: async () => ({ data: { full_name: "Mercy Riviera" } }) }) }) }));
  const blob = new Blob(["PDF"], { type: "application/pdf" });
  mocks.build.mockResolvedValue(blob); mocks.deliver.mockResolvedValue(undefined);
  show();
  await waitFor(() => expect(screen.getByRole("button", { name: "Download PDF" })).toBeEnabled());
  expect(mocks.build).toHaveBeenCalledWith(sheet, "Mercy Riviera", { address: "Test address", social_security_number: "000-00-1234" }, false, true);
  expect(screen.queryByText("000-00-1234")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
  expect(mocks.deliver).toHaveBeenCalledWith(blob, "2026.11.MR.pdf");
});
it("shows a read failure instead of downloading a PDF without saved details", async () => {
  mocks.from.mockImplementation(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: "Permission denied" } }), single: async () => ({ data: { full_name: "Mercy Riviera" } }) }) }) }));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Permission denied");
  expect(mocks.build).not.toHaveBeenCalled();
  expect(mocks.deliver).not.toHaveBeenCalled();
});