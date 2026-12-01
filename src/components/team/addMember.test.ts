import { describe, it, expect } from "vitest";
import { buildAddMemberBody } from "./addMember";
import { setSectionLevel } from "./memberAccess";
import type { AddUserForm } from "./teamConstants";
const form: AddUserForm = { full_name: "Test Person", email: "", job_title: "", level: "staff", department: "", role: "staff", start_date: "", birthday: "", notes: "" };
describe("Add member payload", () => {
  it.each(["add", "manage"] as const)("saves Orders %s with the correct create and edit flags", level => {
    const body = buildAddMemberBody(form, false, "", [], setSectionLevel({}, "orders", level), []);
    expect(body.section_permissions_rows).toEqual([expect.objectContaining({ section: "orders", can_view: true, can_add: true, can_edit: level === "manage" })]);
  });
  it("starts without permissions, houses or shortcuts", () => {
    expect(buildAddMemberBody(form, false, "", [], {}, [])).toMatchObject({ action: "create_profile_only", is_draft: true, section_permissions_rows: [], assigned_property_ids: [], quick_actions: [] });
  });
  it("filters disallowed shortcuts even if the form still contains a stale value", () => {
    expect(buildAddMemberBody(form, false, "", [], setSectionLevel({}, "orders", "view"), ["requestItem", "orders", "clock"] ).quick_actions).toEqual(["orders"]);
  });
  it("sends trimmed invite email and retains the chosen house and profile-only branch", () => {
    expect(buildAddMemberBody({ ...form, email: " test@example.com " }, false, "555", ["house1"], {}, [])).toMatchObject({ action: "invite_user", email: "test@example.com", assigned_property_ids: ["house1"], phone: "555" });
    expect(buildAddMemberBody({ ...form, email: "test@example.com" }, true, "", [], {}, [])).toMatchObject({ action: "create_profile_only", is_draft: false });
  });
});
