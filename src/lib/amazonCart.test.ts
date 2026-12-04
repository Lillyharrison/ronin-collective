import { describe, it, expect } from "vitest";
import { parseAmazonUrl, resolveAmazon, isValidAsin, retailerLink, retailerHost } from "./amazonCart";

describe("ASIN parsing", () => {
  it.each([
    ["https://www.amazon.com/Some-Thing/dp/B07XJ8C8F5", "B07XJ8C8F5", "www.amazon.com"],
    ["https://www.amazon.com/dp/B07XJ8C8F5?tag=x&ref=sr_1_1", "B07XJ8C8F5", "www.amazon.com"],
    ["https://amazon.com/gp/product/b07xj8c8f5/ref=ppx", "B07XJ8C8F5", "www.amazon.com"],
    ["https://www.amazon.com/ASIN/B07XJ8C8F5", "B07XJ8C8F5", "www.amazon.com"],
    ["https://www.amazon.com/product/B07XJ8C8F5#reviews", "B07XJ8C8F5", "www.amazon.com"],
    ["https://www.amazon.co.uk/dp/B07XJ8C8F5?th=1", "B07XJ8C8F5", "www.amazon.co.uk"],
  ])("%s", (url, asin, site) => expect(parseAmazonUrl(url)).toEqual({ asin, site }));
  it("short links and non-Amazon links give none", () => {
    expect(parseAmazonUrl("https://amzn.to/3abcDEF")).toBeNull();
    expect(parseAmazonUrl("https://a.co/d/abc1234")).toBeNull();
    expect(parseAmazonUrl("https://www.walmart.com/dp/B07XJ8C8F5")).toBeNull();
    expect(parseAmazonUrl("not a url")).toBeNull();
  });
  it("stored asin wins; parsed link is the fallback", () => {
    expect(resolveAmazon({ asin: "B000000001", website_url: null })).toEqual({ asin: "B000000001", site: "www.amazon.co.uk" });
    expect(resolveAmazon({ asin: null, website_url: "https://www.amazon.de/dp/B000000002" })).toEqual({ asin: "B000000002", site: "www.amazon.de" });
    expect(resolveAmazon({ asin: null, website_url: "https://amzn.to/x" })).toBeNull();
  });
  it("validates 10 uppercase letters or digits", () => {
    expect(isValidAsin("B07XJ8C8F5")).toBe(true);
    expect(isValidAsin("B07XJ8C8F")).toBe(false);
    expect(isValidAsin("b07xj8c8f5")).toBe(false);
  });
});

describe("retailer links", () => {
  it("saved website wins, any retailer", () => {
    expect(retailerLink({ asin: "B000000001", website_url: "https://www.harrods.com/p/1" })).toBe("https://www.harrods.com/p/1");
  });
  it("code alone goes to amazon.co.uk", () => {
    expect(retailerLink({ asin: "B000000001" })).toBe("https://www.amazon.co.uk/dp/B000000001");
  });
  it("nothing saved gives no link", () => expect(retailerLink({ asin: null, website_url: null })).toBeNull());
  it("host drops www", () => expect(retailerHost("https://www.harrods.com/a/very/long/path")).toBe("harrods.com"));
});

import { linkForCountry as pickLink, retailerLink as buyLink } from "./amazonCart";
describe("UK link by house country", () => {
  const item = { website_url: "https://www.amazon.com/dp/B000000001", asin: "B000000001", uk_website_url: "https://www.amazon.co.uk/dp/B000000002", uk_asin: "B000000002" };
  it("UK house uses the UK link and code", () => {
    expect(buyLink(item, "United Kingdom")).toBe(item.uk_website_url);
    expect(pickLink(item, "United Kingdom")?.asin).toBe("B000000002");
  });
  it("other houses use the existing link", () => expect(buyLink(item, "United States")).toBe(item.website_url));
  it("UK house without a UK link falls back silently", () => expect(buyLink({ website_url: item.website_url, asin: item.asin }, "United Kingdom")).toBe(item.website_url));
});
