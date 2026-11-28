import { EntryAcknowledgement } from "@/components/EntryAcknowledgement";
import { plainDateToLocal, plainDateKey, dateInputToPlainDate, localDateKey } from "@/lib/calendarTime";
import { useState, useEffect } from "react";
import { imageUrl, isVideoUrl } from "@/lib/imageUrl";
import { X, Pencil, Trash2, Calendar, MapPin, User, Link as LinkIcon, Archive, ArchiveRestore } from "lucide-react";
import { IssueStatusBadge, IssuePriorityBadge, STATUS_CONFIG } from "./IssueStatusBadge";
import type { MaintenanceIssue, IssueStatus, MaintenanceCategory } from "@/hooks/useMaintenanceIssues";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatDistanceToNow, format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";

interface Props {
  issue: MaintenanceIssue;
  onClose: () => void;
  onEdit?: (issue: MaintenanceIssue) => void;
  onStatusChange?: (issue: MaintenanceIssue, status: IssueStatus, scheduledDate?: string) => void;
  onArchiveToggle?: (issue: MaintenanceIssue, archived: boolean) => void | Promise<void>;
  onDelete?: (id: string) => void;
  categories: MaintenanceCategory[];
  /** Render within an existing accessible dialog rather than creating another backdrop. */
  embedded?: boolean;
  hideAcknowledgement?: boolean;
}

const STATUSES: { value: IssueStatus; label: string; labelEs: string }[] = [
  { value: "reported",            label: "Reported",              labelEs: "Reportado" },
  { value: "under_investigation", label: "Under Investigation",   labelEs: "En Investigación" },
  { value: "approved",            label: "On hold",               labelEs: "En espera" },
  { value: "scheduled",           label: "Scheduled/In Progress", labelEs: "Programado/En Progreso" },
  { value: "resolved",            label: "Resolved",              labelEs: "Resuelto" },
  { value: "archived",            label: "Archived",              labelEs: "Archivado" },
];

export function IssueDetailDrawer({ issue, onClose, onEdit, onStatusChange, onArchiveToggle, onDelete, categories: _cats, embedded = false, hideAcknowledgement = false }: Props) {
  const { t, language } = useLanguage();
  const isL = language === "es";
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<IssueStatus>(issue.status);
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>(
    issue.scheduled_date ? plainDateToLocal(issue.scheduled_date) : undefined
  );
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Keep state in sync if parent refreshes the issue
  useEffect(() => {
    setPendingStatus(issue.status);
    setScheduledDate(issue.scheduled_date ? plainDateToLocal(issue.scheduled_date) : undefined);
  }, [issue.status, issue.scheduled_date]);

  const statusChanged = pendingStatus !== issue.status;
  const dateChanged = (scheduledDate ? localDateKey(scheduledDate) : "") !== (issue.scheduled_date ? plainDateKey(issue.scheduled_date) : "");
  const hasChanges = statusChanged || (pendingStatus === "scheduled" && dateChanged);

  const handleSave = () => {
    if (!onStatusChange) return;
    const dateStr = pendingStatus === "scheduled" && scheduledDate
      ? dateInputToPlainDate(localDateKey(scheduledDate)) ?? undefined
      : undefined;
    onStatusChange(issue, pendingStatus, dateStr);
  };

  return (
    <div className={embedded ? "contents" : "fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/70"}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full sm:max-w-lg bg-background rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden h-[90dvh] sm:h-auto sm:max-h-[90dvh]">
        {/* Header */}
        <div className="flex-shrink-0 bg-background border-b border-border px-5 py-4 flex items-start justify-between">
          <div className="flex-1 min-w-0 pr-3">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <IssueStatusBadge status={issue.status} />
              <IssuePriorityBadge priority={issue.priority} />
              {issue.is_archived && (
                <span className="inline-flex items-center gap-1 text-[0.625rem] font-semibold uppercase tracking-wider rounded-full bg-muted text-muted-foreground border border-border px-2 py-0.5">
                  <Archive size={9} /> {isL ? "Archivado" : "Archived"}
                </span>
              )}
            </div>
            <h2 className="font-semibold text-foreground text-base leading-snug">{issue.title}</h2>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {onArchiveToggle && (issue.status === "resolved" || issue.status === "archived") && (
              <button
                onClick={() => onArchiveToggle(issue, !issue.is_archived)}
                title={issue.is_archived ? (isL ? "Desarchivar" : "Unarchive") : (isL ? "Archivar" : "Archive")}
                className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
              >
                {issue.is_archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
              </button>
            )}
            {onEdit && (
              <button onClick={() => onEdit(issue)} className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
                <Pencil size={16} />
              </button>
            )}
            <button onClick={onClose} aria-label={isL ? "Cerrar" : "Close"} className="p-2 min-h-11 min-w-11 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {!hideAcknowledgement && <EntryAcknowledgement kind="repair" entry={issue} />}
          {(issue.photo_urls?.length ? issue.photo_urls : issue.photo_url ? [issue.photo_url] : []).map((url, i) => (
            <div key={url} className="rounded-xl overflow-hidden bg-muted/20">
              {isVideoUrl(url) ? (
                <video src={url} controls playsInline preload="metadata" className="w-full h-auto max-h-[60vh] bg-black" />
              ) : (
                <img src={imageUrl(url, 800)} alt={`${issue.title} ${i + 1}`} loading="lazy" className="w-full h-auto object-contain" />
              )}
            </div>
          ))}

          {issue.description && (
            <p className="text-sm text-foreground/80 leading-relaxed">{issue.description}</p>
          )}

          {issue.progress_note && <section className="min-w-0 space-y-1">
            <h3 className="text-sm font-semibold text-foreground">{isL ? "Actualización del progreso" : "Progress update"}</h3>
            <p className="text-sm text-foreground whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{issue.progress_note}</p>
            {issue.progress_note_at && <p className="text-xs text-muted-foreground">
              {isL ? "Actualizado" : "Updated"} {format(new Date(issue.progress_note_at), "dd MMM", { locale: isL ? es : undefined })}
              {issue.progress_note_by_name ? ` ${isL ? "por" : "by"} ${issue.progress_note_by_name.split(" ")[0]}` : ""}
            </p>}
          </section>}

          {/* Meta grid */}
          <div className="grid grid-cols-2 gap-3">
            {issue.property_name && (
              <div className="bg-muted/40 rounded-xl p-3">
                <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1">
                  <MapPin size={9}/> {t("propertyLabel")}
                </p>
                <p className="text-sm font-medium text-foreground">{issue.property_name}</p>
                {issue.location_detail && <p className="text-xs text-muted-foreground mt-0.5">{issue.location_detail}</p>}
              </div>
            )}
            <div className="bg-muted/40 rounded-xl p-3">
              <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider mb-1">{t("category")}</p>
              <p className="text-sm font-medium text-foreground">{issue.category}</p>
            </div>
            {issue.reporter_name && (
              <div className="bg-muted/40 rounded-xl p-3">
                <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1">
                  <User size={9}/> {t("reportedBy")}
                </p>
                <p className="text-sm font-medium text-foreground">{issue.reporter_name}</p>
                <p className="text-[0.625rem] text-muted-foreground mt-0.5">
                  {formatDistanceToNow(new Date(issue.created_at), { addSuffix: true })}
                </p>
              </div>
            )}
            {issue.assignee_name && (
              <div className="bg-muted/40 rounded-xl p-3">
                <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1">
                  <User size={9}/> {t("assignedTo")}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  {issue.assignee_avatar
                    ? <img src={imageUrl(issue.assignee_avatar, 40, 40)} alt={issue.assignee_name} loading="lazy" className="w-5 h-5 rounded-full object-cover" />
                    : <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[0.5625rem] font-bold text-muted-foreground">
                        {issue.assignee_name.charAt(0)}
                      </div>
                  }
                  <p className="text-sm font-medium text-foreground">{issue.assignee_name}</p>
                </div>
              </div>
            )}
            {issue.scheduled_date && (
              <div className="bg-muted/40 rounded-xl p-3">
                <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1">
                  <Calendar size={9}/> {t("scheduledLabel")}
                </p>
                <p className="text-sm font-medium text-foreground">
                  {format(plainDateToLocal(issue.scheduled_date), "MMM d, yyyy")}
                </p>
              </div>
            )}
            {issue.resolved_at && (
              <div className="bg-[hsl(var(--status-done)/0.08)] border border-[hsl(var(--status-done)/0.2)] rounded-xl p-3">
                <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider mb-1">{t("resolvedLabel")}</p>
                <p className="text-sm font-medium text-[hsl(var(--status-done))]">
                  {format(new Date(issue.resolved_at), "MMM d, yyyy")}
                </p>
              </div>
            )}
          </div>

          {/* Recurring link */}
          {issue.related_issue_title && (
            <div className="flex items-center gap-2 bg-amber-400/10 border border-amber-400/30 rounded-xl px-4 py-3">
              <LinkIcon size={14} className="text-amber-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[0.625rem] text-muted-foreground">{t("recurringLinked")}</p>
                <p className="text-xs font-medium text-foreground truncate">{issue.related_issue_title}</p>
              </div>
            </div>
          )}

          {/* Close-out photo */}
          {issue.close_out_photo_url && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{t("closeOutPhoto")}</p>
              <div className="rounded-xl overflow-hidden bg-black">
                {isVideoUrl(issue.close_out_photo_url) ? (
                  <video src={issue.close_out_photo_url} controls playsInline preload="metadata" className="w-full h-auto max-h-[60vh] bg-black" />
                ) : (
                  <img src={imageUrl(issue.close_out_photo_url, 800, 320)} alt="Close-out" loading="lazy" className="w-full h-40 object-cover" />
                )}
              </div>
            </div>
          )}

          {/* Status progression */}
          {onStatusChange && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{t("moveToStatus")}</p>
              <div className="flex flex-col gap-2">
                <select
                  value={pendingStatus}
                  onChange={e => setPendingStatus(e.target.value as IssueStatus)}
                  className="w-full rounded-xl border border-border bg-muted/40 text-sm text-foreground px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-gold/40 cursor-pointer"
                >
                  {STATUSES.map(s => (
                    <option key={s.value} value={s.value}>
                      {isL ? s.labelEs : s.label}
                    </option>
                  ))}
                </select>

                {/* Inline date picker — appears when Scheduled is selected */}
                {pendingStatus === "scheduled" && (
                  <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                    <PopoverTrigger asChild>
                      <button
                        className={cn(
                          "w-full flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors",
                          scheduledDate
                            ? "border-border bg-muted/40 text-foreground"
                            : "border-dashed border-border/60 bg-muted/20 text-muted-foreground"
                        )}
                      >
                        <Calendar size={14} className="text-gold flex-shrink-0" />
                        {scheduledDate
                          ? format(scheduledDate, "EEEE, MMM d, yyyy")
                          : (isL ? "Seleccionar fecha de programa" : "Pick a scheduled date")}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 z-[300]" align="start">
                      <CalendarPicker
                        mode="single"
                        selected={scheduledDate}
                        onSelect={(d) => { setScheduledDate(d); setCalendarOpen(false); }}
                        initialFocus
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                )}

                {hasChanges && (
                  <button
                    onClick={handleSave}
                    className="w-full rounded-xl bg-[hsl(var(--status-done)/0.9)] hover:bg-[hsl(var(--status-done))] text-white py-2.5 text-sm font-semibold transition-colors"
                  >
                    {isL ? "Guardar cambios" : "Save Changes"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {onDelete && (
          <div className="flex-shrink-0 sticky bottom-0 bg-background border-t border-border px-5 py-4">
            {confirmDelete ? (
              <div className="flex gap-2">
                <button onClick={() => setConfirmDelete(false)}
                  className="flex-1 rounded-xl border border-border py-2.5 text-sm text-muted-foreground hover:bg-muted">
                  {t("cancel")}
                </button>
                <button onClick={() => { onDelete(issue.id); onClose(); }}
                  className="flex-1 rounded-xl bg-[hsl(var(--status-urgent))] text-white py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity">
                  {t("yesDelete")}
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-2 text-[hsl(var(--status-urgent))] text-sm hover:opacity-80 transition-opacity">
                <Trash2 size={14} /> {t("deleteIssue")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
