// Family-ready Planned Maintenance report: A4 portrait cover (numbers + month grids) then one section per house.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { parseDateOnly, localDateKey } from "@/lib/calendarTime";
import { loadPdfFontData, installPdfFonts, PDF_FONT } from "./repairsExportPDF";
import { reportHouseColors, REPORT_STATUS_COLORS, calendarMarks, classifyPlanned, coverKeyRows, rangeMonths, trimHouse, type ReportBlock, type ReportRange, type ReportRow, type RepairVisit } from "./plannedReport";

type RGB = [number, number, number];
const GOLD: RGB = [161, 98, 7];
const INK: RGB = [17, 24, 39];
const MUTED: RGB = [100, 116, 139];
const BLOCK_COLOR = REPORT_STATUS_COLORS;

export interface PlannedReportContext {
  entries: PlannedMaintenanceEntry[];
  repairs: RepairVisit[];
  range: ReportRange;
  houses: { id: string | null; name: string }[];
  language?: "en" | "es";
  showRepairVisits?: boolean;
  colorHouses?: { name: string }[];
}

const T = {
  en: { title: "Planned Maintenance", houses: "Houses", generated: "Generated", done: "Recently completed", booked: "Booked", to_book: "To be booked", overdue: "Overdue",
    repair: "Repair visit", date: "Date", house: "House", what: "What", when: "When", status: "Status", last: "Last done",
    regular: "Regular services", weekly: "weekly", monthly: "monthly", est: "est.", to: "to", none: "No visits with an exact day in this range.",
    s: { future: "Future", to_be_booked: "To be booked", booked: "Booked", initiated_by_vendor: "Vendor arranging", recurring: "Recurring", as_needed: "As needed", completed: "Recently completed", cancelled: "Cancelled" },
    next: "Next due" },
  es: { title: "Mantenimiento planificado", houses: "Casas", generated: "Generado", done: "Completado recientemente", booked: "Reservado", to_book: "Por reservar", overdue: "Atrasado",
    repair: "Visita de reparación", date: "Fecha", house: "Casa", what: "Qué", when: "Cuándo", status: "Estado", last: "Última vez",
    regular: "Servicios regulares", weekly: "semanal", monthly: "mensual", est: "aprox.", to: "al", none: "No hay visitas con día exacto en este periodo.",
    s: { future: "Futuro", to_be_booked: "Por reservar", booked: "Reservado", initiated_by_vendor: "Lo organiza el proveedor", recurring: "Recurrente", as_needed: "Según necesidad", completed: "Completado recientemente", cancelled: "Cancelado" },
    next: "Próximo" },
};

export async function exportPlannedReportPDF(ctx: PlannedReportContext): Promise<void> {
  const lang = ctx.language === "es" ? "es" : "en";
  const t = T[lang];
  const locale = lang === "es" ? es : undefined;
  const fmt = (k: string, p = "d MMM yyyy") => { const d = parseDateOnly(k); return d ? format(d, p, { locale }) : "-"; };
  const today = localDateKey(new Date());
  const report = classifyPlanned(ctx.entries, ctx.range, today);
  const houseName = (id: string | null) => trimHouse(ctx.houses.find(h => h.id === id)?.name) || "-";
  const marks = calendarMarks(ctx.entries, ctx.repairs, ctx.range, houseName, ctx.showRepairVisits !== false);
  const keyRows = coverKeyRows(marks);
  const colors = reportHouseColors(ctx.colorHouses ?? ctx.houses);
  const houseColor = (name: string): RGB => colors.get(trimHouse(name)) ?? GOLD;

  const fonts = await loadPdfFontData();
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  installPdfFonts(doc, fonts);
  const W = 210, M = 14;
  const setColor = (c: RGB) => doc.setTextColor(c[0], c[1], c[2]);

  // ── Cover ──
  doc.setFont(PDF_FONT, "bold"); doc.setFontSize(22); setColor(INK);
  doc.text(t.title, M, 24);
  doc.setFont(PDF_FONT, "normal"); doc.setFontSize(11); setColor(MUTED);
  doc.text(`${fmt(ctx.range.from)} ${t.to} ${fmt(ctx.range.to)}`, M, 32);
  doc.text(`${t.houses}:`, M, 40);
  let y = 44, chipX = M, rowHeight = 0;
  doc.setFontSize(9);
  for (const house of ctx.houses) {
    const name = trimHouse(house.name);
    const lines: string[] = doc.splitTextToSize(name, W - 2 * M - 12);
    const width = Math.min(W - 2 * M, Math.max(...lines.map(line => doc.getTextWidth(line))) + 12);
    const height = Math.max(8, lines.length * 4 + 4);
    if (chipX + width > W - M) { y += rowHeight + 3; chipX = M; rowHeight = 0; }
    const c = houseColor(name);
    doc.setDrawColor(...c); doc.setFillColor(250, 250, 250);
    doc.roundedRect(chipX, y, width, height, 2, 2, "FD");
    doc.setFillColor(...c); doc.circle(chipX + 3, y + 4, 1, "F");
    setColor(INK); doc.text(lines, chipX + 6, y + 5);
    chipX += width + 3; rowHeight = Math.max(rowHeight, height);
  }
  y += rowHeight + 7;
  doc.setFontSize(11); setColor(MUTED);
  doc.text(`${t.generated}: ${format(new Date(), "d MMM yyyy, HH:mm", { locale })}`, M, y);
  y += 8;

  const stats: [ReportBlock, string][] = [["done", t.done], ["booked", t.booked], ["to_book", t.to_book], ["overdue", t.overdue]];
  const boxW = (W - 2 * M - 9) / 4;
  stats.forEach(([k, label], i) => {
    const x = M + i * (boxW + 3);
    doc.setDrawColor(...BLOCK_COLOR[k]); doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, y, boxW, 22, 2, 2, "FD");
    doc.setFont(PDF_FONT, "bold"); doc.setFontSize(18); setColor(BLOCK_COLOR[k]);
    doc.text(String(report.counts[k]), x + boxW / 2, y + 11, { align: "center" });
    doc.setFont(PDF_FONT, "normal"); doc.setFontSize(9); setColor(BLOCK_COLOR[k]);
    const labelSize = Math.min(9, 9 * (boxW - 4) / doc.getTextWidth(label));
    doc.setFontSize(labelSize);
    doc.text(label, x + boxW / 2, y + 18, { align: "center" });
  });
  y += 30;

  // Month grids
  const months = rangeMonths(ctx.range);
  const gridW = (W - 2 * M - 6 * (months.length - 1)) / Math.max(months.length, 1);
  const cell = Math.min(gridW / 7, 9);

  let gridBottom = y;
  months.forEach(({ year, month }, i) => {
    const x0 = M + i * (gridW + 6);
    doc.setFont(PDF_FONT, "bold"); doc.setFontSize(10); setColor(INK);
    doc.text(format(new Date(year, month - 1, 1), "MMMM yyyy", { locale }), x0, y);
    doc.setFont(PDF_FONT, "normal"); doc.setFontSize(7); setColor(MUTED);
    const heads = lang === "es" ? ["L", "M", "X", "J", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"];
    heads.forEach((h, c) => doc.text(h, x0 + c * cell + cell / 2, y + 5, { align: "center" }));
    const first = (new Date(year, month - 1, 1).getDay() + 6) % 7;
    const days = new Date(year, month, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const slot = first + d - 1;
      const cx = x0 + (slot % 7) * cell + cell / 2;
      const cy = y + 9 + Math.floor(slot / 7) * cell + cell / 2 - 1;
      const k = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const inRange = k >= ctx.range.from && k <= ctx.range.to;
      // Keep the date readable, with distinct side-by-side house/kind marks below it.
      const dayMarks = [...new Map(marks.filter(m => m.day === k).map(m => [`${m.house}:${m.kind}`, m])).values()];
      const columns = Math.min(dayMarks.length, 4);
      dayMarks.forEach((mark, index) => {
        const c = houseColor(mark.house);
        const markW = (cell - 1) / Math.max(columns, 1);
        const mx = cx - cell / 2 + 0.5 + (index % 4) * markW;
        const my = cy + 1.5 + Math.floor(index / 4) * 1.3;
        doc.setFillColor(...c); doc.setDrawColor(...c); doc.setLineWidth(0.25);
        doc.rect(mx + 0.15, my, markW - 0.3, 1, mark.kind === "planned" ? "F" : "S");
      });
      doc.setFontSize(7.5);
      setColor(inRange ? INK : [203, 213, 225]);
      doc.text(String(d), cx, cy + 0.5, { align: "center" });
      gridBottom = Math.max(gridBottom, cy + cell / 2);
    }
  });
  y = gridBottom + 5;
  if (ctx.showRepairVisits !== false) {
    doc.setFontSize(8); setColor(MUTED);
    doc.setDrawColor(...GOLD); doc.circle(M + 2, y, 1.6, "S"); doc.text(t.repair, M + 5, y + 1);
    y += 6;
  }

  if (keyRows.length) {
    autoTable(doc, {
      startY: y, margin: { left: M, right: M },
      head: [[t.date, t.house, t.what]],
      body: keyRows.map(row => [row.from === row.until ? fmt(row.from, "EEE d MMM") : `${fmt(row.from, "EEE d MMM")} ${t.to} ${fmt(row.until, "EEE d MMM")}`, row.house, `${row.what}${row.kind === "repair" ? ` (${t.repair.toLowerCase()})` : ""}`]),
      styles: { font: PDF_FONT, fontSize: 8, cellPadding: 1.5, textColor: INK, overflow: "linebreak" },
      headStyles: { fillColor: [248, 250, 252], textColor: MUTED, fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 42 }, 1: { cellWidth: 40, cellPadding: { left: 5, right: 1.5, top: 1.5, bottom: 1.5 } } },
      didDrawCell: data => {
        if (data.section !== "body" || data.column.index !== 1) return;
        const row = keyRows[data.row.index];
        if (!row) return;
        doc.setFillColor(...houseColor(row.house));
        doc.circle(data.cell.x + 2.5, data.cell.y + 3, 1, "F");
      },
    });
  } else {
    doc.setFontSize(9); doc.text(t.none, M, y + 2);
  }

  // ── House sections ──
  const statusLabel = (r: ReportRow) => r.block === "done" ? t.s.completed : r.entry.status === "completed" ? t.next : t.s[r.entry.status];
  const whenLabel = (r: ReportRow) => r.isMonthEstimate ? `${fmt(r.whenKey, "MMM yyyy")} (${t.est})`
    : r.whenEndKey ? `${fmt(r.whenKey, "d MMM")} ${t.to} ${fmt(r.whenEndKey)}` : fmt(r.whenKey);
  const order: ReportBlock[] = ["overdue", "done", "booked", "to_book"];
  const blockTitle: Record<ReportBlock, string> = { overdue: t.overdue, booked: t.booked, to_book: t.to_book, done: t.done };

  doc.addPage();
  y = 18;
  for (const house of ctx.houses) {
    const rows = report.rows.filter(r => r.entry.property_id === house.id);
    const regular = report.regular.filter(e => e.property_id === house.id);
    if (!rows.length && !regular.length) continue;
    if (y > 250) { doc.addPage(); y = 18; }
    doc.setFont(PDF_FONT, "bold"); doc.setFontSize(15); setColor(houseColor(house.name));
    const heading = doc.splitTextToSize(trimHouse(house.name), W - 2 * M);
    doc.text(heading, M, y);
    y += (heading.length - 1) * 6;
    doc.setDrawColor(...houseColor(house.name)); doc.setLineWidth(0.5); doc.line(M, y + 2, W - M, y + 2);
    y += 9;
    for (const block of order) {
      const list = rows.filter(r => r.block === block);
      if (!list.length) continue;
      const c = BLOCK_COLOR[block];
      doc.setFont(PDF_FONT, "bold"); doc.setFontSize(11); setColor(c);
      doc.text(`${blockTitle[block]} (${list.length})`, M, y);
      autoTable(doc, {
        startY: y + 2, margin: { left: M, right: M },
        head: [[t.what, t.when, t.status, t.last]],
        body: list.map(r => [r.entry.title, whenLabel(r), statusLabel(r), r.entry.last_service_date ? fmt(r.entry.last_service_date) : "-"]),
        styles: { font: PDF_FONT, fontSize: 9, cellPadding: 2, textColor: INK, overflow: "linebreak" },
        headStyles: { fillColor: block === "overdue" ? c : [248, 250, 252], textColor: block === "overdue" ? [255, 255, 255] : MUTED, fontStyle: "bold" },
        bodyStyles: block === "overdue" ? { fillColor: [254, 242, 242] } : {},
        columnStyles: { 0: { cellWidth: 78 }, 1: { cellWidth: 40 }, 2: { cellWidth: 34 }, 3: { cellWidth: 30 } },
      });
      y = ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY) + 7;
    }
    if (regular.length) {
      doc.setFont(PDF_FONT, "normal"); doc.setFontSize(9); setColor(MUTED);
      const text = `${t.regular}: ${regular.map(e => `${e.title} (${e.recurrence_months === -1 ? t.weekly : t.monthly})`).join(", ")}`;
      const lines = doc.splitTextToSize(text, W - 2 * M);
      if (y + lines.length * 4.5 > 285) { doc.addPage(); y = 18; }
      doc.text(lines, M, y);
      y += lines.length * 4.5 + 4;
    }
    y += 6;
  }

  doc.save(`planned-maintenance-report-${today}.pdf`);
}
