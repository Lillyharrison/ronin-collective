import { describe, expect, it } from "vitest";
import { timeSettingWrite, type TimeSetting } from "./memberAccess";
const current: TimeSetting = { time_tracking: "ronin", payee_name: "Mercy Riviera", hourly_rate: 50, daily_rate: null, pay_basis: "hourly", currency: "USD", rounding_minutes: 15, address: "Old address", social_security_number: "000-00-1234" };
describe("contract payment identity saves", () => {
  it("saves address and full identification alongside unchanged pay", () => {
    expect(timeSettingWrite("staff", current, true, null, { address: "  New address  ", social_security_number: "000-00-5678" })).toEqual({ staff_id: "staff", time_tracking: "ronin", payee_name: "Mercy Riviera", hourly_rate: 50, daily_rate: null, pay_basis: "hourly", currency: "USD", rounding_minutes: 15, address: "New address", social_security_number: "000-00-5678" });
  });
  it("creates an identity-only record without setting a rate or enabling clocking", () => {
    expect(timeSettingWrite("staff", null, false, null, { address: "New address", social_security_number: "000-00-1234" })).toMatchObject({ address: "New address", social_security_number: "000-00-1234", hourly_rate: null, daily_rate: null, time_tracking: "none" });
  });
  it("does not send identification when only pay or clock changes", () => {
    const row = timeSettingWrite("staff", current, false, null);
    expect(row).not.toHaveProperty("address");
    expect(row).not.toHaveProperty("social_security_number");
  });
  it("can clear both fields without changing pay", () => {
    expect(timeSettingWrite("staff", current, true, null, { address: " ", social_security_number: "" })).toMatchObject({ address: null, social_security_number: null, hourly_rate: 50 });
  });
  it("unchanged identity does not trigger a write", () => {
    expect(timeSettingWrite("staff", current, true, null, { address: "Old address", social_security_number: "000-00-1234" })).toBeNull();
  });
});