import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { RetailerLinksView } from "./AmazonCartButton";

const lib = new Map([["a", { asin: "B000000001" }], ["b", { asin: null, website_url: "https://www.harrods.com/olive-oil" }], ["c", { asin: null, website_url: null }]]);
const lines = [{ library_item_id: "a", name: "Paper towels", quantity: "3" }, { library_item_id: "b", name: "Olive oil" }, { library_item_id: "c", name: "Soap" }];

describe("Go to retailer", () => {
  it("lists every item with a per-item link or No link saved", () => {
    render(<RetailerLinksView lines={lines} lib={lib} />);
    fireEvent.click(screen.getByText("Go to retailer"));
    expect(screen.getByText("Where to buy")).toBeTruthy();
    const amazon = screen.getByText("Go to amazon.co.uk").closest("a")!;
    expect(amazon.getAttribute("href")).toBe("https://www.amazon.co.uk/dp/B000000001");
    expect(amazon.getAttribute("rel")).toBe("noopener noreferrer");
    expect(amazon.getAttribute("target")).toBe("_blank");
    expect(screen.getByText("Go to harrods.com").closest("a")!.getAttribute("href")).toBe("https://www.harrods.com/olive-oil");
    expect(screen.getByText("No link saved")).toBeTruthy();
  });
  it("hides when required and no item has a link", () => {
    render(<RetailerLinksView requireLink lines={[lines[2]]} lib={lib} />);
    expect(screen.queryByText("Go to retailer")).toBeNull();
  });
  it("offers mark-as-placed only after opening a link", () => {
    const onMarkPlaced = vi.fn();
    render(<RetailerLinksView lines={lines} lib={lib} onMarkPlaced={onMarkPlaced} />);
    fireEvent.click(screen.getByText("Go to retailer"));
    expect(screen.queryByText(/mark as placed/)).toBeNull();
    fireEvent.click(screen.getByText("Go to harrods.com"));
    fireEvent.click(screen.getByText(/mark as placed/));
    expect(onMarkPlaced).toHaveBeenCalled();
  });
});
