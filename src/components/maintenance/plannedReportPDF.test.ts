import { afterEach, expect, it, vi } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
const m = vi.hoisted(() => ({ tables: [] as any[], docs: [] as any[] }));
vi.mock("jspdf", async importOriginal => {
  const actual = await importOriginal<typeof import("jspdf")>();
  return { default: function(options: any) {
    const doc = new actual.default(options);
    doc.save = (() => { m.docs.push(doc); return doc; }) as any;
    return doc;
  } };
});
vi.mock("jspdf-autotable", async importOriginal => {
  const actual = await importOriginal<typeof import("jspdf-autotable")>();
  return { default: (doc: any, options: any) => { m.tables.push(options); return actual.default(doc, options); } };
});
import { exportPlannedReportPDF } from "./plannedReportPDF";
afterEach(() => { m.tables = []; m.docs = []; vi.unstubAllGlobals(); });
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
