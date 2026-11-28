import { getShortPropertyName } from "@/lib/shortPropertyName";
import { CalendarOff, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import { propColor, formatTime } from "./utils";
import { LEAVE_TYPE_CONFIG } from "./constants";
import { useChecklistTemplates } from "./useChecklistTemplates";
import type { DisplayShift, Property } from "./types";

export function ShiftChip({
  shift,
  properties,
  onDragStart,
  onClick,
  onDoubleClick,
}: {
  shift: DisplayShift;
  properties: Property[];
  onDragStart: (e: React.DragEvent) => void;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
}) {
  const templates = useChecklistTemplates();
  const checklistTitle = shift.checklist_template_id
    ? templates.find((t) => t.id === shift.checklist_template_id)?.title ?? null
    : null;

  if (shift.is_leave) {
    const pending = shift.leave_status === "pending";
    const typeLabel = (LEAVE_TYPE_CONFIG[shift.leave_type ?? "other"] ?? LEAVE_TYPE_CONFIG.other).label;
    return (
      <div
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        title={`${typeLabel}${pending ? " — awaiting approval" : " — approved"}`}
        className={cn(
          "rounded px-1.5 py-0.5 text-[0.625rem] font-medium flex items-center gap-0.5 leading-tight",
          pending
            ? "bg-amber-500/10 border border-dashed border-amber-500/60 text-amber-700 dark:text-amber-400"
            : "bg-muted border border-border text-muted-foreground",
        )}
      >
        <CalendarOff size={9} className="flex-shrink-0" />
        <span className="truncate">{typeLabel}{pending ? " · Pending" : ""}</span>
      </div>
    );
  }
  const col = propColor(shift.property_id, properties);
  const prop = properties.find((p) => p.id === shift.property_id);

  // Extract virtual location from notes (e.g. "📍 Office – some note")
  const rawNotes = (shift.notes ?? "").trim();
  const virtualLocMatch = rawNotes.match(/^📍 (Office|Remote)/);
  const virtualLoc = virtualLocMatch?.[1];
  const displayLabel = (prop?.name ? getShortPropertyName(prop.name) : undefined) ?? virtualLoc ?? "—";

  // Show any note text that isn't just the location prefix
  const noteBody = rawNotes
    .replace(/^📍 (?:Office|Remote)(?:\s*[–—-]\s*)?/, "")
    .trim();

  const timeLabel = shift.start_time && shift.end_time
    ? `${formatTime(shift.start_time)}–${formatTime(shift.end_time)}`
    : shift.start_time ? formatTime(shift.start_time) : "";

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      title={noteBody || "Double-click to edit"}
      className={cn(
        "rounded px-1.5 py-1 text-[0.625rem] font-medium border cursor-grab active:cursor-grabbing select-none hover:opacity-80 transition-opacity leading-tight w-full",
        virtualLoc && !prop
          ? "bg-muted/60 border-border text-muted-foreground"
          : `${col.bg} ${col.text}`
      )}
    >
      <div className="flex items-center gap-0.5">
        <span className="truncate">{displayLabel}</span>
        {shift.is_virtual && (
          <span className="opacity-50 flex-shrink-0 text-[0.5rem]">↻</span>
        )}
      </div>
      {timeLabel && (
        <div className="opacity-70 text-[0.5625rem]">{timeLabel}</div>
      )}
      {checklistTitle && (
        <div
          title={`Checklist: ${checklistTitle}`}
          className="flex items-center gap-0.5 opacity-80 text-[0.5625rem] mt-0.5"
        >
          <ClipboardList size={9} className="flex-shrink-0" />
          <span className="truncate">{checklistTitle}</span>
        </div>
      )}
      {noteBody && (
        <div className="opacity-80 text-[0.5625rem] line-clamp-2 break-words mt-0.5">
          {noteBody}
        </div>
      )}
    </div>
  );
}
