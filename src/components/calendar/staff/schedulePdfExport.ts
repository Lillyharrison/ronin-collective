import { getShortPropertyName } from "@/lib/shortPropertyName";
import {
  format, eachDayOfInterval, startOfWeek, endOfWeek, addWeeks,
  startOfMonth, endOfMonth, addMonths,
} from "date-fns";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
import { PROPERTY_COLOR_OVERRIDES, stablePropColorIndex, LEAVE_TYPE_CONFIG } from "./constants";
import { getDisplayName, formatTime } from "./utils";
import { calculateAccruedAnnualLeave, calculateAnnualLeaveTakenYTD, calculateExpectedWork, formatLeaveDays } from "./leaveMath";
import type { DisplayShift, Profile, Property } from "./types";
import type { StaffLeaveRequest } from "@/hooks/useStaffSchedules";
import type { PdfExportLayout } from "./PdfExportModal";

// ─ Colour palette (light bg + dark text per property) ────────────────────────
const EXPORT_PROP_COLORS = [
  { bg: "DBEAFE", text: "1D4ED8" },
  { bg: "D1FAE5", text: "065F46" },
  { bg: "EDE9FE", text: "5B21B6" },
  { bg: "FFEDD5", text: "9A3412" },
  { bg: "FCE7F3", text: "9D174D" },
  { bg: "CFFAFE", text: "164E63" },
  { bg: "FEF3C7", text: "92400E" },
  { bg: "FFE4E6", text: "9F1239" },
  { bg: "CCFBF1", text: "134E4A" },
  { bg: "E0E7FF", text: "3730A3" },
  { bg: "E5E7EB", text: "374151" },
];

function getExportPropColor(propId: string | null, properties: Property[]) {
  if (!propId) return EXPORT_PROP_COLORS[EXPORT_PROP_COLORS.length - 1];
  const prop = properties.find((p) => p.id === propId);
  if (prop) {
    const nameLower = prop.name.toLowerCase();
    for (const [key, colorIdx] of Object.entries(PROPERTY_COLOR_OVERRIDES)) {
      if (nameLower.includes(key)) return EXPORT_PROP_COLORS[colorIdx % EXPORT_PROP_COLORS.length];
    }
  }
  return EXPORT_PROP_COLORS[stablePropColorIndex(propId, EXPORT_PROP_COLORS.length)];
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function propAbbrev(prop: Property | undefined) {
  if (!prop) return "?";
  // Use uppercase letters if name has multiple words; otherwise first 2 chars
  const words = prop.name.trim().split(/\s+/);
  if (words.length > 1) return words.map((w) => w[0]).join("").slice(0, 3).toUpperCase();
  return prop.name.slice(0, 2).toUpperCase();
}

// ─ Shared helpers ────────────────────────────────────────────────────────────
function extractNoteBody(notes: string | null | undefined): string {
  const raw = (notes ?? "").trim();
  return raw.replace(/^📍 (?:Office|Remote)(?:\s*[–—-]\s*)?/, "").trim();
}

// Leave cells show the specific leave type (e.g. "Public Holiday"), not a generic label.
export function leaveLabel(s: DisplayShift): string {
  return (LEAVE_TYPE_CONFIG[s.leave_type ?? "other"] ?? LEAVE_TYPE_CONFIG.other).label;
}

// Short form for the cramped month grid.
function leaveAbbrev(s: DisplayShift): string {
  return s.leave_type === "public_holiday" ? "PH" : "L";
}

function shiftCellText(s: DisplayShift, properties: Property[]) {
  if (s.is_leave) return leaveLabel(s);
  const prop = properties.find((p) => p.id === s.property_id);
  const name = prop ? getShortPropertyName(prop.name) : "—";
  const timeStr = s.start_time && s.end_time
    ? `${formatTime(s.start_time)}–${formatTime(s.end_time)}`
    : s.start_time ? formatTime(s.start_time) : "";
  const note = extractNoteBody(s.notes);
  const parts = [name];
  if (timeStr) parts.push(timeStr);
  if (note) parts.push(note);
  return parts.join("\n");
}

// ─ Header (title + range subtitle) ───────────────────────────────────────────
function drawHeader(doc: jsPDF, title: string, subtitle: string, marginL: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(title, marginL, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  doc.text(subtitle, marginL, 15.5);
  doc.setTextColor(0, 0, 0);
}

// ─ Property legend strip ─────────────────────────────────────────────────────
function drawPropertyLegend(doc: jsPDF, properties: Property[], usedPropIds: Set<string>, y: number, marginL: number, usableWidth: number) {
  const used = properties.filter((p) => usedPropIds.has(p.id));
  if (used.length === 0) return y;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(80, 80, 80);
  doc.text("PROPERTIES", marginL, y);
  y += 2.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);

  const swatchSize = 2.5;
  const itemPad = 2;
  let x = marginL;
  for (const p of used) {
    const col = getExportPropColor(p.id, properties);
    const [r, g, b] = hexToRgb(col.bg);
    const label = `${propAbbrev(p)}  ${getShortPropertyName(p.name)}`;
    const textW = doc.getTextWidth(label);
    const itemW = swatchSize + 1 + textW + 5;
    if (x + itemW > marginL + usableWidth) {
      x = marginL;
      y += 4;
    }
    doc.setFillColor(r, g, b);
    doc.rect(x, y - swatchSize + 0.4, swatchSize, swatchSize, "F");
    const [tr, tg, tb] = hexToRgb(col.text);
    doc.setTextColor(tr, tg, tb);
    doc.text(label, x + swatchSize + 1, y);
    x += itemW;
  }
  doc.setTextColor(0, 0, 0);
  return y + 4;
}

// ─────────────────────────────────────────────────────────────────────────────
// WEEKLY STACKED (portrait, ~4 weeks/page)
// ─────────────────────────────────────────────────────────────────────────────
function renderWeeklyStacked(
  doc: jsPDF,
  ctx: {
    staffToShow: Profile[];
    displayShifts: DisplayShift[];
    properties: Property[];
    rangeStart: Date;
    rangeEnd: Date;
    rangeLabel: string;
    addPage: boolean;
  },
) {
  const { staffToShow, displayShifts, properties, rangeStart, rangeEnd, rangeLabel, addPage } = ctx;
  if (addPage) doc.addPage("a4", "portrait");

  // Page geometry (portrait A4)
  const pageWidth = 210;
  const marginL = 8;
  const marginR = 8;
  const usableWidth = pageWidth - marginL - marginR;
  const staffColW = 28;
  const dayColW = (usableWidth - staffColW) / 7;

  drawHeader(doc, "Staff Schedule — Weekly", rangeLabel, marginL);

  // Build list of week-starts that overlap the range
  const weeks: Date[] = [];
  let w = startOfWeek(rangeStart, { weekStartsOn: 1 });
  while (w <= rangeEnd) {
    weeks.push(w);
    w = addWeeks(w, 1);
  }

  let cursorY = 19;

  for (let wi = 0; wi < weeks.length; wi++) {
    const wkStart = weeks[wi];
    const wkEnd = endOfWeek(wkStart, { weekStartsOn: 1 });
    const weekDays = eachDayOfInterval({ start: wkStart, end: wkEnd });

    // Week sub-header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setFillColor(28, 29, 32);
    doc.setTextColor(245, 240, 232);
    doc.rect(marginL, cursorY, usableWidth, 5, "F");
    doc.text(
      `Week of ${format(wkStart, "MMM d")} – ${format(wkEnd, "MMM d, yyyy")}`,
      marginL + 2,
      cursorY + 3.6,
    );
    doc.setTextColor(0, 0, 0);
    cursorY += 5;

    const dayHeaders = weekDays.map((d) => format(d, "EEE d/M"));

    type Row = { cells: string[]; staffIndex: number; isSep: boolean };
    const rows: Row[] = [];
    let lastDept: string | null | undefined = undefined;
    const weekDateStrs = weekDays.map((d) => format(d, "yyyy-MM-dd"));
    // Only include staff who actually have something scheduled this week.
    const weekStaff = staffToShow
      .map((person, idx) => ({ person, idx }))
      .filter(({ person }) =>
        displayShifts.some((s) => s.staff_id === person.id && weekDateStrs.includes(s.shift_date)),
      );
    weekStaff.forEach(({ person, idx }, i) => {
      const dept = person.department ?? null;
      if (i > 0 && dept !== lastDept) rows.push({ cells: Array(8).fill(""), staffIndex: -1, isSep: true });
      lastDept = dept;
      const cells = [
        getDisplayName(person),
        ...weekDays.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const ds = displayShifts.filter((s) => s.staff_id === person.id && s.shift_date === dateStr);
          if (ds.length === 0) return "";
          return ds.map((s) => shiftCellText(s, properties)).join("\n");
        }),
      ];
      rows.push({ cells, staffIndex: idx, isSep: false });
    });
    if (rows.length === 0) {
      cursorY += 2;
      continue;
    }


    // Per-row max non-leave shift count across the week — drives band height so
    // single-shift cells in a row containing a split-shift day only fill the top slice.

    // Per-row required height: max across all day-cells of the total vertical
    // space actually needed by that cell's shifts (including any notes).
    // Split-shift cells no longer inflate the whole row just because a
    // different day in the row happens to have notes.
    const linesForShift = (s: DisplayShift) => {
      const note = extractNoteBody(s.notes);
      const noteLines = note ? Math.min(3, Math.ceil(note.length / 18)) : 0;
      return 2 + noteLines; // name + time + note lines
    };
    const heightForShift = (s: DisplayShift) => 3 + linesForShift(s) * 2.4;
    const rowRequiredHeight: number[] = rows.map((r) => {
      if (r.isSep || r.staffIndex < 0) return 8;
      const person = staffToShow[r.staffIndex];
      let maxCellH = 8;
      weekDays.forEach((day) => {
        const dateStr = format(day, "yyyy-MM-dd");
        const ds = displayShifts.filter((s) => s.staff_id === person.id && s.shift_date === dateStr && !s.is_leave);
        if (ds.length === 0) return;
        const cellH = ds.reduce((sum, s) => sum + Math.max(8, heightForShift(s)), 0);
        if (cellH > maxCellH) maxCellH = cellH;
      });
      return maxCellH;
    });


    autoTable(doc, {
      startY: cursorY,
      head: [["Staff", ...dayHeaders]],
      body: rows.map((r) => r.cells),
      theme: "grid",
      headStyles: {
        fillColor: [55, 55, 60],
        textColor: [245, 240, 232],
        fontStyle: "bold",
        fontSize: 6.8,
        cellPadding: { top: 1.6, bottom: 1.6, left: 1.4, right: 1.4 },
      },
      bodyStyles: {
        fontSize: 6.5,
        cellPadding: { top: 1.4, bottom: 1.4, left: 1.4, right: 1.4 },
        overflow: "linebreak",
        lineWidth: 0.08,
        lineColor: [210, 210, 210],
        minCellHeight: 8,
      },
      columnStyles: {
        0: { cellWidth: staffColW, fontStyle: "bold" },
        ...Object.fromEntries(dayHeaders.map((_, i) => [i + 1, { cellWidth: dayColW }])),
      },
      margin: { left: marginL, right: marginR, top: 18, bottom: 8 },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const row = rows[data.row.index];
        if (!row) return;
        if (row.isSep) {
          data.cell.styles.fillColor = [255, 255, 255];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontSize = 1;
          data.cell.styles.cellPadding = { top: 0.5, bottom: 0.5, left: 0, right: 0 };
          data.cell.styles.lineWidth = 0;
          data.cell.styles.minCellHeight = 1.5;
          return;
        }
        if (data.column.index === 0) return;
        const person = staffToShow[row.staffIndex];
        const day = weekDays[data.column.index - 1];
        const dateStr = format(day, "yyyy-MM-dd");
        const ds = displayShifts.filter((s) => s.staff_id === person.id && s.shift_date === dateStr && !s.is_leave);
        if (ds.length > 0) {
          // All shift-content painting happens manually in didDrawCell so single
          // and split shifts share consistent band sizing per row.
          data.cell.styles.fillColor = [255, 255, 255];
          data.cell.text = [];
          data.cell.styles.minCellHeight = Math.max(
            (data.cell.styles.minCellHeight as number) ?? 8,
            rowRequiredHeight[data.row.index] ?? 8,
          );
        }
      },
      didDrawCell: (data) => {
        if (data.section !== "body") return;
        const row = rows[data.row.index];
        if (!row) return;
        if (row.isSep) {
          // Close the group boxes above and below the spacer band so each
          // department block reads as a complete rectangle.
          if (data.column.index === 0) {
            doc.setDrawColor(190, 190, 190);
            doc.setLineWidth(0.12);
            const gridW = staffColW + dayColW * 7;
            doc.line(data.cell.x, data.cell.y, data.cell.x + gridW, data.cell.y);
            doc.line(
              data.cell.x,
              data.cell.y + data.cell.height,
              data.cell.x + gridW,
              data.cell.y + data.cell.height,
            );
          }
          return;
        }
        if (data.column.index === 0) return;

        const person = staffToShow[row.staffIndex];
        const day = weekDays[data.column.index - 1];
        const dateStr = format(day, "yyyy-MM-dd");
        const ds = displayShifts.filter((s) => s.staff_id === person.id && s.shift_date === dateStr && !s.is_leave);
        const { x, y, width, height } = data.cell;
        if (ds.length > 0) {
          // Each shift gets an equal share of the cell height, so single-shift
          // cells fill their whole cell and split-shift cells split evenly.
          const bandH = height / ds.length;
          ds.forEach((s, i) => {
            const col = getExportPropColor(s.property_id, properties);
            const [r, g, b] = hexToRgb(col.bg);
            const [tr, tg, tb] = hexToRgb(col.text);
            doc.setFillColor(r, g, b);
            doc.rect(x, y + i * bandH, width, bandH, "F");
            doc.setTextColor(tr, tg, tb);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(6.5);
            const prop = properties.find((p) => p.id === s.property_id);
            const name = prop ? getShortPropertyName(prop.name) : "—";
            const timeStr = s.start_time && s.end_time
              ? `${formatTime(s.start_time)}–${formatTime(s.end_time)}`
              : s.start_time ? formatTime(s.start_time) : "";
            const note = extractNoteBody(s.notes);
            const lines: { text: string; italic?: boolean; size?: number }[] = [{ text: name }];
            if (timeStr) lines.push({ text: timeStr });
            if (note) {
              const wrapped = doc.splitTextToSize(note, width - 2.8) as string[];
              wrapped.slice(0, 3).forEach((ln) => lines.push({ text: ln, italic: true, size: 5.8 }));
            }
            lines.forEach((ln, li) => {
              doc.setFont("helvetica", ln.italic ? "italic" : "normal");
              doc.setFontSize(ln.size ?? 6.5);
              const maxW = width - 2.8;
              let fs = ln.size ?? 6.5;
              while (fs > 4.5 && doc.getTextWidth(ln.text) > maxW) { fs -= 0.25; doc.setFontSize(fs); }
              doc.text(ln.text, x + 1.4, y + i * bandH + 2 + li * 2.4, { baseline: "top" });
            });
          });
          doc.setDrawColor(210, 210, 210);
          doc.setLineWidth(0.08);
          for (let i = 1; i < ds.length; i++) {
            doc.line(x, y + i * bandH, x + width, y + i * bandH);
          }
        }
        // Always re-draw the outer cell border after custom fills. Passing "S"
        // is essential: without an explicit stroke operation jsPDF can leave
        // the rectangle path unpainted, which makes coloured cells appear open.
        doc.setDrawColor(210, 210, 210);
        doc.setLineWidth(0.08);
        doc.rect(x, y, width, height, "S");
        if (data.column.index === 7) {
          // Close the entire staff row with one uninterrupted bottom edge. This
          // avoids tiny gaps between individually painted day cells.
          doc.line(marginL, y + height, marginL + usableWidth, y + height);
        }
        doc.setTextColor(0, 0, 0);
      },
    });
    // @ts-expect-error jspdf-autotable injects lastAutoTable
    cursorY = (doc as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

    // If the next week would overflow this page, force a new page
    const pageHeight = 297;
    const estimateNextHeight = 5 + 6 + (staffToShow.length + 1) * 8;
    if (wi < weeks.length - 1 && cursorY + estimateNextHeight > pageHeight - 8) {
      doc.addPage("a4", "portrait");
      drawHeader(doc, "Staff Schedule — Weekly", rangeLabel, marginL);
      cursorY = 19;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MONTHLY OVERVIEW (landscape, ~4 months/page)
// ─────────────────────────────────────────────────────────────────────────────
function renderMonthlyOverview(
  doc: jsPDF,
  ctx: {
    staffToShow: Profile[];
    displayShifts: DisplayShift[];
    properties: Property[];
    rangeStart: Date;
    rangeEnd: Date;
    rangeLabel: string;
    addPage: boolean;
  },
) {
  const { staffToShow, displayShifts, properties, rangeStart, rangeEnd, rangeLabel, addPage } = ctx;
  if (addPage) doc.addPage("a4", "landscape");

  const pageWidth = 297;
  const pageHeight = 210;
  const marginL = 8;
  const marginR = 8;
  const usableWidth = pageWidth - marginL - marginR;
  const staffColW = 32;

  drawHeader(doc, "Staff Schedule — Monthly Overview", rangeLabel, marginL);

  // Build the list of months that intersect the range
  const months: Date[] = [];
  let cursor = startOfMonth(rangeStart);
  const lastMonth = startOfMonth(rangeEnd);
  while (cursor <= lastMonth) {
    months.push(cursor);
    cursor = startOfMonth(addMonths(cursor, 1));
  }

  let cursorY = 19;
  const minMonthBlockH = 8 + (staffToShow.length + 1) * 4; // header + rows estimate

  for (let mi = 0; mi < months.length; mi++) {
    const mStart = months[mi];
    const mEnd = endOfMonth(mStart);
    const monthDays = eachDayOfInterval({ start: mStart, end: mEnd });
    const dayCount = monthDays.length;
    const dayColW = (usableWidth - staffColW) / 31; // fixed width so months align visually
    const monthGridW = staffColW + dayCount * dayColW;

    // Page break if needed
    if (cursorY + minMonthBlockH > pageHeight - 6) {
      doc.addPage("a4", "landscape");
      drawHeader(doc, "Staff Schedule — Monthly Overview", rangeLabel, marginL);
      cursorY = 19;
    }

    // Month header bar
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setFillColor(28, 29, 32);
    doc.setTextColor(245, 240, 232);
    doc.rect(marginL, cursorY, monthGridW, 4.5, "F");
    doc.text(format(mStart, "MMMM yyyy"), marginL + 2, cursorY + 3.2);
    doc.setTextColor(0, 0, 0);
    cursorY += 4.5;

    // Day-number header row
    type Row = { cells: string[]; staffIndex: number; isSep: boolean };
    const dayHeaders = monthDays.map((d) => format(d, "d"));
    const rows: Row[] = [];
    let lastDept: string | null | undefined = undefined;
    staffToShow.forEach((person, idx) => {
      const dept = person.department ?? null;
      if (idx > 0 && dept !== lastDept) rows.push({ cells: Array(1 + dayCount).fill(""), staffIndex: -1, isSep: true });
      lastDept = dept;
      const cells = [
        getDisplayName(person),
        ...monthDays.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const ds = displayShifts.filter((s) => s.staff_id === person.id && s.shift_date === dateStr);
          if (ds.length === 0) return "";
          if (ds[0].is_leave) return leaveAbbrev(ds[0]);
          const prop = properties.find((p) => p.id === ds[0].property_id);
          return propAbbrev(prop);
        }),
      ];
      rows.push({ cells, staffIndex: idx, isSep: false });
    });

    autoTable(doc, {
      startY: cursorY,
      head: [["Staff", ...dayHeaders]],
      body: rows.map((r) => r.cells),
      theme: "grid",
      tableWidth: monthGridW,
      headStyles: {
        fillColor: [55, 55, 60],
        textColor: [245, 240, 232],
        fontStyle: "bold",
        fontSize: 5.5,
        cellPadding: { top: 0.6, bottom: 0.6, left: 0.4, right: 0.4 },
        halign: "center",
        valign: "middle",
      },
      bodyStyles: {
        fontSize: 5.2,
        cellPadding: { top: 0.5, bottom: 0.5, left: 0.4, right: 0.4 },
        overflow: "hidden",
        lineWidth: 0.05,
        lineColor: [220, 220, 220],
        minCellHeight: 3.2,
        halign: "center",
        valign: "middle",
      },
      columnStyles: {
        0: { cellWidth: staffColW, fontStyle: "bold", halign: "left", fontSize: 6 },
        ...Object.fromEntries(dayHeaders.map((_, i) => [i + 1, { cellWidth: dayColW }])),
      },
      margin: { left: marginL, right: marginR, top: 18, bottom: 6 },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const row = rows[data.row.index];
        if (!row) return;
        if (row.isSep) {
          data.cell.styles.fillColor = [255, 255, 255];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontSize = 1;
          data.cell.styles.cellPadding = { top: 0.3, bottom: 0.3, left: 0, right: 0 };
          data.cell.styles.lineWidth = 0;
          data.cell.styles.minCellHeight = 1;
          return;
        }
        if (data.column.index === 0) return;
        const person = staffToShow[row.staffIndex];
        const day = monthDays[data.column.index - 1];
        const dateStr = format(day, "yyyy-MM-dd");
        const ds = displayShifts.filter((s) => s.staff_id === person.id && s.shift_date === dateStr);
        if (ds.length > 0) {
          if (ds[0].is_leave) {
            data.cell.styles.fillColor = [240, 240, 240];
            data.cell.styles.textColor = [100, 100, 100];
          } else {
            const col = getExportPropColor(ds[0].property_id, properties);
            const [r, g, b] = hexToRgb(col.bg);
            const [tr, tg, tb] = hexToRgb(col.text);
            data.cell.styles.fillColor = [r, g, b];
            data.cell.styles.textColor = [tr, tg, tb];
          }
        }
      },
    });
    // @ts-expect-error jspdf-autotable injects lastAutoTable
    cursorY = (doc as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3.5;
  }

  // Property legend at the end
  const usedPropIds = new Set<string>();
  displayShifts.forEach((s) => { if (s.property_id) usedPropIds.add(s.property_id); });
  if (cursorY + 12 > pageHeight - 6) {
    doc.addPage("a4", "landscape");
    cursorY = 12;
  }
  drawPropertyLegend(doc, properties, usedPropIds, cursorY + 2, marginL, usableWidth);
}

// ─────────────────────────────────────────────────────────────────────────────
// STAFF HOURS TRACKING (compact)
// ─────────────────────────────────────────────────────────────────────────────
function renderTracking(
  doc: jsPDF,
  ctx: {
    staffToShow: Profile[];
    displayShifts: DisplayShift[];
    leaveRequests: StaffLeaveRequest[];
    rangeStart: Date;
    rangeEnd: Date;
    rangeLabel: string;
  },
  orientation: "portrait" | "landscape",
) {
  const { staffToShow, displayShifts, leaveRequests, rangeStart, rangeEnd, rangeLabel } = ctx;
  doc.addPage("a4", orientation);
  const pageWidth = orientation === "portrait" ? 210 : 297;
  const marginL = 8;

  drawHeader(doc, "Staff Hours Tracking", rangeLabel, marginL);

  const startStr = format(rangeStart, "yyyy-MM-dd");
  const endStr = format(rangeEnd, "yyyy-MM-dd");

  const rows = staffToShow.map((person) => {
    const personShifts = displayShifts.filter(
      (s) =>
        s.staff_id === person.id &&
        !s.is_leave &&
        s.status === "scheduled" &&
        s.shift_date >= startStr &&
        s.shift_date <= endStr,
    );
    const daysWorked = new Set(personShifts.map((s) => s.shift_date)).size;
    const hoursWorked = personShifts.reduce((sum, s) => {
      if (!s.start_time || !s.end_time) return sum;
      const [sh, sm] = s.start_time.split(":").map(Number);
      const [eh, em] = s.end_time.split(":").map(Number);
      return sum + Math.max(0, (eh + em / 60) - (sh + sm / 60));
    }, 0);
    const { daysExpected, hoursExpected } = calculateExpectedWork(person, rangeStart, rangeEnd);
    const allowance = calculateAccruedAnnualLeave(person, rangeEnd);
    const leaveTakenYTD = calculateAnnualLeaveTakenYTD(person, leaveRequests, rangeEnd);
    const leaveLeft = allowance == null ? null : Math.max(0, allowance - leaveTakenYTD);
    const daysDelta = daysExpected == null ? 0 : daysWorked - daysExpected;
    const hoursDelta = hoursExpected == null ? 0 : hoursWorked - hoursExpected;

    return [
      getDisplayName(person),
      person.job_title ?? "—",
      `${daysWorked} / ${daysExpected ?? "not set"}`,
      daysDelta === 0 ? "" : (daysDelta > 0 ? `+${daysDelta}d` : `${daysDelta}d`),
      `${hoursWorked.toFixed(1)} / ${hoursExpected ?? "not set"}`,
      hoursDelta === 0 ? "" : (hoursDelta > 0 ? `+${Math.round(hoursDelta)}h` : `${Math.round(hoursDelta)}h`),
      `${formatLeaveDays(leaveTakenYTD)} / ${formatLeaveDays(allowance)}`,
      `${leaveLeft == null ? "—" : formatLeaveDays(leaveLeft)}`,
    ];
  });

  autoTable(doc, {
    startY: 19,
    head: [["Staff", "Role", "Days", "Δ", "Hours", "Δ", "Leave YTD", "Left"]],
    body: rows,
    theme: "grid",
    headStyles: {
      fillColor: [28, 29, 32],
      textColor: [245, 240, 232],
      fontStyle: "bold",
      fontSize: 7,
      cellPadding: { top: 1.8, bottom: 1.8, left: 1.6, right: 1.6 },
    },
    bodyStyles: {
      fontSize: 7,
      cellPadding: { top: 1.4, bottom: 1.4, left: 1.6, right: 1.6 },
      lineWidth: 0.08,
      lineColor: [210, 210, 210],
      minCellHeight: 5.5,
    },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: orientation === "portrait" ? 42 : 50 },
      1: { textColor: [110, 110, 110], cellWidth: orientation === "portrait" ? 36 : 50 },
      2: { halign: "center" },
      3: { halign: "center" },
      4: { halign: "center" },
      5: { halign: "center" },
      6: { halign: "center" },
      7: { halign: "center" },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      // Δ columns: colour positive/negative
      if (data.column.index === 3 || data.column.index === 5) {
        const v = String(data.cell.raw ?? "");
        if (v.startsWith("+")) data.cell.styles.textColor = [16, 130, 80];
        else if (v.startsWith("-")) data.cell.styles.textColor = [180, 90, 20];
        data.cell.styles.fontStyle = "bold";
      }
    },
    margin: { left: marginL, right: marginL, top: 18, bottom: 8 },
  });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.5);
  doc.setTextColor(130, 130, 130);
  // @ts-expect-error jspdf-autotable injects lastAutoTable
  const finalY = (doc as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  doc.text(
    "Days / Hours = worked vs contracted for the selected range. Leave YTD = approved leave days taken this calendar year vs allowance. Δ shows over/under-time.",
    marginL,
    finalY + 4,
    { maxWidth: pageWidth - marginL * 2 },
  );
  doc.setTextColor(0, 0, 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC ENTRY
// ─────────────────────────────────────────────────────────────────────────────
export function exportSchedulePDFv2(opts: {
  staffToShow: Profile[];
  displayShifts: DisplayShift[];
  leaveRequests: StaffLeaveRequest[];
  properties: Property[];
  rangeStart: Date;
  rangeEnd: Date;
  layout: PdfExportLayout;
  includeTracking: boolean;
}) {
  const { staffToShow, displayShifts, leaveRequests, properties, rangeStart, rangeEnd, layout, includeTracking } = opts;

  if (staffToShow.length === 0) {
    toast.error("No staff to export");
    return;
  }

  const rangeLabel = `${format(rangeStart, "MMM d, yyyy")} – ${format(rangeEnd, "MMM d, yyyy")}`;

  // Use the first layout's orientation for the initial page so we don't end up with an empty default page.
  const firstOrientation: "portrait" | "landscape" =
    layout === "monthly" ? "landscape" : "portrait";

  const doc = new jsPDF({ orientation: firstOrientation, format: "a4" });

  if (layout === "weekly" || layout === "both") {
    renderWeeklyStacked(doc, {
      staffToShow, displayShifts, properties,
      rangeStart, rangeEnd, rangeLabel,
      addPage: false,
    });
  }

  if (layout === "monthly" || layout === "both") {
    renderMonthlyOverview(doc, {
      staffToShow, displayShifts, properties,
      rangeStart, rangeEnd, rangeLabel,
      addPage: layout === "both",
    });
  }

  if (includeTracking) {
    renderTracking(
      doc,
      { staffToShow, displayShifts, leaveRequests, rangeStart, rangeEnd, rangeLabel },
      layout === "monthly" ? "landscape" : "portrait",
    );
  }

  doc.save(`staff-schedule-${format(rangeStart, "yyyy-MM-dd")}_to_${format(rangeEnd, "yyyy-MM-dd")}.pdf`);
  toast.success("PDF downloaded");
}
