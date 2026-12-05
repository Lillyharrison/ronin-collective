import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";
const { createItem, updateItem, propertiesRef } = vi.hoisted(() => ({
  createItem: vi.fn(),
  updateItem: vi.fn(),
  propertiesRef: { current: [] as { id: string; name: string; country: string | null; status?: string | null }[] },
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/hooks/useScopedProperties", () => ({ useScopedProperties: () => ({ properties: propertiesRef.current }) }));
vi.mock("@/hooks/useOrderLibrary", () => ({ useOrderLibrary: () => ({ createItem, updateItem, deleteItem: vi.fn(), uploadImage: vi.fn() }) }));
import { LibraryItemFormModal } from "./LibraryItemFormModal";

describe("library editor Amazon code", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    propertiesRef.current = [{ id: "house-1", name: "House", country: "USA" }];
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
    expect(createItem).toHaveBeenCalledWith({ ...fields, name: "Different bags", uk_website_url: null, uk_asin: null, not_available_in_uk: false, send_on_plane: false });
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

describe("library cascading country questions", () => {
  const savedItem = (property_ids: string[], fields: Partial<OrderLibraryItem> = {}): OrderLibraryItem => ({
    id: "existing", name: "Dish soap", category: "cleaning", image_url: null,
    website_url: "https://us.test/soap", asin: "B0ABCDEF12", uk_website_url: "https://uk.test/soap", uk_asin: "B0UVWXYZ12",
    notes: null, default_quantity: null, size: null, purchase: null, status: "preferred", substitutions_allowed: false, search_aliases: [],
    property_ids, created_by: "u", created_at: "2026-01-01", updated_at: "2026-01-01", ...fields,
  });
  beforeEach(() => {
    vi.clearAllMocks();
    updateItem.mockResolvedValue(savedItem([]));
    propertiesRef.current = [{ id: "us-1", name: "Montana", country: "USA" }, { id: "us-2", name: "Grosvenor", country: "USA" }, { id: "uk-1", name: "Aman", country: "United Kingdom" }];
  });
  const availability = () => screen.getByRole("switch", { name: "Not available in UK" });
  const plane = () => screen.getByRole("switch", { name: "Send on family plane" });
  const save = async () => { fireEvent.click(screen.getByRole("button", { name: "Save" })); await waitFor(() => expect(updateItem).toHaveBeenCalled()); return updateItem.mock.calls[0][1]; };

  it("hides under-construction houses by status without changing All properties", async () => {
    propertiesRef.current[1].status = "under_construction";
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Grosvenor" })).toBeNull();
    expect(screen.getByRole("button", { name: "Montana" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show houses under construction (1)" })).toBeTruthy();
    expect(await save()).toMatchObject({ property_ids: [] });
  });
  it("reveals and collapses construction chips without dropping newly selected houses", async () => {
    propertiesRef.current[1].status = "under_construction";
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Show houses under construction (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Grosvenor" }));
    expect(screen.getByRole("button", { name: "Grosvenor" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Hide houses under construction" }));
    expect(screen.queryByRole("button", { name: "Grosvenor" })).toBeNull();
    expect(await save()).toMatchObject({ property_ids: ["us-2"] });
  });
  it("keeps an already-ticked construction house visible and selected on edit", async () => {
    propertiesRef.current[1].status = "under_construction";
    render(<LibraryItemFormModal open item={savedItem(["us-2"])} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Grosvenor" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: /Show houses under construction/ })).toBeNull();
    expect(await save()).toMatchObject({ property_ids: ["us-2"] });
  });
  it("includes hidden USA houses in Not available in UK auto-selection", async () => {
    propertiesRef.current[1].status = "under_construction";
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(availability());
    expect(screen.queryByRole("button", { name: "Grosvenor" })).toBeNull();
    expect(await save()).toMatchObject({ property_ids: ["us-1", "us-2"], not_available_in_uk: true });
  });
  it("counts hidden houses for country scope and shows a house after its status changes", async () => {
    propertiesRef.current[2].status = "under_construction";
    const edited = savedItem([]);
    const { rerender } = render(<LibraryItemFormModal open item={edited} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Aman" })).toBeNull();
    expect(screen.getByLabelText("UK link")).toBeTruthy();
    propertiesRef.current[2].status = "active";
    rerender(<LibraryItemFormModal open item={edited} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Aman" })).toBeTruthy();
    expect(await save()).toMatchObject({ property_ids: [], uk_website_url: "https://uk.test/soap" });
  });

  it("shows both countries for All properties", () => {
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    expect(screen.getByLabelText("US Amazon code (ASIN)")).toBeTruthy();
    expect(screen.getByLabelText("UK link")).toBeTruthy();
  });
  it("hides US fields for London only and clears them on save", async () => {
    render(<LibraryItemFormModal open item={savedItem(["uk-1"])} onClose={() => {}} />);
    expect(screen.queryByLabelText("US Amazon code (ASIN)")).toBeNull();
    expect(screen.getByLabelText("UK link")).toBeTruthy();
    expect(await save()).toMatchObject({ website_url: null, asin: null, uk_website_url: "https://uk.test/soap", uk_asin: "B0UVWXYZ12", not_available_in_uk: false, send_on_plane: false });
  });
  it("hides the UK section for ordinary US-only selection and clears UK fields and flags", async () => {
    render(<LibraryItemFormModal open item={savedItem(["us-1"])} onClose={() => {}} />);
    expect(screen.queryByLabelText("UK link")).toBeNull();
    expect(screen.queryByRole("switch", { name: "Not available in UK" })).toBeNull();
    expect(await save()).toMatchObject({ uk_website_url: null, uk_asin: null, not_available_in_uk: false, send_on_plane: false });
  });
  it("hides UK fields, reveals plane off, and selects USA houses when previously global", async () => {
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(availability());
    expect(screen.queryByLabelText("UK link")).toBeNull();
    expect(plane()).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Aman" })).toBeDisabled();
    expect(screen.getByText("Hidden from London houses")).toBeTruthy();
    expect(await save()).toMatchObject({ property_ids: ["us-1", "us-2"], uk_website_url: null, uk_asin: null, not_available_in_uk: true, send_on_plane: false });
  });
  it("removes London from a mixed selection without adding other USA houses", async () => {
    render(<LibraryItemFormModal open item={savedItem(["uk-1", "us-2"])} onClose={() => {}} />);
    fireEvent.click(availability());
    expect(await save()).toMatchObject({ property_ids: ["us-2"], not_available_in_uk: true });
  });
  it("plane on restores All properties, allows London, and saves both flags", async () => {
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(availability()); fireEvent.click(plane());
    expect(screen.getByRole("button", { name: "Aman" })).not.toBeDisabled();
    expect(screen.queryByText("Hidden from London houses")).toBeNull();
    expect(await save()).toMatchObject({ property_ids: [], not_available_in_uk: true, send_on_plane: true, uk_website_url: null, uk_asin: null });
  });
  it("restores mixed houses and UK field values when availability is switched off", async () => {
    render(<LibraryItemFormModal open item={savedItem(["uk-1", "us-2"])} onClose={() => {}} />);
    fireEvent.click(availability()); fireEvent.click(plane()); fireEvent.click(plane()); fireEvent.click(availability());
    expect(screen.queryByRole("switch", { name: "Send on family plane" })).toBeNull();
    expect(screen.getByLabelText("UK link")).toHaveValue("https://uk.test/soap");
    expect(await save()).toMatchObject({ property_ids: ["uk-1", "us-2"], not_available_in_uk: false, send_on_plane: false, uk_asin: "B0UVWXYZ12" });
  });
  it("hydrates saved plane delivery on edit and preserves it", async () => {
    render(<LibraryItemFormModal open item={savedItem([], { not_available_in_uk: true, send_on_plane: true, uk_website_url: null, uk_asin: null })} onClose={() => {}} />);
    expect(availability()).toBeChecked(); expect(plane()).toBeChecked();
    expect(await save()).toMatchObject({ property_ids: [], not_available_in_uk: true, send_on_plane: true });
  });
  it("duplicates the hydrated availability flags without updating the original", async () => {
    createItem.mockResolvedValue({ id: "copy" });
    render(<LibraryItemFormModal open item={savedItem([], { not_available_in_uk: true, send_on_plane: true, uk_website_url: null, uk_asin: null })} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(availability()).toBeChecked(); expect(plane()).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(createItem).toHaveBeenCalled());
    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ name: "Dish soap (copy)", property_ids: [], not_available_in_uk: true, send_on_plane: true, uk_website_url: null, uk_asin: null }));
    expect(updateItem).not.toHaveBeenCalled();
  });
  it("hydrates saved hidden-from-London items without losing the UK controls or flags", async () => {
    render(<LibraryItemFormModal open item={savedItem(["us-1"], { not_available_in_uk: true, send_on_plane: false, uk_website_url: null, uk_asin: null })} onClose={() => {}} />);
    expect(availability()).toBeChecked(); expect(plane()).not.toBeChecked();
    expect(await save()).toMatchObject({ property_ids: ["us-1"], not_available_in_uk: true, send_on_plane: false });
  });
  it("ignores invalid hidden UK codes without blocking saving", async () => {
    render(<LibraryItemFormModal open item={savedItem([], { uk_asin: "BAD" })} onClose={() => {}} />);
    fireEvent.click(availability());
    expect(await save()).toMatchObject({ uk_asin: null, uk_website_url: null });
  });
  it("cannot clear the last USA house while plane is off", async () => {
    render(<LibraryItemFormModal open item={savedItem(["us-1", "uk-1"])} onClose={() => {}} />);
    fireEvent.click(availability()); fireEvent.click(screen.getByRole("button", { name: "Montana" }));
    expect(screen.getByRole("button", { name: "All properties" })).toBeDisabled();
    expect(await save()).toMatchObject({ property_ids: ["us-1"] });
  });
  it("keeps saving disabled when the restriction has no eligible USA house", () => {
    propertiesRef.current = [{ id: "uk-1", name: "Aman", country: "United Kingdom" }];
    render(<LibraryItemFormModal open item={savedItem([])} onClose={() => {}} />);
    fireEvent.click(availability());
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.click(plane());
    expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();
  });
});
