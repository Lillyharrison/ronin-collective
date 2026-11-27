import { describe, it, expect } from "vitest";
import { notificationWindowStart, NOTIFICATION_LIST_LIMIT } from "./notificationWindow";
describe("notification window", () => {
  it("starts 30 days back", () => {
    const now = Date.UTC(2026, 10, 30);
    expect(notificationWindowStart(now)).toBe(new Date(Date.UTC(2026, 9, 31)).toISOString());
  });
  it("lists up to 100", () => expect(NOTIFICATION_LIST_LIMIT).toBe(100));
});
