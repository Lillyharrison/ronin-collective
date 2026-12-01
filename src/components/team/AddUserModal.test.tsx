import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
import { AddUserModal } from "@/components/sections/MeetTeamSection";
import { toast } from "sonner";
function show(isEN = true) {
  const onSaved = vi.fn();
  render(<AddUserModal isEN={isEN} jobTitles={[]} properties={[]} onClose={vi.fn()} onSaved={onSaved} />);
  return onSaved;
}
function staff() { fireEvent.click(screen.getByRole("button", { name: "Staff" })); }
beforeEach(() => { invoke.mockReset(); vi.mocked(toast.error).mockClear(); });
describe("Add Team Member", () => {
  it("invalid email prevents the invite", () => {
    show(); staff();
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "invalid@" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address");
    expect(screen.getByRole("button", { name: "Send Invite" })).toBeDisabled();
    expect(invoke).not.toHaveBeenCalled();
  });
  it.each(["draft", "invite", "profile"])("keeps %s creation open on a returned error", async branch => {
    invoke.mockResolvedValue({ data: null, error: { message: "Failure", context: { json: async () => ({ error: "Creation rejected" }) } } });
    const onSaved = show(); staff();
    if (branch === "invite") fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "test@example.com" } });
    if (branch === "profile") fireEvent.click(screen.getByRole("button", { name: "No login needed (family / profile only)" }));
    fireEvent.click(screen.getByRole("button", { name: branch === "draft" ? "Save as Draft" : branch === "profile" ? "Save Profile" : "Send Invite" }));
    if (branch === "invite") fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Creation rejected"));
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Add Team Member" })).toBeInTheDocument();
  });
  it("also surfaces a successful HTTP response containing an error", async () => {
    invoke.mockResolvedValue({ data: { error: "Cannot save" }, error: null });
    const onSaved = show(); staff(); fireEvent.click(screen.getByRole("button", { name: "Save as Draft" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Cannot save"));
    expect(onSaved).not.toHaveBeenCalled();
  });
  it("saves Add permissions and removes an Add-only shortcut when access drops to View", async () => {
    invoke.mockResolvedValue({ data: { user_id: "test-id" }, error: null });
    const saved = show(); staff();
    fireEvent.click(screen.getByRole("tab", { name: "Access" }));
    fireEvent.click(screen.getByRole("button", { name: /^Houses/ }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Orders access level" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /^Add/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Home screen" }));
    fireEvent.click(screen.getByRole("button", { name: "Add shortcut" }));
    fireEvent.click(screen.getByRole("button", { name: "Request something" }));
    fireEvent.click(screen.getByRole("button", { name: "Save as Draft" }));
    await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce());
    expect(invoke.mock.calls[0][1].body.section_permissions_rows).toEqual([expect.objectContaining({ section: "orders", can_add: true, can_edit: false })]);
    expect(invoke.mock.calls[0][1].body.quick_actions).toEqual(["requestItem"]);
    fireEvent.click(screen.getByRole("tab", { name: "Access" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Orders access level" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /^View/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Home screen" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("button", { name: "Remove Request something" })).not.toBeInTheDocument();
  });
  it("shows Spanish email validation", () => {
    show(false);
    fireEvent.change(screen.getByRole("textbox", { name: "Correo" }), { target: { value: "invalid@" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Introduce un correo válido");
  });
});
