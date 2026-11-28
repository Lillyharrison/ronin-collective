// Pure classification for the family Planned Maintenance report (PDF + its download pop-up).
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { localDateKey } from "@/lib/calendarTime";

export interface ReportRange { from: string; to: string } // YYYY-MM-DD, inclusive
export type ReportBlock = "overdue" | "booked" | "to_book" | "done";
export interface ReportRow {
  entry: PlannedMaintenanceEntry;
  block: ReportBlock;
  /** Date key used for "When" and sorting (completion date for Recently completed, target start otherwise). */
  whenKey: string;
  whenEndKey: string | null;
  isMonthEstimate: boolean;
}
export interface PlannedReport {
  rows: ReportRow[];
  regular: PlannedMaintenanceEntry[];
  counts: Record<ReportBlock, number>;
}

const TO_BOOK = new Set(["to_be_booked", "initiated_by_vendor", "as_needed", "future", "recurring"]);
const pad = (n: number) => String(n).padStart(2, "0");
const key = (v: string | null | undefined) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

export function isRegularService(e: PlannedMaintenanceEntry) {
  return e.recurrence_months === -1 || e.recurrence_months === -2;
}

export function monthBounds(year: number, month: number) {
  const last = new Date(year, month, 0).getDate();
  return { start: `${year}-${pad(month)}-01`, end: `${year}-${pad(month)}-${pad(last)}` };
}

/** Target window of an entry: a specific day/span, or the whole estimated month. */
export function targetWindow(e: PlannedMaintenanceEntry): { start: string; end: string; month: boolean } | null {
  if (e.date_type === "specific") {
    const start = key(e.scheduled_date);
    if (!start) return null;
    const end = key(e.scheduled_end_date);
    return { start, end: end && end > start ? end : start, month: false };
  }
  if (e.date_type === "month_only" && e.scheduled_month && e.scheduled_year) {
    return { ...monthBounds(e.scheduled_year, e.scheduled_month), month: true };
  }
  return null;
}

function doneKey(e: PlannedMaintenanceEntry): string | null {
  const last = key(e.last_service_date);
  if (last) return last;
  const recurring = (e.recurrence_months ?? 0) > 0;
  if (e.status === "completed" && !recurring && e.updated_at) return localDateKey(new Date(e.updated_at));
  return null;
}

const overlaps = (s: string, e: string, r: ReportRange) => s <= r.to && e >= r.from;

export function classifyPlanned(entries: PlannedMaintenanceEntry[], range: ReportRange, todayKey: string): PlannedReport {
  const rows: ReportRow[] = [];
  const regular: PlannedMaintenanceEntry[] = [];
  for (const e of entries) {
    if (e.status === "cancelled") continue;
    const target = targetWindow(e);
    const done = doneKey(e);
    if (!target && !done) continue; // no date at all
    if (isRegularService(e)) { regular.push(e); continue; }
    if (done && done >= range.from && done <= range.to) {
      rows.push({ entry: e, block: "done", whenKey: done, whenEndKey: null, isMonthEstimate: false });
    }
    if (!target) continue;
    const base = { entry: e, whenKey: target.start, whenEndKey: target.end !== target.start ? target.end : null, isMonthEstimate: target.month };
    if (e.status === "completed") {
      // Rolled-forward recurring entry: next est. month to book.
      if ((e.recurrence_months ?? 0) > 0 && overlaps(target.start, target.end, range)) rows.push({ ...base, block: "to_book" });
      continue;
    }
    if (target.end < todayKey) { rows.push({ ...base, block: "overdue" }); continue; }
    if (!overlaps(target.start, target.end, range)) continue;
    if (e.status === "booked" && !target.month) rows.push({ ...base, block: "booked" });
    else if (TO_BOOK.has(e.status) || e.status === "booked") rows.push({ ...base, block: "to_book" });
  }
  rows.sort((a, b) => a.whenKey.localeCompare(b.whenKey) || a.entry.title.localeCompare(b.entry.title));
  const counts = { overdue: 0, booked: 0, to_book: 0, done: 0 };
  for (const r of rows) counts[r.block]++;
  return { rows, regular, counts };
}

export interface RepairVisit { id: string; title: string; property_id: string | null; scheduled_date: string | null; status: string; is_archived?: boolean | null }
export interface CalendarMark { day: string; kind: "planned" | "repair"; house: string; what: string }

/** Grid marks: exact-day planned visits (spans expanded) and open scheduled repair visits, clipped to range. */
export function calendarMarks(
  entries: PlannedMaintenanceEntry[], repairs: RepairVisit[], range: ReportRange, houseName: (id: string | null) => string, showRepairs = true,
): CalendarMark[] {
  const marks: CalendarMark[] = [];
  for (const e of entries) {
    if (e.status === "cancelled" || isRegularService(e)) continue;
    const t = targetWindow(e);
    if (!t || t.month || !overlaps(t.start, t.end, range)) continue;
    for (const day of daysBetween(t.start > range.from ? t.start : range.from, t.end < range.to ? t.end : range.to)) {
      marks.push({ day, kind: "planned", house: houseName(e.property_id), what: e.title });
    }
  }
  for (const r of showRepairs ? repairs : []) {
    const day = key(r.scheduled_date);
    if (!day || r.status === "resolved" || r.status === "archived" || r.is_archived) continue;
    if (day < range.from || day > range.to) continue;
    marks.push({ day, kind: "repair", house: houseName(r.property_id), what: r.title });
  }
  return marks.sort((a, b) => a.day.localeCompare(b.day) || a.house.localeCompare(b.house));
}

export interface CoverKeyRow {
  from: string;
  until: string;
  house: string;
  what: string;
  kind: CalendarMark["kind"];
}

const nextDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(year, month - 1, date);
  next.setDate(next.getDate() + 1);
  return localDateKey(next);
};

/** One cover row per planned span; repair visits and non-consecutive items stay separate. */
export function coverKeyRows(marks: CalendarMark[]): CoverKeyRow[] {
  const rows: CoverKeyRow[] = [];
  const latest = new Map<string, CoverKeyRow>();
  for (const mark of marks) {
    const itemKey = `${mark.kind}\0${mark.house}\0${mark.what}`;
    const previous = latest.get(itemKey);
    if (mark.kind === "planned" && previous && nextDay(previous.until) === mark.day) {
      previous.until = mark.day;
      continue;
    }
    const row: CoverKeyRow = { from: mark.day, until: mark.day, house: mark.house, what: mark.what, kind: mark.kind };
    rows.push(row);
    latest.set(itemKey, row);
  }
  return rows.sort((a, b) => a.from.localeCompare(b.from) || a.house.localeCompare(b.house) || a.what.localeCompare(b.what) || a.kind.localeCompare(b.kind));
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const [y, m, d] = from.split("-").map(Number);
  for (let cur = new Date(y, m - 1, d); localDateKey(cur) <= to; cur.setDate(cur.getDate() + 1)) out.push(localDateKey(cur));
  return out;
}

/** Months (year, month 1-12) the range touches, capped at 3. */
export function rangeMonths(range: ReportRange): { year: number; month: number }[] {
  const [fy, fm] = range.from.split("-").map(Number);
  const [ty, tm] = range.to.split("-").map(Number);
  const out: { year: number; month: number }[] = [];
  for (let y = fy, m = fm; (y < ty || (y === ty && m <= tm)) && out.length < 3; m === 12 ? (y++, m = 1) : m++) out.push({ year: y, month: m });
  return out;
}

export function defaultRange(today = new Date()): ReportRange {
  const a = new Date(today); a.setDate(a.getDate() - 30);
  const b = new Date(today); b.setDate(b.getDate() + 30);
  return { from: localDateKey(a), to: localDateKey(b) };
}

export const trimHouse = (name: string | null | undefined) => (name ?? "").trim();

export interface ReportHouse { id: string | null; name: string; status?: string | null }
export const defaultReportHouseIds = (houses: ReportHouse[]) =>
  new Set(houses.filter(h => h.status !== "under_construction").map(h => h.id));

export type ReportRGB = [number, number, number];
// Muted house identifiers deliberately exclude status red, green and blue.
export const HOUSE_PALETTE: ReportRGB[] = [
  [143, 108, 38], [120, 85, 145], [161, 113, 69], [145, 93, 124], [112, 104, 76],
  [105, 85, 113], [151, 128, 63], [118, 101, 89], [143, 115, 143], [99, 96, 84],
];
export const REPORT_STATUS_COLORS: Record<ReportBlock, ReportRGB> = {
  overdue: [185, 28, 28], booked: [21, 112, 62], to_book: [30, 91, 170], done: [100, 100, 100],
};
export function reportHouseColors(houses: Pick<ReportHouse, "name">[]): Map<string, ReportRGB> {
  const names = [...new Set(houses.map(h => trimHouse(h.name)))].sort((a, b) => a.localeCompare(b, "en"));
  return new Map(names.map((name, i) => [name, HOUSE_PALETTE[i % HOUSE_PALETTE.length]]));
}
