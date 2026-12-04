import { describe, it, expect, vi } from "vitest";
vi.mock("./api", () => ({ db: {}, result: vi.fn() }));
import { buildWorkbook, fileName } from "./excel";
import type { Timesheet } from "./logic";
import ExcelJS from "exceljs";
import { formatWorkbook } from "./excelFormatting";
const sheet = {
  payee_name: "Mercy",
  period_start: "2026-10-01",
  version: 2,
  hourly_rate: 20,
  currency: "USD",
  rounding_minutes: 15,
  total_hours: 8.25,
  total_amount: 170,
  lines: [
    {
      kind: "visit",
      date: "2026-10-01",
      time_text: "8:07am - 4:20pm",
      hours: 8.25,
      rate: 20,
      amount: 165,
      notes: "Weekly visit",
    },
    { kind: "expense", date: "2026-10-02", description: "Taxi", amount: 10 },
    { kind: "adjustment", date: null, description: "Correction", amount: -5 },
  ],
  ssn: "DO NOT EXPORT",
  address: "DO NOT EXPORT",
} as unknown as Timesheet;
describe("Lilly timesheet Excel", () => {
  it("restyles a saved workbook repeatedly without changing its snapshot or formulas", async () => {
    const original = buildWorkbook(sheet, "Name");
    const saved = new ExcelJS.Workbook();
    await saved.xlsx.load(await original.xlsx.writeBuffer());
    const values = saved.getWorksheet("Time sheet")?.getSheetValues();
    formatWorkbook(saved, sheet.lines.length);
    formatWorkbook(saved, sheet.lines.length);
    expect(saved.getWorksheet("Time sheet")?.getSheetValues()).toEqual(values);
    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(await saved.xlsx.writeBuffer());
    expect(reloaded.getWorksheet("Time sheet")?.getCell("E7").value).toEqual({ formula: "SUBTOTAL(109,E4:E6)", result: 170 });
  });
  it("adds the early-issued date without changing snapshot rows or totals", async () => {
    const early = { ...sheet, period_start: "2026-11-01", period_end: "2026-11-30", issued_at: "2026-11-29T12:27:00Z" };
    const ws = buildWorkbook(early, "Name").getWorksheet("Time sheet");
    expect(ws?.getCell("A9").value).toBe("Issued early on Nov 29, 2026");
    expect(ws?.getCell("E7").value).toEqual({ formula: "SUBTOTAL(109,E4:E6)", result: 170 });
    const normal = buildWorkbook({ ...early, issued_at: "2026-12-01T12:00:00Z" }, "Name").getWorksheet("Time sheet");
    expect(normal?.getCell("A9").value).toBeNull();
  });
  it("preserves headings and real dates", () => {
    const ws = buildWorkbook(sheet, "Profile name").getWorksheet("Time sheet");
    expect(ws?.getCell("A1").value).toBe("Mercy");
    expect(ws?.getCell("A1").font.bold).toBe(true);
    expect(ws?.getCell("F3").value).toBe("Notes");
    expect(ws?.getCell("A4").value).toBeInstanceOf(Date);
    expect(ws?.getCell("A4").numFmt).toBe("mm-dd-yy");
  });
  it("stores formulas and cached amounts and subtotal", () => {
    const ws = buildWorkbook(sheet, "Profile name").getWorksheet("Time sheet");
    expect(ws?.getCell("E4").value).toEqual({ formula: "C4*D4", result: 165 });
    expect(ws?.getCell("C7").value).toEqual({
      formula: "SUBTOTAL(109,C4:C6)",
      result: 8.25,
    });
    expect(ws?.getCell("E7").value).toEqual({
      formula: "SUBTOTAL(109,E4:E6)",
      result: 170,
    });
    expect(ws?.getCell("B5").value).toBe("Expense: Taxi");
    expect(ws?.getCell("C5").value).toBeNull();
    expect(ws?.getCell("E6").value).toBe(-5);
  });
  it("has correction, rounding, currency and safe name only", async () => {
    const book = buildWorkbook(sheet, "Profile name");
    const ws = book.getWorksheet("Time sheet");
    expect(ws?.getCell("A2").value).toContain(
      "Corrected version 2 (replaces version 1)",
    );
    expect(ws?.getCell("A8").value).toBe(
      "Hours rounded to the nearest 15 minutes.",
    );
    expect(ws?.getCell("E4").numFmt).toContain("$");
    expect(fileName(sheet, "Profile name")).toBe(
      "Mercy timesheet 2026-10 v2.xlsx",
    );
    expect(JSON.stringify(book.model)).not.toContain("DO NOT EXPORT");
    const bytes = await book.xlsx.writeBuffer();
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });
  it.each([
    ["EUR", "€"],
    ["GBP", "£"],
  ])("uses %s accounting symbol", (currency, symbol) =>
    expect(
      buildWorkbook({ ...sheet, currency }, "name")
        .getWorksheet("Time sheet")
        ?.getCell("E4").numFmt,
    ).toContain(symbol),
  );
});
