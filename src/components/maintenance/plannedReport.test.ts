import { describe, expect, it } from "vitest";
import { calendarMarks, classifyPlanned, rangeMonths } from "./plannedReport";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";

const base: PlannedMaintenanceEntry = {
  id: "x", title: "Boiler", description: null, vendor_id: null, property_id: "h1", assigned_to: null,
  date_type: "specific", scheduled_date: null, scheduled_end_date: null, scheduled_time: null, scheduled_month: null, scheduled_year: null,
  reminder_days: 7, recurrence_months: null, status: "to_be_booked", last_service_date: null, calendar_event_id: null,
  created_by: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const e = (p: Partial<PlannedMaintenanceEntry>) => ({ ...base, id: Math.random().toString(), ...p });
const range = { from: "2026-10-29", to: "2026-12-28" };
const today = "2026-11-28";
const blocks = (x: PlannedMaintenanceEntry) => classifyPlanned([x], range, today).rows.map(r => r.block);

describe("classifyPlanned", () => {
  it("specific date before today is overdue, today is not", () => {
    expect(blocks(e({ scheduled_date: "2026-11-27" }))).toEqual(["overdue"]);
    expect(blocks(e({ scheduled_date: "2026-11-28", status: "booked" }))).toEqual(["booked"]);
  });
  it("month estimate is overdue only when the whole month has passed", () => {
    expect(blocks(e({ date_type: "month_only", scheduled_month: 11, scheduled_year: 2026 }))).toEqual(["to_book"]);
    expect(blocks(e({ date_type: "month_only", scheduled_month: 10, scheduled_year: 2026 }))).toEqual(["overdue"]);
  });
  it("month estimate overlapping the range edge counts as in range", () => {
    expect(blocks(e({ date_type: "month_only", scheduled_month: 12, scheduled_year: 2026 }))).toEqual(["to_book"]);
    expect(blocks(e({ date_type: "month_only", scheduled_month: 1, scheduled_year: 2027 }))).toEqual([]);
  });
  it("range edges are inclusive for booked dates", () => {
    expect(blocks(e({ scheduled_date: "2026-12-28", status: "booked" }))).toEqual(["booked"]);
    expect(blocks(e({ scheduled_date: "2026-12-29", status: "booked" }))).toEqual([]);
  });
  it("regular services are listed separately, never overdue or counted", () => {
    const r = classifyPlanned([e({ recurrence_months: -1, scheduled_date: "2026-01-01" })], range, today);
    expect(r.rows).toEqual([]); expect(r.regular).toHaveLength(1);
    expect(r.counts).toEqual({ overdue: 0, booked: 0, to_book: 0, done: 0 });
  });
  it("rolled-forward completed entry is Done and Still to book", () => {
    expect(blocks(e({ status: "completed", recurrence_months: 12, last_service_date: "2026-11-02", date_type: "month_only", scheduled_month: 12, scheduled_year: 2026 })))
      .toEqual(["done", "to_book"]);
    expect(blocks(e({ status: "completed", recurrence_months: 12, last_service_date: "2026-11-02", date_type: "month_only", scheduled_month: 11, scheduled_year: 2027 })))
      .toEqual(["done"]);
  });
  it("non-recurring completed without last service uses updated_at", () => {
    expect(blocks(e({ status: "completed", scheduled_date: "2026-11-01", updated_at: "2026-11-10T12:00:00Z" }))).toEqual(["done"]);
  });
  it("excludes cancelled and dateless entries", () => {
    expect(classifyPlanned([e({ status: "cancelled", scheduled_date: "2026-11-30" }), e({})], range, today).rows).toEqual([]);
  });
  it("vendor arranging counts as still to book", () => {
    expect(blocks(e({ status: "initiated_by_vendor", scheduled_date: "2026-12-05" }))).toEqual(["to_book"]);
  });
});

describe("calendar", () => {
  it("marks planned spans and open repairs, not month estimates", () => {
    const marks = calendarMarks([
      e({ scheduled_date: "2026-12-27", scheduled_end_date: "2026-12-30", status: "booked" }),
      e({ date_type: "month_only", scheduled_month: 12, scheduled_year: 2026 }),
    ], [
      { id: "r", title: "Leak", property_id: "h1", scheduled_date: "2026-11-30", status: "scheduled" },
      { id: "s", title: "Done", property_id: "h1", scheduled_date: "2026-11-30", status: "resolved" },
    ], range, () => "H");
    expect(marks.map(m => `${m.day}:${m.kind}`)).toEqual(["2026-11-30:repair", "2026-12-27:planned", "2026-12-28:planned"]);
  });
  it("caps months at 3", () => {
    expect(rangeMonths({ from: "2026-10-29", to: "2027-02-01" })).toHaveLength(3);
  });
});
