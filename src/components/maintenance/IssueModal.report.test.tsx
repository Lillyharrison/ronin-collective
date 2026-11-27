import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), confetti: vi.fn() }));
vi.mock("@/hooks/useAssignableProfileIds", () => ({ useAssignableProfileIds: () => null }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ userId: "u1", isAdmin: false, canAdd: () => true, canEdit: () => false }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", t: (k: string) => k }) }));
vi.mock("canvas-confetti", () => ({ default: mocks.confetti }));
vi.mock("@/integrations/supabase/client", () => {
  const chain = { select: () => chain, eq: () => chain, order: () => Promise.resolve({ data: [] }) };
  return { supabase: { rpc: mocks.rpc, from: () => chain, storage: { from: () => ({}) } } };
});
import { IssueModal, friendlyAgo } from "./IssueModal";
import { fireLoggedConfetti } from "@/lib/confetti";

const one = [{ id: "h1", name: "Montanan" }];
const two = [{ id: "h1", name: "Montanan" }, { id: "h2", name: "Moreno" }];
const renderModal = (props: Partial<Parameters<typeof IssueModal>[0]> = {}) => {
  const onSave = props.onSave ?? vi.fn().mockResolvedValue(true);
  const onClose = props.onClose ?? vi.fn();
  render(<IssueModal open mode="create" categories={[]} profiles={[]} properties={one} {...props} onSave={onSave} onClose={onClose} />);
  return { onSave, onClose };
};
const typeTitle = (v: string) => fireEvent.change(screen.getByPlaceholderText(/Kitchen tap/), { target: { value: v } });
const save = () => screen.getByRole("button", { name: "save" });

beforeEach(() => { mocks.rpc.mockResolvedValue({ data: [], error: null }); window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never; });
afterEach(() => { cleanup(); vi.useRealTimers(); mocks.rpc.mockReset(); mocks.confetti.mockReset(); });

describe("repair report form", () => {
  it("auto-selects a single house as a label and saves it", async () => {
    const { onSave } = renderModal();
    expect(screen.getByTestId("repair-house-label").textContent).toBe("Montanan");
    expect(screen.queryByRole("radiogroup")).toBeNull();
    typeTitle("Leak"); fireEvent.click(save());
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ property_id: "h1" })));
  });

  it("several houses: no default and Save disabled until chosen", () => {
    renderModal({ properties: two });
    typeTitle("Leak");
    expect(screen.getByText("Choose a house")).toBeTruthy();
    expect((save() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole("radio").every(r => r.getAttribute("aria-checked") === "false")).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Moreno" }));
    expect((save() as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText("Choose a house")).toBeNull();
  });

  it("shows the logged card; Report another keeps the house, Done closes", async () => {
    const { onClose } = renderModal({ properties: two });
    fireEvent.click(screen.getByRole("radio", { name: "Moreno" }));
    typeTitle("Broken door"); fireEvent.click(save());
    await screen.findByText("Logged! Thank you.");
    expect(screen.getByText("Broken door")).toBeTruthy();
    expect(screen.getByText("Moreno")).toBeTruthy();
    expect(screen.getByText("The team has been told.")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Report another" }));
    expect((screen.getByPlaceholderText(/Kitchen tap/) as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("radio", { name: "Moreno" }).getAttribute("aria-checked")).toBe("true");
    typeTitle("Second"); fireEvent.click(save());
    await screen.findByText("Logged! Thank you.");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("locks against a double submit and keeps typing on failure", async () => {
    let resolve!: (v: boolean) => void;
    const onSave = vi.fn(() => new Promise<boolean>(r => { resolve = r; }));
    renderModal({ onSave });
    typeTitle("Leak");
    const btn = save(); fireEvent.click(btn); fireEvent.click(btn); fireEvent.click(btn);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Saving/ }).hasAttribute("disabled")).toBe(true);
    await act(async () => resolve(false));
    expect((screen.getByPlaceholderText(/Kitchen tap/) as HTMLInputElement).value).toBe("Leak");
    expect(screen.queryByText("Logged! Thank you.")).toBeNull();
  });

  it("repeat banner calls the RPC with title and house; Report anyway dismisses", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ id: "r9", title: "Leaking tap", status: "reported", created_at: "", minutes_ago: 17, score: 0.8 }], error: null });
    const onViewIssue = vi.fn();
    renderModal({ onViewIssue });
    typeTitle("Lea");
    typeTitle("Leaky tap");
    await screen.findByText("This may already be reported:", {}, { timeout: 2000 });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("similar_open_repairs", { _title: "Leaky tap", _property_id: "h1" });
    expect(screen.getByText("17 minutes ago")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View it" }));
    expect(onViewIssue).toHaveBeenCalledWith("r9");
    fireEvent.click(screen.getByRole("button", { name: "Report anyway" }));
    expect(screen.queryByTestId("repeat-warning")).toBeNull();
  });

  it("friendly times", () => {
    expect(friendlyAgo(120, "en")).toBe("2 hours ago");
    expect(friendlyAgo(3 * 1440, "en")).toBe("3 days ago");
    expect(friendlyAgo(17, "es")).toBe("hace 17 minutos");
  });

  it("reduced motion skips confetti", () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never;
    expect(fireLoggedConfetti()).toBe(false);
    expect(mocks.confetti).not.toHaveBeenCalled();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    expect(fireLoggedConfetti()).toBe(true);
    expect(mocks.confetti).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
