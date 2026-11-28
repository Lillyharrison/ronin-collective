import { afterEach, expect, it, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import type { MaintenanceIssue } from "@/hooks/useMaintenanceIssues";
const m = vi.hoisted(() => ({ texts: [] as string[], tables: [] as any[], docs: [] as any[] }));
vi.mock("jspdf", async importOriginal => {
  const actual = await importOriginal<typeof import("jspdf")>();
  return { default: function(options: any) {
    const doc = new actual.default(options);
    const original = doc.text.bind(doc);
    doc.text = ((text: any, ...args: any[]) => { m.texts.push(...(Array.isArray(text) ? text : [text])); return (original as any)(text, ...args); }) as any;
    doc.save = (() => { m.docs.push(doc); return doc; }) as any;
    return doc;
  } };
});
vi.mock("jspdf-autotable", async importOriginal => {
  const actual = await importOriginal<typeof import("jspdf-autotable")>();
  return { default: (doc: any, options: any) => { m.tables.push(options); return actual.default(doc, options); } };
});
import { exportRepairsPDF } from "./repairsExportPDF";
afterEach(() => { m.texts = []; m.tables = []; m.docs = []; vi.unstubAllGlobals(); });
const issue = { id: "one", title: "Leaking tap", description: "Original description", progress_note: "Replacement fitted", progress_note_at: "2026-11-27T12:00:00Z", progress_note_by_name: "Drew Smith", reporter_name: "Carmen Hernandez", property_name: "Moreno", category: "Plumbing", priority: "medium", status: "reported", created_at: "2026-11-20T00:00:00Z", updated_at: "2026-11-28T00:00:00Z" } as MaintenanceIssue;
function fonts() {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const file = readFileSync(`src/assets/fonts/${url.includes("SemiBold") ? "Inter-SemiBold.ttf" : "Inter-Regular.ttf"}`);
    return { ok: true, arrayBuffer: async () => file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) };
  }));
}
it("exports reporter and progress in the table even with Notes off", async () => {
  fonts();
  expect(await exportRepairsPDF({ issues: [issue], viewMode: "list", includeNotes: false, sinceTimestamp: "2026-11-26T00:00:00Z", filters: {} })).toBe(true);
  const table = m.tables[0];
  expect(table.body[0]).toContain("Carmen");
  expect(table.body[0][0]).toBe("[UPD] Leaking tap");
  expect(table.body[1][0].content).toBe("Update 27 Nov, Drew: Replacement fitted");
  expect(table.body).toHaveLength(2);
  expect(Object.values(table.columnStyles).reduce((sum: number, col: any) => sum + col.cellWidth, 0)).toBe(277);
  const titleCell = { section: "body", row: { index: 0 }, column: { index: 0 }, cell: { styles: {} as any } };
  table.didParseCell(titleCell);
  expect(titleCell.cell.styles.fillColor).toBeUndefined();
  expect(table.body[1][0].styles.fillColor).toEqual([255, 247, 219]);
  expect(m.texts.join(" ")).not.toContain("Original description");
  writeFileSync("/tmp/repairs-table-check.pdf", Buffer.from(m.docs[0].output("arraybuffer")));
});
it("exports reporter, progress before description, and card descriptions as before", async () => {
  fonts();
  expect(await exportRepairsPDF({ issues: [issue], viewMode: "tile", sinceTimestamp: "2026-11-26T00:00:00Z", filters: {} })).toBe(true);
  const text = m.texts.join(" ");
  expect(text).toContain("Reported by"); expect(text).toContain("Carmen");
  expect(text.indexOf("Update 27 Nov")).toBeLessThan(text.indexOf("Original description"));
  expect(text).toContain("UPDATED");
  writeFileSync("/tmp/repairs-cards-check.pdf", Buffer.from(m.docs[0].output("arraybuffer")));
});
it("keeps Notes optional and highlights no unrelated edit", async () => {
  fonts();
  await exportRepairsPDF({ issues: [{ ...issue, progress_note_at: null }], viewMode: "list", includeNotes: true, sinceTimestamp: "2026-11-26T00:00:00Z", filters: {} });
  expect(m.tables[0].body[0][0]).toBe("Leaking tap");
  expect(m.tables[0].body[2][0].content).toBe("Notes: Original description");
  expect(m.texts.join(" ")).toContain("No changes since last family report");
});
it("returns false on export failure so no new baseline can be marked", async () => {
  fonts();
  vi.spyOn(console, "error").mockImplementation(() => {});
  // Failure after fonts loaded exercises the export error path.
  const bad = { ...issue, created_at: "invalid" };
  expect(await exportRepairsPDF({ issues: [bad], viewMode: "list", filters: {} })).toBe(false);
  vi.restoreAllMocks();
});
