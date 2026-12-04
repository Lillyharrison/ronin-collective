import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";
const { createItem, updateItem } = vi.hoisted(() => ({ createItem: vi.fn(), updateItem: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/hooks/useScopedProperties", () => ({ useScopedProperties: () => ({ properties: [] }) }));
vi.mock("@/hooks/useOrderLibrary", () => ({ useOrderLibrary: () => ({ createItem, updateItem, deleteItem: vi.fn(), uploadImage: vi.fn() }) }));
import { LibraryItemFormModal } from "./LibraryItemFormModal";

describe("library editor Amazon code", () => {
  beforeEach(() => vi.clearAllMocks());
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
