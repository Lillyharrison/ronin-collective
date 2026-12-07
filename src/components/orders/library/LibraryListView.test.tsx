import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";

const mocks = vi.hoisted(() => ({ language: "en" }));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: mocks.language }),
}));

import { LibraryListHeader } from "./LibraryListHeader";
import { LibraryItemRow } from "./LibraryItemRow";

const baseItem: OrderLibraryItem = {
  id: "item-1",
  name: "Dish soap",
  category: "cleaning",
  image_url: "https://example.com/soap.jpg",
  website_url: "https://www.amazon.com/dp/B012345678",
  uk_website_url: null,
  asin: "B012345678",
  uk_asin: null,
  notes: "Use a small amount",
  default_quantity: "2 bottles",
  size: "500 ml",
  purchase: "Supermarket",
  status: "preferred",
  substitutions_allowed: true,
  search_aliases: [],
  property_ids: [],
  created_by: "user-1",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

describe("library list view columns", () => {
  beforeEach(() => {
    mocks.language = "en";
  });

  it("has no Purchase column in the header", () => {
    render(
      <LibraryListHeader sortKey="name" sortDir="asc" onSort={() => {}} />,
    );

    expect(screen.queryByText("Purchase")).not.toBeInTheDocument();
    expect(screen.queryByText("Compra")).not.toBeInTheDocument();
    expect(screen.getByText("Item")).toBeInTheDocument();
    expect(screen.getByText("Qty")).toBeInTheDocument();
    expect(screen.getByText("Size")).toBeInTheDocument();
    expect(screen.getByText("Sub")).toBeInTheDocument();
    expect(screen.getByText("Notes")).toBeInTheDocument();
  });

  it("hides the purchase value in the row but keeps the other fields", () => {
    render(<LibraryItemRow item={baseItem} onOpen={() => {}} />);

    expect(screen.queryByText("Supermarket")).not.toBeInTheDocument();
    expect(screen.getByText(/Dish soap/)).toBeInTheDocument();
    expect(screen.getByText("2 bottles")).toBeInTheDocument();
    expect(screen.getByText("500 ml")).toBeInTheDocument();
    expect(screen.getByText("Use a small amount")).toBeInTheDocument();
  });

  it("keeps the header and the row on the same number of columns", () => {
    const header = render(
      <LibraryListHeader sortKey="name" sortDir="asc" onSort={() => {}} />,
    );
    const row = render(<LibraryItemRow item={baseItem} onOpen={() => {}} />);

    const headerCells = header.container.firstElementChild?.childElementCount;
    const rowCells = row.container.firstElementChild?.childElementCount;
    expect(headerCells).toBe(8);
    expect(rowCells).toBe(headerCells);
  });

  it("shows no Purchase heading in Spanish either", () => {
    mocks.language = "es";
    render(
      <LibraryListHeader sortKey="name" sortDir="asc" onSort={() => {}} />,
    );

    expect(screen.queryByText("Compra")).not.toBeInTheDocument();
    expect(screen.queryByText("Purchase")).not.toBeInTheDocument();
    expect(screen.getByText("Artículo")).toBeInTheDocument();
    expect(screen.getByText("Notas")).toBeInTheDocument();
  });
});
