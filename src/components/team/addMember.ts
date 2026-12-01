import { allowedQuickActions, buildPermissionRows } from "./memberAccess";
import type { AddUserForm, SectionPermissions } from "./teamConstants";

/** Both existing create actions accept these rows; no person-id writes are needed. */
export function buildAddMemberBody(form: AddUserForm, noLogin: boolean, phone: string, houses: string[], perms: SectionPermissions, shortcuts: string[]) {
  const isDraft = !noLogin && !form.email.trim();
  const allowed = new Set(allowedQuickActions(perms, false).map(a => a.key));
  return {
    action: noLogin || isDraft ? "create_profile_only" : "invite_user",
    ...(!noLogin && !isDraft ? { email: form.email.trim() } : { is_draft: isDraft }),
    full_name: form.full_name || null, job_title: form.job_title || null, phone: phone || null,
    level: form.level, department: form.department || null, role: form.role,
    start_date: form.start_date || null, birthday: form.birthday || null, notes: form.notes || null,
    assigned_property_ids: houses, quick_actions: shortcuts.filter(k => allowed.has(k)),
    section_permissions_rows: buildPermissionRows(perms).upserts,
  };
}
