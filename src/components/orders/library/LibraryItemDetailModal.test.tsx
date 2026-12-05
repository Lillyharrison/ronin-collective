import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";

const mocks = vi.hoisted(() => ({
  language: "en",
  properties: [] as { id: string; name: string; country: string | null }[],
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ language: mocks.language }),
}));
vi.mock("@/hooks/useScopedProperties", () => ({
  useScopedProperties: () => ({ properties: mocks.properties, loading: false }),
}));

import { LibraryItemDetailModal } from "./LibraryItemDetailModal";

const baseItem: OrderLibraryItem = {
  id: "item-1",
  name: "Dish soap",
  category: "cleaning",
  image_url: "https://example.com/soap.jpg",
  website_url: "https://www.amazon.com/dp/B012345678",
  uk_website_url: "https://www.amazon.co.uk/dp/B012345678",
  asin: "B012345678",
  uk_asin: "B012345678",
  notes: "Use a small amount",
  default_quantity: "2 bottles",
  size: "500 ml",
  purchase: "Supermarket",
  status: "preferred",
  substitutions_allowed: true,
  search_aliases: ["washing up liquid"],
  property_ids: [],
  created_by: "user-1",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

function renderModal(item: Partial<OrderLibraryItem> = {}) {
  return render(
    <LibraryItemDetailModal
      item={{ ...baseItem, ...item }}
      onClose={() => {}}
      onEdit={() => {}}
      canEdit
    />,
  );
}

describe("LibraryItemDetailModal", () => {
  beforeEach(() => {
    mocks.language = "en";
    mocks.properties = [
      { id: "us-1", name: "Moreno", country: "USA" },
      { id: "us-2", name: "Montana", country: "USA" },
      { id: "uk-1", name: "Rockingham", country: "United Kingdom" },
    ];
  });

  it("shows retailer buttons without displaying raw URLs", () => {
    renderModal();
    expect(screen.getByRole("link", { name: "US link" })).toHaveAttribute("href", baseItem.website_url);
    expect(screen.getByRole("link", { name: "UK link" })).toHaveAttribute("href", baseItem.uk_website_url);
    expect(screen.queryByText(baseItem.website_url!)).not.toBeInTheDocument();
    expect(screen.queryByText(baseItem.uk_website_url!)).not.toBeInTheDocument();
  });

  it("only shows link buttons whose links exist", () => {
    const { rerender } = render(
      <LibraryItemDetailModal item={{ ...baseItem, uk_website_url: null }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByRole("link", { name: "US link" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "UK link" })).not.toBeInTheDocument();

    rerender(
      <LibraryItemDetailModal item={{ ...baseItem, website_url: null }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.queryByRole("link", { name: "US link" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "UK link" })).toBeInTheDocument();

    rerender(
      <LibraryItemDetailModal item={{ ...baseItem, website_url: null, uk_website_url: null }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("describes all houses and named houses when neither flag is set", () => {
    const { rerender } = render(
      <LibraryItemDetailModal item={{ ...baseItem, property_ids: [] }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByText("All houses")).toBeInTheDocument();

    rerender(
      <LibraryItemDetailModal item={{ ...baseItem, property_ids: ["us-2", "us-1"] }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByText("Montana, Moreno")).toBeInTheDocument();
  });

  it.each(['en', 'es'])('uses explicit plane and UK-unavailability flags in %s', language => {
    mocks.language = language;
    const { rerender } = render(<LibraryItemDetailModal item={{...baseItem, send_on_plane:true, not_available_in_uk:true}} onClose={() => {}} canEdit={false}/>);
    expect(screen.getByText(language === 'es' ? 'Enviar en el avión de la familia' : 'Send on family plane')).toBeInTheDocument();
    rerender(<LibraryItemDetailModal item={{...baseItem, send_on_plane:false, not_available_in_uk:true, property_ids:['us-1']}} onClose={() => {}} canEdit={false}/>);
    expect(screen.getByText(language === 'es' ? 'No disponible en Reino Unido, solo casas de EE. UU.' : 'Not available in UK, US houses only')).toBeInTheDocument();
    rerender(<LibraryItemDetailModal item={{...baseItem, send_on_plane:false, not_available_in_uk:false}} onClose={() => {}} canEdit={false}/>);
    expect(screen.getByText(language === 'es' ? 'Todas las casas' : 'All houses')).toBeInTheDocument();
  });

  it("lists visible house names and hides names the viewer cannot see", () => {
    const { rerender } = render(
      <LibraryItemDetailModal item={{ ...baseItem, property_ids: ["us-1", "uk-1"] }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByText("Moreno, Rockingham")).toBeInTheDocument();

    rerender(
      <LibraryItemDetailModal item={{ ...baseItem, property_ids: ["us-1", "hidden-house"] }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByText("Specific houses")).toBeInTheDocument();
    expect(screen.queryByText(/Moreno, /)).not.toBeInTheDocument();
  });

  it("uses readable category labels in English and Spanish", () => {
    const { rerender } = render(
      <LibraryItemDetailModal item={{ ...baseItem, category: "food" }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByText("Food & Drink")).toBeInTheDocument();

    mocks.language = "es";
    rerender(
      <LibraryItemDetailModal item={{ ...baseItem, category: "food" }} onClose={() => {}} canEdit={false} />,
    );
    expect(screen.getByText("Comida y bebida")).toBeInTheDocument();
  });

  it("opens and closes the larger image view without closing the item popup", () => {
    renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Zoom image" }));
    const zoomDialog = screen.getByRole("dialog", { name: "Enlarged image" });
    expect(zoomDialog).toBeInTheDocument();
    expect(within(zoomDialog).getByText("Pinch to zoom")).toBeInTheDocument();
    const zoomImage = within(zoomDialog).getByRole("img", { name: baseItem.name });
    fireEvent.touchStart(zoomImage, {
      touches: [{ clientX: 0, clientY: 0 }, { clientX: 100, clientY: 0 }],
      changedTouches: [{ clientX: 0, clientY: 0 }],
    });
    fireEvent.touchMove(zoomImage, {
      touches: [{ clientX: 0, clientY: 0 }, { clientX: 200, clientY: 0 }],
      changedTouches: [{ clientX: 200, clientY: 0 }],
    });
    expect(zoomImage).toHaveStyle({ transform: "scale(2)" });

    fireEvent.click(within(zoomDialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Enlarged image" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: baseItem.name })).toBeInTheDocument();
  });
});
