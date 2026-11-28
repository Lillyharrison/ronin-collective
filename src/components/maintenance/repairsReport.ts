import type { MaintenanceIssue } from "@/hooks/useMaintenanceIssues";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export function repairChangeKind(issue: MaintenanceIssue, baseline?: string | null): "new" | "updated" | null {
  if (!baseline) return null;
  const since = Date.parse(baseline);
  if (Date.parse(issue.created_at) > since) return "new";
  return issue.progress_note_at && Date.parse(issue.progress_note_at) > since ? "updated" : null;
}

export function reportBaselineLine(issues: MaintenanceIssue[], baseline?: string | null, language = "en"): string {
  const spanish = language === "es";
  if (!baseline) return spanish ? "Sin fecha de referencia, nada resaltado" : "No baseline set, nothing highlighted";
  const count = issues.filter(issue => repairChangeKind(issue, baseline)).length;
  const date = format(new Date(baseline), "dd MMM yyyy", { locale: spanish ? es : undefined });
  if (!count) return spanish ? `Sin cambios desde el último informe familiar (${date})` : `No changes since last family report (${date})`;
  return spanish ? `Resaltando ${count} ${count === 1 ? "cambio" : "cambios"} desde el último informe familiar (${date})` : `Highlighting ${count} ${count === 1 ? "change" : "changes"} since last family report (${date})`;
}

export function progressReportText(issue: MaintenanceIssue, language = "en"): string {
  const date = issue.progress_note_at ? format(new Date(issue.progress_note_at), "dd MMM", { locale: language === "es" ? es : undefined }) : "";
  const name = issue.progress_note_by_name?.trim().split(/\s+/)[0];
  return `${language === "es" ? "Actualización" : "Update"}${date ? ` ${date}` : ""}${name ? `, ${name}` : ""}: ${issue.progress_note ?? ""}`;
}

export function includedRepairs(issues: MaintenanceIssue[], selected: ReadonlySet<string>) {
  return issues.filter(issue => selected.has(issue.id));
}