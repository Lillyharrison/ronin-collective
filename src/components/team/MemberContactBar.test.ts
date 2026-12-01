import { describe, it, expect } from "vitest";
import { telHref, whatsappHref } from "./MemberContactBar";
describe("contact links", () => {
  it("builds call and WhatsApp links from a formatted number", () => {
    expect(telHref("+34 600 12-34-56")).toBe("tel:+34600123456");
    expect(whatsappHref("+34 600 12-34-56")).toBe("https://wa.me/34600123456");
  });
  it("hides links for missing numbers", () => {
    expect(telHref("")).toBeNull();
    expect(whatsappHref(null)).toBeNull();
  });
});
