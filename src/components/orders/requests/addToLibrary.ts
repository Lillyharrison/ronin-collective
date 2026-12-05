import type { NewOrderLibraryItem } from "@/hooks/useOrderLibrary";
export interface AddToLibraryForm { name: string; category: string; size: string; defaultQuantity: string; asin: string | null; websiteUrl?: string | null; allHouses: boolean; substitutions: boolean; aliases: string[] }
const blank = (s: string) => (s.trim() ? s.trim() : null);
export function addToLibraryArgs(requestId: string, f: AddToLibraryForm, useExisting: string | null = null) {
  return { _request_id: requestId, _name: f.name.trim(), _category: f.category || 'other', _size: blank(f.size), _default_quantity: blank(f.defaultQuantity), _asin: f.asin, _website_url: f.websiteUrl ?? null, _all_houses: f.allHouses, _substitutions_allowed: f.substitutions, _aliases: f.aliases.map(a => a.trim()).filter(Boolean), _use_existing_item: useExisting, _notes: null };
}
export const nameKey = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase();
export const addedMessage = (n: number, es: boolean) => es ? `Añadido a la biblioteca. ${n} ${n === 1 ? 'solicitud vinculada' : 'solicitudes vinculadas'}.` : `Added to the library. ${n} ${n === 1 ? 'request' : 'requests'} linked.`;

/** Full form fields use the extended RPC, while linking stays one atomic operation. */
export function fullLibraryArgs(requestId: string, item: NewOrderLibraryItem) {
  return {
    ...addToLibraryArgs(requestId, { name: item.name, category: item.category, size: item.size ?? '', defaultQuantity: item.default_quantity ?? '', asin: item.asin, websiteUrl: item.website_url, allHouses: !(item.property_ids?.length), substitutions: item.substitutions_allowed, aliases: item.search_aliases }),
    _notes: item.notes,
    _fields: { image_url: item.image_url, status: item.status, purchase: item.purchase, uk_website_url: item.uk_website_url ?? null, uk_asin: item.uk_asin ?? null, property_ids: item.property_ids ?? [], not_available_in_uk: item.not_available_in_uk ?? false, send_on_plane: item.send_on_plane ?? false },
  };
}
