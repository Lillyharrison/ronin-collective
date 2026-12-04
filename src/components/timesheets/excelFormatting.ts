import type ExcelJS from "exceljs";
import theme from "@/index.css?raw";

// Excel needs fixed ARGB colours rather than CSS values or the viewer's dark theme.
function colour(role: string) {
  const match = theme.match(new RegExp(`--timesheet-document-${role}:\\s*#([0-9a-f]{6})`, "i"));
  if (!match) throw new Error(`Missing timesheet document colour: ${role}`);
  return `FF${match[1].toUpperCase()}`;
}

const palette = {
  ink: colour("ink"), paper: colour("paper"), stripe: colour("stripe"),
  gold: colour("gold"), grid: colour("grid"), muted: colour("muted"),
};
const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

/** Presentation only: never changes snapshot values, formulas or stored files. */
export function formatWorkbook(book: ExcelJS.Workbook, lineCount: number) {
  const ws = book.getWorksheet("Time sheet");
  if (!ws) return book;
  const totalRow = lineCount + 4;
  const widths = [15, 32, 12, 15, 18, 46];
  widths.forEach((width, i) => { ws.getColumn(i + 1).width = width; });
  book.creator = "Ronin Collective";
  ws.views = [{ state: "frozen", ySplit: 3, showGridLines: false }];
  ws.pageSetup = {
    paperSize: 9, orientation: "landscape", fitToPage: true,
    fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
    printTitlesRow: "1:3", printArea: `A1:F${ws.rowCount}`,
    margins: { left: 0.3, right: 0.3, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
  };
  ws.headerFooter = { oddHeader: "&RRONIN COLLECTIVE", oddFooter: "&LRonin Collective | Timesheet&RPage &P of &N" };
  ws.eachRow({ includeEmpty: true }, (row, number) => {
    // Loaded Excel styles can share references across unrelated cells. Detach first.
    for (let col = 1; col <= 6; col++) {
      const cell = row.getCell(col);
      cell.style = { numFmt: cell.numFmt };
    }
    row.font = { name: "Arial", size: 11, color: { argb: palette.ink } };
    row.alignment = { vertical: "middle", wrapText: true };
    if (number >= 4 && number < totalRow) {
      let lines = 1;
      for (let col = 1; col <= 6; col++) {
        const cell = row.getCell(col);
        cell.fill = fill(number % 2 === 0 ? palette.paper : palette.stripe);
        cell.border = {
          top: { style: "thin", color: { argb: palette.grid } },
          bottom: { style: "thin", color: { argb: palette.grid } },
          left: { style: "thin", color: { argb: palette.grid } },
          right: { style: "thin", color: { argb: palette.grid } },
        };
        cell.alignment = { vertical: "middle", wrapText: true, horizontal: col >= 3 && col <= 5 ? "right" : "left", indent: 1 };
        if (typeof cell.value === "string") {
          lines = Math.max(lines, ...cell.value.split("\n").map(text => Math.ceil(text.length / Math.max(1, widths[col - 1] - 4))));
        }
      }
      row.height = Math.max(30, lines * 16 + 12);
      if (!row.getCell(3).numFmt?.includes('" h"')) row.getCell(3).numFmt = "0.00";
    }
  });
  if (!ws.getCell("A1").isMerged) ws.mergeCells("A1:F1");
  ws.getRow(1).height = 42;
  ws.getCell("A1").fill = fill(palette.ink);
  ws.getCell("A1").font = { name: "Georgia", size: 22, bold: true, color: { argb: palette.gold } };
  ws.getCell("A1").alignment = { vertical: "middle", indent: 1 };
  if (!ws.getCell("A2").isMerged) ws.mergeCells("A2:F2");
  ws.getRow(2).height = 36;
  ws.getCell("A2").fill = fill(palette.stripe);
  ws.getCell("A2").alignment = { vertical: "middle", wrapText: true, indent: 1 };
  ws.getCell("A2").border = { bottom: { style: "medium", color: { argb: palette.gold } } };
  ws.getRow(3).height = 30;
  for (let col = 1; col <= 6; col++) {
    const cell = ws.getCell(3, col);
    cell.fill = fill(palette.ink);
    cell.font = { name: "Arial", size: 11, bold: true, color: { argb: palette.paper } };
    cell.alignment = { vertical: "middle", horizontal: col >= 3 && col <= 5 ? "right" : "left", indent: 1 };
    cell.border = { bottom: { style: "medium", color: { argb: palette.gold } } };
    const total = ws.getCell(totalRow, col);
    total.fill = fill(palette.gold);
    total.font = { name: "Arial", size: 12, bold: true, color: { argb: palette.ink } };
    total.alignment = { vertical: "middle", horizontal: col >= 3 && col <= 5 ? "right" : "left", indent: 1 };
    total.border = { top: { style: "medium", color: { argb: palette.ink } } };
  }
  ws.getRow(totalRow).height = 34;
  ws.getCell(totalRow, 3).numFmt = "0.00";
  if (!ws.getCell(totalRow + 1, 1).isMerged) ws.mergeCells(totalRow + 1, 1, totalRow + 1, 6);
  ws.getRow(totalRow + 1).height = 32;
  ws.getCell(totalRow + 1, 1).font = { name: "Arial", size: 10, italic: true, color: { argb: palette.muted } };
  for (let r = totalRow + 2; r <= ws.rowCount; r++) {
    ws.getRow(r).height = 28;
  }
  // Loaded merged cells retain separate styles; synchronize them with their master.
  for (const r of [1, 2, totalRow + 1]) {
    for (let col = 2; col <= 6; col++) ws.getCell(r, col).style = ws.getCell(r, 1).style;
  }
  return book;
}