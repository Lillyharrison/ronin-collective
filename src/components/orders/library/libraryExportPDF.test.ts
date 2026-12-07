import { describe, it, expect, vi } from "vitest";
vi.mock("sonner", () => ({ toast: { loading: vi.fn(), success: vi.fn(), error: vi.fn() } }));
import { libraryPdfLinks } from "./libraryExportPDF";

const base = { website_url: null, uk_website_url: null, asin: null, uk_asin: null } as any;

describe("libraryPdfLinks", () => {
  it("makes clickable US, Amazon and UK links", () => {
    const links = libraryPdfLinks({ ...base, website_url: "shop.com/x", asin: "B01", uk_website_url: "https://uk.shop/x", uk_asin: "B02" });
    expect(links.map((l) => l.url)).toEqual([
      "https://shop.com/x",
      "https://www.amazon.com/dp/B01",
      "https://uk.shop/x",
      "https://www.amazon.co.uk/dp/B02",
    ]);
  });
  it("returns nothing when there are no links", () => {
    expect(libraryPdfLinks(base)).toEqual([]);
  });
});
