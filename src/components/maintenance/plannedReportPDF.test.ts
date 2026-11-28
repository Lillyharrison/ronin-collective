import { afterEach, expect, it, vi } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
const m = vi.hoisted(() => ({ tables: [] as any[], docs: [] as any[], texts: [] as string[] }));
vi.mock("jspdf", async importOriginal => {
  const actual = await importOriginal<typeof import("jspdf")>();
  return { default: function(options: any) {
    const doc = new actual.default(options);
    const originalText = doc.text.bind(doc);
    doc.text = ((value: any, ...args: any[]) => {
      m.texts.push(...(Array.isArray(value) ? value : [value]));
      return originalText(value, ...args);
    }) as any;
    doc.save = (() => { m.docs.push(doc); return doc; }) as any;
    return doc;
  } };
});
vi.mock("jspdf-autotable", async importOriginal => {
  const actual = await importOriginal<typeof import("jspdf-autotable")>();
  return { default: (doc: any, options: any) => { m.tables.push(options); return actual.default(doc, options); } };
});
import { exportPlannedReportPDF } from "./plannedReportPDF";
afterEach(() => { m.tables = []; m.docs = []; m.texts = []; vi.unstubAllGlobals(); vi.useRealTimers(); });
const houses = ["Aman Residence", "Broadbeach #2", "Bristol", "Franklin", "Grosvenor", "Montana", "Moreno", "Rockingham", "Toyopa", "Wisconsin"].map((name, i) => ({ id: String(i), name }));
const entries = houses.map((h, i) => ({ id: `e${i}`, title: `Service for ${h.name}`, property_id: h.id, date_type: "specific", scheduled_date: i < 4 ? "2026-11-30" : "2026-12-05", status: "booked", recurrence_months: null } as PlannedMaintenanceEntry));
const context = {
  entries, houses, range: { from: "2026-10-29", to: "2026-12-28" },
  repairs: [{ id: "r", title: "Scheduled repair", property_id: "0", scheduled_date: "2026-11-30", status: "scheduled" }],
};
function fonts() {
 vi.stubGlobal("fetch", vi.fn(async (url: string) => {
  const file = readFileSync(`src/assets/fonts/${url.includes("SemiBold") ? "Inter-SemiBold.ttf" : "Inter-Regular.ttf"}`);
  return { ok: true, arrayBuffer: async () => file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) };
 }));
}
it.each([true, false])("PDF includes all planned key rows and repairs only when enabled: %s", async showRepairVisits => {
 fonts();
 await exportPlannedReportPDF({ ...context, showRepairVisits });
 const keyRows = m.tables[0].body as string[][];
 expect(keyRows.filter(row => row[2].startsWith("Service for"))).toHaveLength(10);
 expect(keyRows.filter(row => row[2].startsWith("Scheduled repair"))).toHaveLength(showRepairVisits ? 1 : 0);
 expect(keyRows.filter(row => row[0] === keyRows[0][0]).map(row => row[1])).toEqual(expect.arrayContaining(houses.slice(0, 4).map(h => h.name)));
 if (process.env.PLANNED_REPORT_SAMPLE_DIR) {
  mkdirSync(process.env.PLANNED_REPORT_SAMPLE_DIR, { recursive: true });
  writeFileSync(`${process.env.PLANNED_REPORT_SAMPLE_DIR}/repairs-${showRepairVisits}.pdf`, Buffer.from(m.docs[0].output("arraybuffer")));
 }
});

it("prints one from-and-until cover row for a consecutive planned span", async () => {
 fonts();
 await exportPlannedReportPDF({
  entries: [{ id: "span", title: "Master Bedroom Suede Cleaning & Sealing", property_id: "g", date_type: "specific", scheduled_date: "2026-11-24", scheduled_end_date: "2026-11-27", status: "booked", recurrence_months: null } as PlannedMaintenanceEntry],
  houses: [{ id: "g", name: "Grosvenor Penthouse" }], range: { from: "2026-11-24", to: "2026-11-27" }, repairs: [], showRepairVisits: false,
 });
 expect(m.tables[0].body).toEqual([["Tue 24 Nov to Fri 27 Nov", "Grosvenor Penthouse", "Master Bedroom Suede Cleaning & Sealing"]]);
 expect(m.texts).not.toContain("Planned visit");
 if (process.env.PLANNED_REPORT_SAMPLE_DIR) {
  mkdirSync(process.env.PLANNED_REPORT_SAMPLE_DIR, { recursive: true });
  writeFileSync(`${process.env.PLANNED_REPORT_SAMPLE_DIR}/span.pdf`, Buffer.from(m.docs[0].output("arraybuffer")));
 }
});

it("orders property groups as overdue, completed, booked, to be booked without a status column", async () => {
 vi.useFakeTimers();
 vi.setSystemTime(new Date("2026-11-28T12:00:00Z"));
 fonts();
 const statusEntries = [
  { id: "o", title: "Overdue item", scheduled_date: "2026-11-01", status: "booked" },
  { id: "d", title: "Completed item", scheduled_date: "2026-11-10", last_service_date: "2026-11-15", status: "completed" },
  { id: "b", title: "Booked item", scheduled_date: "2026-12-05", status: "booked" },
  { id: "t", title: "To book item", scheduled_date: "2026-12-06", status: "to_be_booked" },
 ].map(entry => ({ property_id: "h", date_type: "specific", recurrence_months: null, ...entry } as PlannedMaintenanceEntry));
 await exportPlannedReportPDF({ entries: statusEntries, houses: [{ id: "h", name: "House" }], range: { from: "2026-10-29", to: "2026-12-28" }, repairs: [] });
 const propertyTables = m.tables.slice(1);
 expect(propertyTables.map(table => table.head[0])).toEqual(Array.from({ length: 4 }, () => ["What", "When", "Last done"]));
 expect(propertyTables.map(table => table.body[0][0])).toEqual(["Overdue item", "Completed item", "Booked item", "To book item"]);
 expect(propertyTables[1].body[0][2]).toBe("15 Nov 2026");
 expect(propertyTables[0].body[0][2]).toBe("-");
 expect(propertyTables.flatMap(table => table.body.flat())).not.toContain("Booked");
 expect(m.texts).toEqual(expect.arrayContaining(["Recently completed", "Recently completed (1)", "To be booked", "To be booked (1)"]));
 if (process.env.PLANNED_REPORT_SAMPLE_DIR) {
  mkdirSync(process.env.PLANNED_REPORT_SAMPLE_DIR, { recursive: true });
  writeFileSync(`${process.env.PLANNED_REPORT_SAMPLE_DIR}/wording-order.pdf`, Buffer.from(m.docs[0].output("arraybuffer")));
 }
});
