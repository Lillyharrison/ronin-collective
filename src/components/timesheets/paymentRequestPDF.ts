import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import theme from "@/index.css?raw";
import { installPdfFonts, loadPdfFontData, PDF_FONT, type PdfFontData } from "@/components/maintenance/repairsExportPDF";
import { earlyIssuedDate, monthName, type Timesheet } from "./logic";
import { paymentRequestNumber, paymentRequestRows, socialSecurityLabel, type PaymentDetails } from "./paymentRequest";

function colour(role: string): [number, number, number] {
  const hex = theme.match(new RegExp(`--timesheet-document-${role}:\\s*#([0-9a-f]{6})`, "i"))?.[1];
  if (!hex) throw new Error(`Missing timesheet document colour: ${role}`);
  return [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16)) as [number, number, number];
}
const palette = { ink: colour("ink"), paper: colour("paper"), gold: colour("gold"), grid: colour("grid"), stripe: colour("stripe"), muted: colour("muted") };

export async function buildPaymentRequestPDF(sheet: Timesheet, fullName: string, details: PaymentDetails, es = false, fullSSN = false, fonts?: PdfFontData) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  installPdfFonts(doc, fonts ?? await loadPdfFontData());
  const t = (en: string, spanish: string) => es ? spanish : en;
  const number = paymentRequestNumber(sheet.period_start, fullName);
  const money = (amount: number) => new Intl.NumberFormat(es ? "es" : "en-US", { style: "currency", currency: sheet.currency }).format(amount);
  const date = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString(es ? "es" : "en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  doc.setProperties({ title: `${t("Payment request", "Solicitud de pago")} ${number}`, author: "Ronin Collective" });
  const pageHeader = () => {
    doc.setFillColor(...palette.ink);
    doc.rect(14, 14, 182, 26, "F");
    doc.setTextColor(...palette.gold);
    doc.setFont(PDF_FONT, "bold");
    doc.setFontSize(16);
    doc.text("RONIN COLLECTIVE", 20, 25);
    doc.setFont(PDF_FONT, "normal");
    doc.setFontSize(9);
    doc.setTextColor(...palette.paper);
    doc.text(t("TIMESHEET / PAYMENT REQUEST", "HOJA DE HORAS / SOLICITUD DE PAGO"), 20, 33);
    doc.setTextColor(...palette.gold);
    doc.text(number, 190, 25, { align: "right" });
  };
  const ssn = socialSecurityLabel(details.social_security_number, fullSSN);
  const payee = [sheet.payee_name || fullName, details.address?.trim(), ssn ? `${t("Social Security number", "Número de Seguridad Social")}: ${ssn}` : ""].filter(Boolean).join("\n");
  const meta = [
    `${t("Period", "Periodo")}: ${monthName(sheet.period_start, es)}`,
    `${t("Issued", "Emitido")}: ${date(sheet.issued_at)}`,
    `${t("Version", "Versión")}: ${sheet.version}`,
    sheet.version > 1 ? t(`Corrected version, replaces version ${sheet.version - 1}`, `Versión corregida, sustituye la versión ${sheet.version - 1}`) : "",
    sheet.status === "paid" ? `${t("Paid", "Pagado")}${sheet.paid_on ? `: ${date(sheet.paid_on)}` : ""}` : sheet.status === "superseded" ? t("Replaced by corrected version", "Sustituido por una versión corregida") : "",
  ].filter(Boolean).join("\n");
  autoTable(doc, {
    startY: 46, margin: { left: 14, right: 14, top: 46, bottom: 18 }, theme: "plain",
    head: [[t("PAYEE", "BENEFICIARIO"), t("PAYMENT REQUEST", "SOLICITUD DE PAGO")]], body: [[payee, meta]],
    styles: { font: PDF_FONT, fontSize: 10, cellPadding: 3, textColor: palette.ink, overflow: "linebreak" },
    headStyles: { fontSize: 8, textColor: palette.muted },
    columnStyles: { 0: { cellWidth: 105 }, 1: { cellWidth: 77 } },
    didDrawPage: pageHeader,
  });
  const lastY = () => (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;
  autoTable(doc, {
    startY: lastY() + 6, margin: { left: 14, right: 14, top: 46, bottom: 18 }, theme: "grid",
    head: [[t("Date", "Fecha"), t("House / description", "Casa / descripción"), t("Hours", "Horas"), sheet.pay_basis === "daily" ? t("Day rate", "Tarifa día") : t("Rate / h", "Tarifa / h"), t("Amount", "Importe")]],
    body: paymentRequestRows(sheet, es).map(row => [row[0], [row[1], row[2], row[6]].filter(Boolean).join("\n"), row[3], row[4], row[5]]),
    styles: { font: PDF_FONT, fontSize: 9, cellPadding: 3, textColor: palette.ink, lineColor: palette.grid, lineWidth: 0.2, overflow: "linebreak", valign: "top" },
    headStyles: { fillColor: palette.ink, textColor: palette.paper, fontStyle: "bold" },
    alternateRowStyles: { fillColor: palette.stripe },
    columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 83 }, 2: { cellWidth: 21, halign: "right" }, 3: { cellWidth: 28, halign: "right" }, 4: { cellWidth: 30, halign: "right" } },
    rowPageBreak: "avoid", didDrawPage: pageHeader,
  });
  autoTable(doc, {
    startY: lastY() + 6, margin: { left: 105, right: 14, top: 46, bottom: 18 }, theme: "plain",
    body: [
      [t("Total hours", "Horas totales"), `${Number(sheet.total_hours).toFixed(2)} h`],
      ...(sheet.pay_basis === "daily" ? [[t("Paid days", "Días pagados"), String(sheet.days_paid ?? sheet.lines.filter(l => l.kind === "visit" && Number(l.amount) > 0).length)]] : []),
      [t("Visits", "Visitas"), String(sheet.lines.filter(l => l.kind === "visit").length)],
      [t("Work amount", "Importe trabajo"), money(Number(sheet.hours_amount))],
      [t("Expenses / adjustments", "Gastos / ajustes"), money(Number(sheet.adjustments_amount))],
      [t("TOTAL", "TOTAL"), money(Number(sheet.total_amount))],
    ],
    styles: { font: PDF_FONT, fontSize: 10, cellPadding: 3, textColor: palette.ink },
    columnStyles: { 1: { halign: "right" } },
    didParseCell: data => {
      if (data.row.index === data.table.body.length - 1) { data.cell.styles.fillColor = palette.gold; data.cell.styles.fontStyle = "bold"; }
    }, didDrawPage: pageHeader,
  });
  const early = earlyIssuedDate(sheet);
  autoTable(doc, {
    startY: lastY() + 6, margin: { left: 14, right: 14, top: 46, bottom: 18 }, theme: "plain",
    body: [[[
      early ? `${t("Issued early on", "Emitido antes el")} ${date(early)}` : "",
      sheet.pay_basis === "daily" ? t("Paid by the day. Hours are shown for reference.", "Pago por día. Las horas se muestran como referencia.") : t(`Hours rounded to the nearest ${sheet.rounding_minutes} minutes.`, `Horas redondeadas a los ${sheet.rounding_minutes} minutos más cercanos.`),
      t("Not worked rows are excluded from hours, pay and visit counts.", "Las filas No trabajó se excluyen de horas, pago y número de visitas."),
    ].filter(Boolean).join("\n")]],
    styles: { font: PDF_FONT, fontSize: 8, textColor: palette.muted, cellPadding: 2 }, didDrawPage: pageHeader,
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setFontSize(8); doc.setFont(PDF_FONT, "normal"); doc.setTextColor(...palette.muted);
    doc.text(`${number} | ${t("Confidential", "Confidencial")}`, 14, 287);
    doc.text(`${page} / ${pages}`, 196, 287, { align: "right" });
  }
  return doc.output("blob");
}

export function paymentRequestFileName(sheet: Timesheet, fullName: string) {
  return `${paymentRequestNumber(sheet.period_start, fullName)}${sheet.version > 1 ? `-v${sheet.version}` : ""}.pdf`;
}

/** Synchronous user gesture once generation is complete, including iOS Save to Files. */
export async function deliverPaymentRequest(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: "application/pdf" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}