// Family-ready Planned Maintenance report: A4 portrait cover (numbers + month grids) then one section per house.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { parseDateOnly, localDateKey } from "@/lib/calendarTime";
import { loadPdfFontData, installPdfFonts, PDF_FONT } from "./repairsExportPDF";
import { calendarMarks, classifyPlanned, rangeMonths, trimHouse, type ReportBlock, type ReportRange, type ReportRow, type RepairVisit } from "./plannedReport";

type RGB = [number, number, number];
const GOLD: RGB = [161, 98, 7];
const INK: RGB = [17, 24, 39];
const MUTED: RGB = [100, 116, 139];
const BLOCK_COLOR: Record<ReportBlock, RGB> = { overdue: [185, 28, 28], booked: [154, 52, 18], to_book: [146, 64, 14], done: [6, 95, 70] };

export interface PlannedReportContext {
  entries: PlannedMaintenanceEntry[];
  repairs: RepairVisit[];
  range: ReportRange;
  houses: { id: string | null; name: string }[];
  language?: "en" | "es";
}

const T = {
  en: { title: "Planned Maintenance", houses: "Houses", generated: "Generated", done: "Done", booked: "Booked", to_book: "Still to book", overdue: "Overdue",
    key: "Planned visit", repair: "Repair visit", date: "Date", house: "House", what: "What", when: "When", status: "Status", last: "Last done",
    regular: "Regular services", weekly: "weekly", monthly: "monthly", est: "est.", to: "to", none: "No visits with an exact day in this range.",
    s: { future: "Future", to_be_booked: "To book", booked: "Booked", initiated_by_vendor: "Vendor arranging", recurring: "Recurring", as_needed: "As needed", completed: "Done", cancelled: "Cancelled" },
    next: "Next due" },
  es: { title: "Mantenimiento planificado", houses: "Casas", generated: "Generado", done: "Hecho", booked: "Reservado", to_book: "Por reservar", overdue: "Atrasado",
    key: "Visita planificada", repair: "Visita de reparación", date: "Fecha", house: "Casa", what: "Qué", when: "Cuándo", status: "Estado", last: "Última vez",
    regular: "Servicios regulares", weekly: "semanal", monthly: "mensual", est: "aprox.", to: "al", none: "No hay visitas con día exacto en este periodo.",
    s: { future: "Futuro", to_be_booked: "Por reservar", booked: "Reservado", initiated_by_vendor: "Lo organiza el proveedor", recurring: "Recurrente", as_needed: "Según necesidad", completed: "Hecho", cancelled: "Cancelado" },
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
  const marks = calendarMarks(ctx.entries, ctx.repairs, ctx.range, houseName);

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
  const housesLine = doc.splitTextToSize(`${t.houses}: ${ctx.houses.map(h => trimHouse(h.name)).join(", ")}`, W - 2 * M);
  doc.text(housesLine, M, 39);
  let y = 39 + housesLine.length * 5;
  doc.text(`${t.generated}: ${format(new Date(), "d MMM yyyy, HH:mm", { locale })}`, M, y);
  y += 8;

  const stats: [ReportBlock, string][] = [["done", t.done], ["booked", t.booked], ["to_book", t.to_book], ["overdue", t.overdue]];
  const boxW = (W - 2 * M - 9) / 4;
  stats.forEach(([k, label], i) => {
    const x = M + i * (boxW + 3);
    doc.setDrawColor(226, 232, 240); doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, y, boxW, 22, 2, 2, "FD");
    doc.setFont(PDF_FONT, "bold"); doc.setFontSize(18); setColor(BLOCK_COLOR[k]);
    doc.text(String(report.counts[k]), x + boxW / 2, y + 11, { align: "center" });
    doc.setFont(PDF_FONT, "normal"); doc.setFontSize(9); setColor(MUTED);
    doc.text(label, x + boxW / 2, y + 18, { align: "center" });
  });
  y += 30;

  // Month grids
  const months = rangeMonths(ctx.range);
  const gridW = (W - 2 * M - 6 * (months.length - 1)) / Math.max(months.length, 1);
  const cell = Math.min(gridW / 7, 9);
  const planned = new Set(marks.filter(m => m.kind === "planned").map(m => m.day));
  const repair = new Set(marks.filter(m => m.kind === "repair").map(m => m.day));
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
      const r = cell * 0.4;
      if (planned.has(k)) { doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]); doc.circle(cx, cy, r, "F"); }
      if (repair.has(k)) { doc.setDrawColor(INK[0], INK[1], INK[2]); doc.setLineWidth(0.4); doc.circle(cx, cy, planned.has(k) ? r + 0.6 : r, "S"); }
      doc.setFontSize(7.5);
      setColor(planned.has(k) ? [255, 255, 255] : inRange ? INK : [203, 213, 225]);
      doc.text(String(d), cx, cy + 1, { align: "center" });
      gridBottom = Math.max(gridBottom, cy + cell / 2);
    }
  });
  y = gridBottom + 5;
  // Legend
  doc.setFillColor(GOLD[0], GOLD[1], GOLD[2]); doc.circle(M + 2, y, 1.6, "F");
  doc.setFontSize(8); setColor(MUTED); doc.text(t.key, M + 5, y + 1);
  doc.setDrawColor(INK[0], INK[1], INK[2]); doc.circle(M + 42, y, 1.6, "S"); doc.text(t.repair, M + 45, y + 1);
  y += 6;

  if (marks.length) {
    autoTable(doc, {
      startY: y, margin: { left: M, right: M },
      head: [[t.date, t.house, t.what]],
      body: marks.map(m => [fmt(m.day, "EEE d MMM"), m.house, `${m.what}${m.kind === "repair" ? ` (${t.repair.toLowerCase()})` : ""}`]),
      styles: { font: PDF_FONT, fontSize: 8, cellPadding: 1.5, textColor: INK, overflow: "linebreak" },
      headStyles: { fillColor: [248, 250, 252], textColor: MUTED, fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 40 } },
    });
  } else {
    doc.setFontSize(9); doc.text(t.none, M, y + 2);
  }

  // ── House sections ──
  const statusLabel = (r: ReportRow) => r.block === "done" ? t.s.completed : r.entry.status === "completed" ? t.next : t.s[r.entry.status];
  const whenLabel = (r: ReportRow) => r.isMonthEstimate ? `${fmt(r.whenKey, "MMM yyyy")} (${t.est})`
    : r.whenEndKey ? `${fmt(r.whenKey, "d MMM")} ${t.to} ${fmt(r.whenEndKey)}` : fmt(r.whenKey);
  const order: ReportBlock[] = ["overdue", "booked", "to_book", "done"];
  const blockTitle: Record<ReportBlock, string> = { overdue: t.overdue, booked: t.booked, to_book: t.to_book, done: t.done };

  doc.addPage();
  y = 18;
  for (const house of ctx.houses) {
    const rows = report.rows.filter(r => r.entry.property_id === house.id);
    const regular = report.regular.filter(e => e.property_id === house.id);
    if (!rows.length && !regular.length) continue;
    if (y > 250) { doc.addPage(); y = 18; }
    doc.setFont(PDF_FONT, "bold"); doc.setFontSize(15); setColor(INK);
    doc.text(trimHouse(house.name), M, y);
    doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(0.5); doc.line(M, y + 2, W - M, y + 2);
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
