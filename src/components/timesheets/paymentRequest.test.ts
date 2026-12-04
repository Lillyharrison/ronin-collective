import { describe, expect, it } from "vitest";
import { paymentRequestNumber, paymentRequestRows, socialSecurityLabel } from "./paymentRequest";
import type { Timesheet } from "./logic";

describe("payment request rules", () => {
  it("numbers November 2026 for Mercy Riviera as 2026.11.MR", () => {
    expect(paymentRequestNumber("2026-11-01", "Mercy Riviera")).toBe("2026.11.MR");
  });
  it("uses the covered month with two digits and trims the name", () => {
    expect(paymentRequestNumber("2027-01-01", "  Mercy   Riviera ")).toBe("2027.01.MR");
  });
  it("uses first and last initials for a multi-part name", () => {
    expect(paymentRequestNumber("2026-11-01", "Maria Elena Rivera")).toBe("2026.11.MR");
  });
  it("masks all but the last four digits by default", () => {
    expect(socialSecurityLabel("000-00-1234")).toBe("***-**-1234");
    expect(socialSecurityLabel("12")).toBe("***-**-****");
    expect(socialSecurityLabel(null)).toBe("");
  });
  it("only includes the full number when explicitly requested", () => {
    expect(socialSecurityLabel("000-00-1234", true)).toBe("000-00-1234");
  });
  it("reads amounts from the snapshot and forces not-worked rows to zero without mutation", () => {
    const sheet = { currency: "USD", hourly_rate: 999, lines: [
      { kind: "visit", date: "2026-11-10", property: "502 Park", hours: 4, rate: 50, amount: 200, notes: "Weekly visit" },
      { kind: "not_worked", date: "2026-11-11", property: "502 Park", hours: 9, amount: 900, notes: "Sick" },
      { kind: "expense", date: null, amount: 10, description: "Taxi" },
    ] } as Timesheet;
    const before = JSON.stringify(sheet);
    const rows = paymentRequestRows(sheet);
    expect(rows[0].slice(3, 6)).toEqual(["4.00 h", "$50.00", "$200.00"]);
    expect(rows[1].slice(1)).toEqual(["502 Park", "Not worked", "0.00 h", "", "$0.00", "Sick"]);
    expect(rows[2][5]).toBe("$10.00");
    expect(paymentRequestRows(sheet, true)[1][2]).toBe("No trabajó");
    expect(JSON.stringify(sheet)).toBe(before);
  });
});