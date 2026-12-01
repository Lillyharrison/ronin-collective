import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const updates: unknown[] = [];
const invoke = vi.fn().mockResolvedValue({ data: { user_id: "new-id" }, error: null });
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }),
      update: (v: unknown) => { updates.push(v); return { eq: () => Promise.resolve({ error: null }) }; },
      upsert: () => Promise.resolve({ error: null }),
    }),
  },
}));
vi.mock("@/hooks/usePermissions", () => ({ usePermissionsControl: () => ({ enterPreview: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// The login-email flow is exercised with its own query provider in LoginEmailRow.test.tsx.
vi.mock("./LoginEmailRow", () => ({ LoginEmailRow: () => null, canChangeLoginEmail: () => false }));
vi.mock("./MemberContactBar", () => ({ MemberContactBar: () => null }));

import { MemberEditDrawer } from "./MemberEditDrawer";
import { toast } from "sonner";

const draft = { id: "d1", full_name: "Muaz", job_title: null, avatar_url: null, level: "staff", department: null, start_date: null, birthday: null,
  phone: null, notes: null, assigned_property_ids: [], section_permissions: null, quick_actions: [], role: "staff" as const, is_draft: true };

function show() {
  render(<MemberEditDrawer member={draft} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
}

describe("member editor", () => {
  it("offers no View as entry point for a live member", () => {
    render(<MemberEditDrawer member={{ ...draft, is_draft: false }} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /View as|View the app as/ })).not.toBeInTheDocument();
  });
  it("saves the admin-selected text size with the existing profile save", async () => {
    updates.length = 0; show();
    fireEvent.change(screen.getByRole("combobox", { name: "Text size" }), { target: { value: "xlarge" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await vi.waitFor(() => expect(updates.some(v => (v as { text_size?: string }).text_size === "xlarge")).toBe(true));
  });
  it("hides the text size select from non-admin readers", () => {
    render(<MemberEditDrawer member={draft} properties={[]} isEN canEdit={false} isMasterAdmin={false} onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    expect(screen.queryByRole("combobox", { name: "Text size" })).not.toBeInTheDocument();
  });
  it("keeps a rejected password open for retry and closes only after success", async () => {
    render(<MemberEditDrawer member={{ ...draft, is_draft: false }} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    fireEvent.keyDown(screen.getByRole("button", { name: "More" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Set password…" }));
    const input = screen.getByPlaceholderText("Min. 8 characters");
    fireEvent.change(input, { target: { value: "test-password-rejected" } });
    invoke.mockResolvedValueOnce({ data: null, error: { message: "Error", context: { json: async () => ({ error: "Password is known to be weak and easy to guess, please choose a different one." }) } } });
    fireEvent.click(screen.getByRole("button", { name: "Set password" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Password is known to be weak and easy to guess, please choose a different one."));
    expect(input).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "replacement-test-password" } });
    invoke.mockResolvedValueOnce({ data: { success: true }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Set password" }));
    await vi.waitFor(() => expect(screen.queryByPlaceholderText("Min. 8 characters")).not.toBeInTheDocument());
    invoke.mockClear();
  });
  it("warns when nothing is switched on and confirms before inviting", async () => {
    show();
    expect(screen.getByTestId("member-status")).toHaveTextContent("Nothing switched on yet");
    const send = screen.getByRole("button", { name: /Send invitation/ });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText("jane@example.com"), { target: { value: "muaz@example.com" } });
    fireEvent.click(send);
    expect(screen.getByRole("alertdialog")).toHaveTextContent("This person will see nothing yet. Send invitation anyway?");
    expect(invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledOnce());
    const body = invoke.mock.calls[0][1].body;
    expect(body.section_permissions_rows).toEqual([]);
    expect(body.quick_actions).toEqual([]);
    expect(body.assigned_property_ids).toEqual([]);
  });
  it("shows four tabs with counts", () => {
    show();
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(["Details", "Contract", "Houses(0)", "Access(0)", "Home screen(0)"]);
  });
});

describe("clock row in Schedule", () => {
  function openSchedule(member: typeof draft) {
    render(<MemberEditDrawer member={member} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Access/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Schedule/ }));
  }
  it("shows for staff and counts in the group", () => {
    openSchedule(draft);
    expect(screen.getByTestId("clock-row")).toHaveTextContent("Clock in and out on site");
    expect(screen.getByRole("button", { name: /^Schedule/ })).toHaveTextContent("0 of 1 on");
    fireEvent.click(screen.getByRole("switch", { name: "Clock in and out on site" }));
    expect(screen.getByRole("button", { name: /^Schedule/ })).toHaveTextContent("0 of 1 on");
    expect(screen.getByTestId("member-status")).toHaveTextContent("1 switch on");
    expect(screen.getByTestId("clock-no-rate")).toBeTruthy();
  });
  it("is hidden for managers", () => {
    openSchedule({ ...draft, level: "manager", role: "manager" as never });
    expect(screen.queryByTestId("clock-row")).toBeNull();
    expect(screen.getByRole("button", { name: /^Schedule/ })).toHaveTextContent("0 of 1 on");
  });
});

describe("contract tab", () => {
  function open(member: typeof draft) {
    render(<MemberEditDrawer member={member} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: "Contract" }));
  }
  it("staff see pay; the rate field follows the basis", () => {
    open(draft);
    expect(screen.getByText("Hourly rate")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "By the day" }));
    expect(screen.queryByText("Hourly rate")).toBeNull();
    expect(screen.getByText("Day rate")).toBeTruthy();
    expect(screen.getByText(/Each day they clock in and out is paid in full/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Through TriNet payroll" }));
    expect(screen.queryByText("Day rate")).toBeNull();
    expect(screen.getByText("Paid through TriNet. No timesheet is produced here.")).toBeTruthy();
  });
  it("managers see only the contract fields, blank by default", () => {
    open({ ...draft, level: "manager", role: "manager" as never });
    expect(screen.queryByText("Paid")).toBeNull();
    for (const l of ["Days per week", "Hours per week", "Annual leave (days)"]) expect(screen.getByText(l)).toBeTruthy();
    expect(screen.getAllByRole("spinbutton").every(i => (i as HTMLInputElement).value === "")).toBe(true);
  });
  it("blank contract saves null and the clock switch adds the locked shortcut", async () => {
    render(<MemberEditDrawer member={draft} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Access/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Schedule/ }));
    fireEvent.click(screen.getByRole("switch", { name: "Clock in and out on site" }));
    expect(screen.getByTestId("clock-no-rate")).toHaveTextContent("No rate yet. Add it in the Contract tab before issuing their timesheet.");
    fireEvent.click(screen.getByRole("tab", { name: /Home screen/ }));
    expect(screen.getByTestId("locked-clock-tile")).toHaveTextContent("Clock in/out (added by the clock switch)");
    expect(screen.queryByRole("button", { name: /Remove Clock/ })).toBeNull();
    invoke.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Save draft/ }));
    await vi.waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(invoke.mock.calls[0][1].body.quick_actions).toEqual(["clock"]);
    await vi.waitFor(() => expect(updates.at(-1)).toMatchObject({ contracted_days_per_week: null, contracted_hours_per_week: null, annual_leave_days: null }));
  });
});


describe("roster setup", () => {
  function open(member = draft) {
    render(<MemberEditDrawer member={member} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /Access/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Schedule/ }));
  }
  it("defaults roster off and saves the explicit profile flag", async () => {
    updates.length = 0; open();
    expect(screen.getByRole("switch", { name: "Appears on the roster" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("switch", { name: "Appears on the roster" }));
    expect(screen.getByRole("button", { name: /^Schedule/ })).toHaveTextContent("0 of 1 on");
    expect(screen.getByTestId("member-status")).toHaveTextContent("1 switch on");
    fireEvent.click(screen.getByRole("button", { name: /Save draft/ }));
    await vi.waitFor(() => expect(updates.some(v => (v as { is_schedulable?: boolean }).is_schedulable === true)).toBe(true));
  });
  it("only shows draft-week switch with See, counts and saves it on the schedule row", async () => {
    invoke.mockClear(); open();
    expect(screen.queryByRole("switch", { name: "Can see draft weeks" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("button", { name: "Staff Schedule access level" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /^View/ }));
    fireEvent.click(screen.getByRole("switch", { name: "Can see draft weeks" }));
    expect(screen.getByRole("button", { name: /^Schedule/ })).toHaveTextContent("1 of 1 on");
    expect(screen.getByTestId("member-status")).toHaveTextContent("2 switches on");
    fireEvent.click(screen.getByRole("button", { name: /Save draft/ }));
    await vi.waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(invoke.mock.calls[0][1].body.section_permissions_rows).toEqual([expect.objectContaining({ section: "staff-schedule", see_drafts: true })]);
  });
  it.each(["admin", "master_admin"])("%s draft-week switch is on and disabled", role => {
    open({ ...draft, role: role as typeof draft.role });
    expect(screen.getByRole("switch", { name: "Can see draft weeks" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Can see draft weeks" })).toBeDisabled();
    expect(screen.getByTestId("member-status")).toHaveTextContent("1 switch on");
  });
  it("salaried hides pay fields and clock, keeps every contract box empty through pay changes", async () => {
    updates.length = 0; open();
    fireEvent.click(screen.getByRole("switch", { name: "Clock in and out on site" }));
    fireEvent.click(screen.getByRole("tab", { name: "Contract" }));
    fireEvent.click(screen.getByRole("radio", { name: "Salaried" }));
    for (const label of ["Hourly rate", "Day rate", "Currency", "Name on timesheet", "Round times to"]) expect(screen.queryByText(label)).toBeNull();
    expect(screen.getAllByRole("spinbutton").map(i => (i as HTMLInputElement).value)).toEqual(["", "", ""]);
    fireEvent.click(screen.getByRole("tab", { name: /Access/ }));
    expect(screen.queryByTestId("clock-row")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Contract" }));
    for (const basis of ["By the hour", "By the day", "Through TriNet payroll", "Salaried"]) {
      fireEvent.click(screen.getByRole("radio", { name: basis }));
      expect(screen.getAllByRole("spinbutton").every(i => (i as HTMLInputElement).value === "")).toBe(true);
    }
    fireEvent.click(screen.getByRole("button", { name: /Save draft/ }));
    await vi.waitFor(() => expect(updates.at(-1)).toMatchObject({ contracted_days_per_week: null, contracted_hours_per_week: null, annual_leave_days: null }));
  });
});

describe("Access levels and child layers", () => {
  it("offers Maintenance levels and clears/disables children when parent is Off", async () => {
    render(<MemberEditDrawer member={{...draft, section_permissions:{maintenance:{view:true,add:true,edit:true,notifications:true},"maintenance-repairs":{view:true,edit:false,notifications:true}}}} properties={[]} isEN canEdit isMasterAdmin onClose={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()}/>);
    fireEvent.click(screen.getByRole("tab",{name:/Access/}));fireEvent.click(screen.getByRole("button",{name:/^Maintenance\s*\d/}));
    fireEvent.keyDown(screen.getByRole("button",{name:"Maintenance access level"}),{key:"ArrowDown"});
    expect(await screen.findByRole("menuitem",{name:/^Add/})).toBeTruthy();expect(screen.getByRole("menuitem",{name:/^Manage/})).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem",{name:/^Off/}));
    for(const name of ["Repairs see","Repairs alerts","Planned Maintenance see","Planned Maintenance alerts"]){const control=screen.getByRole("switch",{name});expect(control).toBeDisabled();expect(control).not.toBeChecked();}
    expect(screen.queryByRole("button",{name:"Repairs access level"})).toBeNull();
    expect(screen.getByRole("button",{name:/^Maintenance\s*\d/})).toHaveTextContent("0 of 3 on");
  });
  it("Calendar has child See/Alerts but no Construction layer",()=>{
    show();fireEvent.click(screen.getByRole("tab",{name:/Access/}));fireEvent.click(screen.getByRole("button",{name:/^Calendar/}));
    expect(screen.queryByText("Construction / Design")).toBeNull();expect(screen.queryByRole("button",{name:"Birthdays access level"})).toBeNull();expect(screen.getByRole("switch",{name:"Birthdays see"})).toBeDisabled();
  });
});
