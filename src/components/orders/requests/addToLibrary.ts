export interface AddToLibraryForm { name: string; category: string; size: string; defaultQuantity: string; asin: string | null; websiteUrl?: string | null; allHouses: boolean; substitutions: boolean; aliases: string[] }
const blank = (s: string) => (s.trim() ? s.trim() : null);
export function addToLibraryArgs(requestId: string, f: AddToLibraryForm, useExisting: string | null = null) {
  return { _request_id: requestId, _name: f.name.trim(), _category: f.category || 'other', _size: blank(f.size), _default_quantity: blank(f.defaultQuantity), _asin: f.asin, _website_url: f.websiteUrl ?? null, _all_houses: f.allHouses, _substitutions_allowed: f.substitutions, _aliases: f.aliases.map(a => a.trim()).filter(Boolean), _use_existing_item: useExisting, _notes: null };
}
export const nameKey = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase();
export const addedMessage = (n: number, es: boolean) => es ? `Añadido a la biblioteca. ${n} ${n === 1 ? 'solicitud vinculada' : 'solicitudes vinculadas'}.` : `Added to the library. ${n} ${n === 1 ? 'request' : 'requests'} linked.`;
