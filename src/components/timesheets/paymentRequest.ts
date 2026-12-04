import type { Timesheet } from "./logic";

export type PaymentDetails = { address: string | null; social_security_number: string | null };

/** Uses the covered month, never the issue/download month or corrected version. */
export function paymentRequestNumber(period: string, fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] || "" : "";
  return `${period.slice(0, 4)}.${period.slice(5, 7)}.${(first + last).toUpperCase()}`;
}

export function socialSecurityLabel(value: string | null | undefined, full = false) {
  const clean = value?.trim();
  if (!clean) return "";
  if (full) return clean;
  const digits = clean.replace(/\D/g, "");
  return digits.length >= 4 ? `***-**-${digits.slice(-4)}` : "***-**-****";
}

export function paymentRequestRows(sheet: Timesheet, es = false) {
  const t = (en: string, spanish: string) => es ? spanish : en;
  const money = (n: number) => new Intl.NumberFormat(es ? "es" : "en-US", { style: "currency", currency: sheet.currency }).format(n);
  return sheet.lines.map(line => [
    line.date ? new Date(`${line.date}T12:00:00Z`).toLocaleDateString(es ? "es" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" }) : "",
    line.property || "",
    line.kind === "not_worked" ? t("Not worked", "No trabajó") : line.kind === "visit" ? line.time_text || t("Visit", "Visita") : `${line.kind === "expense" ? t("Expense", "Gasto") : t("Adjustment", "Ajuste")}: ${line.description || ""}`,
    line.kind === "visit" ? `${Number(line.hours || 0).toFixed(2)} h` : line.kind === "not_worked" ? "0.00 h" : "",
    line.kind === "visit" && Number(line.amount) !== 0 ? money(Number(line.rate ?? (sheet.pay_basis === "daily" ? sheet.day_rate : sheet.hourly_rate) ?? 0)) : "",
    money(line.kind === "not_worked" ? 0 : Number(line.amount)),
    line.notes || "",
  ]);
}