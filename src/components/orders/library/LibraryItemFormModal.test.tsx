import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";
const { createItem, updateItem, propertiesRef } = vi.hoisted(() => ({
  createItem: vi.fn(),
  updateItem: vi.fn(),
  propertiesRef: { current: [] as { id: string; name: string; country: string | null }[] },
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/hooks/useScopedProperties", () => ({ useScopedProperties: () => ({ properties: propertiesRef.current }) }));
vi.mock("@/hooks/useOrderLibrary", () => ({ useOrderLibrary: () => ({ createItem, updateItem, deleteItem: vi.fn(), uploadImage: vi.fn() }) }));
import { LibraryItemFormModal } from "./LibraryItemFormModal";

describe("library editor Amazon code", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    propertiesRef.current = [];
  });
  it("fills from a pasted Amazon link, and validates hand edits", () => {
    render(<LibraryItemFormModal open item={null} onClose={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText("https://…"), { target: { value: "https://www.amazon.com/x/dp/B07XJ8C8F5?ref=a" } });
    const asin = screen.getByLabelText("US Amazon code (ASIN)") as HTMLInputElement;
    expect(asin.value).toBe("B07XJ8C8F5");
    fireEvent.change(asin, { target: { value: "abc" } });
    expect(asin.value).toBe("ABC");
    expect(screen.getByText("Must be 10 letters or digits.")).toBeTruthy();
  });
  it("bare code with no link asks UK or US", () => {
    render(<LibraryItemFormModal open item={null} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("US Amazon code (ASIN)"), { target: { value: "B07XJ8C8F5" } });
    expect(screen.getByText("Which Amazon? UK or US")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "UK (amazon.co.uk)" }));
    expect(screen.getByRole("radio", { name: "UK (amazon.co.uk)" }).getAttribute("aria-checked")).toBe("true");
  });
  const item: OrderLibraryItem = {
    id: "original", name: "Trash bags", category: "cleaning", image_url: "https://example.com/bags.png",
    website_url: "https://www.amazon.com/dp/B07XJ8C8F5", asin: "B07XJ8C8F5", notes: "Kitchen",
    default_quantity: "12", size: "13 gallon", purchase: "Subscription", status: "preferred",
    substitutions_allowed: true, search_aliases: ["bags"], property_ids: ["house-1"],
    created_by: "previous-user", created_at: "2026-01-01", updated_at: "2026-01-01",
  };
  it("duplicates all editable fields through create, never updates the original", async () => {
    createItem.mockResolvedValue({ ...item, id: "new" });
    const onClose = vi.fn();
    render(<LibraryItemFormModal open item={item} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    fireEvent.change(screen.getByDisplayValue("Trash bags (copy)"), { target: { value: "Different bags" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    const { id, created_by, created_at, updated_at, ...fields } = item;
    expect(createItem).toHaveBeenCalledWith({ ...fields, name: "Different bags", uk_website_url: null, uk_asin: null });
    expect(updateItem).not.toHaveBeenCalled();
    expect(item.name).toBe("Trash bags");
  });
  it("keeps the duplicate open when saving fails and allows retry", async () => {
    createItem.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...item, id: "new" });
    const onClose = vi.fn();
    render(<LibraryItemFormModal open item={item} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled());
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(createItem).toHaveBeenCalledTimes(2);
    expect(updateItem).not.toHaveBeenCalled();
  });
});

describe("library editor Not available in UK toggle", () => {
  const savedItem = (property_ids: string[]): OrderLibraryItem => ({
    id: "existing", name: "Dish soap", category: "cleaning", image_url: null,
    website_url: null, asin: null, notes: null, default_quantity: null, size: null,
    purchase: null, status: "preferred", substitutions_allowed: false, search_aliases: [],
    property_ids, created_by: "u", created_at: "2026-01-01", updated_at: "2026-01-01",
  });

  beforeEach(() => {
    vi.clearAllMocks();
    updateItem.mockResolvedValue(savedItem([]));
    propertiesRef.current = [
      { id: "us-1", name: "Montana", country: "USA" },
      { id: "us-2", name: "Grosvenor", country: "USA" },
      { id: "uk-1", name: "Aman", country: "United Kingdom" },
    ];
  });

  const chip = () => screen.getByRole("button", { name: "Not available in UK" });

  it("ticks every US house only, and saves those property ids", async () => {
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(chip());
    expect(chip().getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateItem).toHaveBeenCalled());
    expect(updateItem.mock.calls[0][1].property_ids).toEqual(["us-1", "us-2"]);
  });

  it("tapping it again clears the ticks back to all properties", async () => {
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(chip());
    fireEvent.click(chip());
    expect(chip().getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateItem).toHaveBeenCalled());
    expect(updateItem.mock.calls[0][1].property_ids).toEqual([]);
  });

  it("is not selected once a house outside the US set is ticked", () => {
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(chip());
    fireEvent.click(screen.getByRole("button", { name: "Aman" }));
    expect(chip().getAttribute("aria-pressed")).toBe("false");
  });

  it("stays selected when the saved item already covers exactly the US houses", () => {
    propertiesRef.current = [
      { id: "us-1", name: "Montana", country: "USA" },
      { id: "uk-1", name: "Aman", country: "United Kingdom" },
    ];
    render(<LibraryItemFormModal open item={savedItem(["us-1"])} onClose={() => {}} />);
    expect(chip().getAttribute("aria-pressed")).toBe("true");
  });

  it("is hidden when none of the visible houses is in the USA", () => {
    propertiesRef.current = [{ id: "uk-1", name: "Aman", country: "United Kingdom" }];
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Not available in UK" })).toBeNull();
  });
});
