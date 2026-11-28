import { describe, it, expect } from "vitest";
import { getShortPropertyName } from "./shortPropertyName";

describe("getShortPropertyName", () => {
  it("maps the four long names, ignoring trailing spaces", () => {
    expect(getShortPropertyName("Grosvenor - Penthouse")).toBe("Grosvenor PH");
    expect(getShortPropertyName("Grosvenor - 4.02")).toBe("Grosvenor 4.02");
    expect(getShortPropertyName("Montana - Yellow stone club ")).toBe("Montana YSC");
    expect(getShortPropertyName("Aman Residence")).toBe("Aman Res.");
  });
  it("leaves other names unchanged", () => {
    expect(getShortPropertyName("Moreno")).toBe("Moreno");
    expect(getShortPropertyName("Broadbeach #1")).toBe("Broadbeach #1");
  });
});
