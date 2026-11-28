import { getShortPropertyName } from "@/lib/shortPropertyName";
import { format, eachDayOfInterval, endOfMonth, getDay, isToday, isWeekend } from "date-fns";
import { getPublicHoliday, HOLIDAY_HINT } from "./publicHolidays";
import { CalendarOff, Settings2, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { getDisplayName, propColor, formatTime } from "./utils";
import { LEAVE_TYPE_CONFIG } from "./constants";
import type { DisplayShift, Profile, Property } from "./types";

/**
 * Renders a single calendar month as a self-contained grid.
 * For multi-month ranges, render multiple instances stacked vertically — each is its own card.
 *
 * `monthStart` MUST be the first day of the month. Days are clipped to the actual month length.
 * Optional `visibleStart`/`visibleEnd` dim cells outside the user's selected range (still rendered for context).
 */
export function StaffMonthGrid({
  monthStart,
  staffToShow,
  displayShifts,
  properties,
  loading,
  canEdit,
  onShowScheduleManager,
  noWrapper = false,
  visibleStart,
  visibleEnd,
}: {
  monthStart: Date;
  staffToShow: Profile[];
  displayShifts: DisplayShift[];
  properties: Property[];
  loading: boolean;
  canEdit: boolean;
  onShowScheduleManager: () => void;
  noWrapper?: boolean;
  visibleStart?: Date;
  visibleEnd?: Date;
}) {
  const monthEnd = endOfMonth(monthStart);
  const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Group days into weeks (Mon–Sun rows) — kept for parity even if not rendered here
  const weeks: Date[][] = [];
  let week: Date[] = [];
  monthDays.forEach((day) => {
    week.push(day);
    if (getDay(day) === 0 || day === monthDays[monthDays.length - 1]) {
      weeks.push(week);
      week = [];
    }
  });
  void weeks;

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl border border-border bg-muted/20 animate-pulse" />
        ))}
      </div>
    );
  }

  if (staffToShow.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center px-4 rounded-2xl border border-border bg-card">
        <UserCheck size={36} className="text-muted-foreground/30 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">No staff scheduled in this range</p>
        {canEdit && (
          <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={onShowScheduleManager}>
            <Settings2 size={13} /> Set Up Schedules
          </Button>
        )}
      </div>
    );
  }

  const isOutOfVisibleRange = (day: Date) => {
    if (!visibleStart || !visibleEnd) return false;
    return day < visibleStart || day > visibleEnd;
  };

  const inner = (
    <div className="min-w-[600px]">
      <div
        className="grid border-b border-border bg-muted/30"
        style={{ gridTemplateColumns: `180px repeat(${monthDays.length}, minmax(28px, 1fr))` }}
      >
        <div className="px-3 py-2 text-[0.625rem] font-semibold text-muted-foreground uppercase tracking-wider border-r border-border sticky left-0 bg-muted/30 z-10">
          {format(monthStart, "MMMM yyyy")}
        </div>
        {monthDays.map((day) => {
          const dim = isOutOfVisibleRange(day);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "py-1.5 text-center border-r border-border last:border-r-0",
                isToday(day) && "bg-primary/10",
                isWeekend(day) && "bg-muted/20",
                dim && "opacity-40"
              )}
            >
              <p className={cn(
                "text-[0.5625rem] font-medium text-muted-foreground uppercase leading-none",
                isToday(day) && "text-primary"
              )}>
                {format(day, "EEE")}
              </p>
              <p className={cn(
                "text-[0.6875rem] font-bold mt-0.5 w-5 h-5 rounded-full flex items-center justify-center mx-auto",
                isToday(day) ? "bg-primary text-primary-foreground" : "text-foreground"
              )}>
                {format(day, "d")}
              </p>
              {getPublicHoliday(day) && <p className="text-[0.5625rem] leading-none" title={`${getPublicHoliday(day)} · ${HOLIDAY_HINT}`}>🎉</p>}
            </div>
          );
        })}
      </div>

      {staffToShow.map((person) => {
        const personShifts = displayShifts.filter((s) => s.staff_id === person.id);
        return (
          <div
            key={person.id}
            className="grid border-b border-border last:border-b-0 hover:bg-muted/10 transition-colors"
            style={{ gridTemplateColumns: `180px repeat(${monthDays.length}, minmax(28px, 1fr))` }}
          >
            <div className="px-2 py-2 border-r border-border flex items-center gap-1.5 min-w-0 sticky left-0 bg-card z-10">
              <div className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[0.5625rem] font-semibold",
                person.is_draft ? "bg-amber-500/20 text-amber-400" : "bg-primary/10 text-primary"
              )}>
                {getDisplayName(person, "?").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className={cn(
                  "text-[0.6875rem] font-medium truncate leading-tight",
                  person.is_draft && "italic text-muted-foreground"
                )}>
                  {getDisplayName(person)}
                </p>
                {person.job_title && (
                  <p className="text-[0.5625rem] text-muted-foreground truncate leading-tight">{person.job_title}</p>
                )}
              </div>
            </div>

            {monthDays.map((day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              const dayShifts = personShifts
                .filter((s) => s.shift_date === dateStr)
                .sort((a, b) => (a.start_time ?? "99:99").localeCompare(b.start_time ?? "99:99"));
              const hasLeave = dayShifts.some((s) => s.is_leave);
              const workShifts = dayShifts.filter((s) => !s.is_leave);
              const dim = isOutOfVisibleRange(day);

              return (
                <div
                  key={dateStr}
                  className={cn(
                    "border-r border-border last:border-r-0 py-1 px-0.5 flex flex-col gap-0.5 items-center justify-center min-h-[44px]",
                    isToday(day) && "bg-primary/5",
                    isWeekend(day) && workShifts.length === 0 && !hasLeave && "bg-muted/10",
                    dim && "opacity-40"
                  )}
                >
                  {hasLeave && (() => {
                    const leaveShift = dayShifts.find((s) => s.is_leave);
                    const leaveTitle = (LEAVE_TYPE_CONFIG[leaveShift?.leave_type ?? "other"] ?? LEAVE_TYPE_CONFIG.other).label;
                    return (
                      <div className="w-full rounded px-0.5 py-0.5 bg-muted/60 border border-border flex items-center justify-center" title={leaveTitle}>
                        <CalendarOff size={9} className="text-muted-foreground" />
                      </div>
                    );
                  })()}
                  {workShifts.map((s, si) => {
                    const col = propColor(s.property_id, properties);
                    const prop = properties.find((p) => p.id === s.property_id);
                    const label = prop?.name ? getShortPropertyName(prop.name) : "—";
                    const time = s.start_time && s.end_time
                      ? `${formatTime(s.start_time)}–${formatTime(s.end_time)}`
                      : s.start_time ? formatTime(s.start_time) : "";
                    return (
                      <div
                        key={si}
                        title={`${prop?.name ?? "—"} ${time}`}
                        className={cn(
                          "w-full rounded px-0.5 py-0.5 text-center",
                          col.bg, col.text,
                          "border"
                        )}
                      >
                        <div className="text-[0.5rem] font-semibold leading-tight truncate">{label}</div>
                        {time && (
                          <div className="text-[0.4375rem] opacity-80 leading-tight truncate">{time}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return noWrapper
    ? inner
    : <div className="rounded-2xl border border-border bg-card overflow-x-auto">{inner}</div>;
}
