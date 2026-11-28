import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/hooks/useAssignableProfileIds", () => ({ useAssignableProfileIds: () => null }));
import { PlannedMaintenanceModal, normalizeReminderDays } from "./PlannedMaintenanceModal";
afterEach(cleanup);
function setup() {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<PlannedMaintenanceModal open onClose={vi.fn()} onSave={onSave} vendors={[]} properties={[]} profiles={[]} userId="u" />);
  return { onSave, input: screen.getAllByRole("spinbutton")[0] as HTMLInputElement };
}
describe("reminder editing", () => {
  it("allows empty editing and retyping before blur", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "" } });
    expect(input.value).toBe("");
    fireEvent.change(input, { target: { value: "14" } });
    expect(input.value).toBe("14");
    fireEvent.blur(input);
    expect(input.value).toBe("14");
  });
  it("applies fallback and limits on blur", () => {
    const { input } = setup();
    for (const [typed, expected] of [["", "90"], ["0", "1"], ["900", "365"]]) {
      fireEvent.change(input, { target: { value: typed } });
      expect(input.value).toBe(typed);
      fireEvent.blur(input);
      expect(input.value).toBe(expected);
    }
  });
  it.each([["", 90], ["0", 1], ["366", 365], ["25", 25]])("normalizes %s on save without blur to %s", async (value, expected) => {
    const { input, onSave } = setup();
    fireEvent.change(screen.getByPlaceholderText(/HVAC service/), { target: { value: "Service" } });
    fireEvent.change(input, { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Add Entry" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ reminder_days: expected })));
  });
  it("uses 90 for invalid text and keeps inclusive limits", () => {
    expect(normalizeReminderDays("invalid")).toBe(90);
    expect(normalizeReminderDays("1")).toBe(1);
    expect(normalizeReminderDays("365")).toBe(365);
  });
});
