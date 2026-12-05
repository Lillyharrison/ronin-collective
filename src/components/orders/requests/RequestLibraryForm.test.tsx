import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LibraryItemFormModal } from '../library/LibraryItemFormModal';
import type { HouseRequest } from './logic';
const m = vi.hoisted(() => ({ rpc: vi.fn(), invalidate: vi.fn(), ok: vi.fn(), err: vi.fn(), create: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: m.rpc } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: m.invalidate }) }));
vi.mock('sonner', () => ({ toast: { success: m.ok, error: m.err } }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));
vi.mock('@/hooks/useScopedProperties', () => ({ useScopedProperties: () => ({ properties: [{ id: 'us', name: 'Moreno', country: 'USA' }, { id: 'uk', name: 'London', country: 'United Kingdom' }] }) }));
vi.mock('@/hooks/useOrderLibrary', () => ({ useOrderLibrary: () => ({ createItem: m.create, updateItem: vi.fn(), deleteItem: vi.fn(), uploadImage: vi.fn() }) }));
const row = { id: 'r1', property_id: 'us', name: 'Dish soap', quantity: '2', photo_url: 'https://example.test/soap.jpg' } as HouseRequest;
beforeEach(() => { vi.clearAllMocks(); m.rpc.mockImplementation(async (fn: string) => fn === 'library_similar_items' ? { data: [{ id: 'lib9', name: 'Dish Soap Lemon', image_url: null, size: '500ml' }], error: null } : { data: { item_id: 'x', created: true, linked_requests: 2 }, error: null }); });
const ui = (request = row, done = vi.fn(), close = vi.fn()) => render(<LibraryItemFormModal open item={null} request={request} onDone={done} onClose={close} />);
describe('request full library form', () => {
 it('prefills the request name, quantity, other category, photo and no specific houses', () => { ui(); expect(screen.getAllByDisplayValue('Dish soap')[0]).toBeTruthy(); expect(screen.getByDisplayValue('2')).toBeTruthy(); expect(screen.getByDisplayValue(row.photo_url ?? '')).toBeTruthy(); expect(screen.getAllByRole('combobox')[0].textContent).toBe('Other'); expect(screen.getByRole('button', { name: 'All properties' }).querySelector('svg')).toBeTruthy(); });
 it('starts with a blank name for a Photo request', () => { ui({ ...row, name: 'Photo request' }); expect((screen.getAllByRole('textbox')[1] as HTMLInputElement).value).toBe(''); expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled(); });
 it('saves every field and links through the RPC before refreshing and closing', async () => {
  const done = vi.fn(), close = vi.fn(); ui(row, done, close);
  const fields = screen.getAllByRole('textbox');
  fireEvent.change(fields[1], { target: { value: 'Kitchen soap' } });
  fireEvent.change(fields[4], { target: { value: 'Subscription' } });
  fireEvent.change(screen.getByPlaceholderText('https://…'), { target: { value: 'https://www.amazon.com/dp/B0ABCDEF12' } });
  fireEvent.change(screen.getByLabelText('UK link'), { target: { value: 'https://www.amazon.co.uk/dp/B0UVWXYZ12' } });
  fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: 'Keep chilled' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(m.rpc).toHaveBeenCalledWith('add_request_to_library', expect.objectContaining({ _request_id: 'r1', _name: 'Kitchen soap', _category: 'other', _default_quantity: '2', _asin: 'B0ABCDEF12', _website_url: 'https://www.amazon.com/dp/B0ABCDEF12', _notes: 'Keep chilled', _aliases: ['Dish soap'], _use_existing_item: null, _fields: { image_url: row.photo_url, status: 'preferred', purchase: 'Subscription', uk_website_url: 'https://www.amazon.co.uk/dp/B0UVWXYZ12', uk_asin: 'B0UVWXYZ12', property_ids: [], not_available_in_uk: false, send_on_plane: false } }));
  expect(m.create).not.toHaveBeenCalled(); expect(m.ok).toHaveBeenCalledWith('Added to the library. 2 requests linked.'); expect(m.invalidate).toHaveBeenCalledOnce(); expect(done).toHaveBeenCalledOnce(); expect(done.mock.invocationCallOrder[0]).toBeLessThan(close.mock.invocationCallOrder[0]);
 });
 it('links a request with plane flags, clears hidden UK links, and keeps global visibility', async () => {
  const done = vi.fn(), close = vi.fn(); ui(row, done, close);
  fireEvent.change(screen.getByLabelText('UK link'), { target: { value: 'https://uk.test/soap' } });
  fireEvent.click(screen.getByRole('switch', { name: 'Not available in UK' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Send on family plane' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(m.rpc).toHaveBeenCalledWith('add_request_to_library', expect.objectContaining({ _request_id: 'r1', _fields: expect.objectContaining({ property_ids: [], uk_website_url: null, uk_asin: null, not_available_in_uk: true, send_on_plane: true }) }));
  expect(done).toHaveBeenCalledOnce(); expect(m.create).not.toHaveBeenCalled();
 });
 it('blocks request intake until plane is on without altering mixed house selection', async () => {
  ui(); fireEvent.click(screen.getByRole('button',{name:'Moreno'})); fireEvent.click(screen.getByRole('button',{name:'London'}));
  fireEvent.click(screen.getByRole('switch',{name:'Not available in UK'}));
  expect(screen.getByRole('alert')).toHaveTextContent('Turn on Send on family plane, or untick the London houses');
  expect(screen.getByRole('button',{name:'Save'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Save'})); expect(m.rpc).not.toHaveBeenCalledWith('add_request_to_library',expect.anything());
  fireEvent.click(screen.getByRole('switch',{name:'Send on family plane'})); fireEvent.click(screen.getByRole('button',{name:'Save'}));
  await waitFor(()=>expect(m.rpc).toHaveBeenCalledWith('add_request_to_library',expect.objectContaining({_fields:expect.objectContaining({property_ids:['us','uk'],not_available_in_uk:true,send_on_plane:true,uk_website_url:null,uk_asin:null})})));
 });
 it('request intake clears UK fields and flags when London is unticked', async () => {
  ui(); fireEvent.change(screen.getByLabelText('UK link'),{target:{value:'https://uk.test/soap'}});
  fireEvent.click(screen.getByRole('button',{name:'Moreno'})); fireEvent.click(screen.getByRole('button',{name:'London'}));
  fireEvent.click(screen.getByRole('switch',{name:'Not available in UK'})); fireEvent.click(screen.getByRole('switch',{name:'Send on family plane'}));
  fireEvent.click(screen.getByRole('button',{name:'London'}));
  expect(screen.queryByLabelText('UK link')).toBeNull(); expect(screen.queryByRole('switch',{name:'Not available in UK'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Save'}));
  await waitFor(()=>expect(m.rpc).toHaveBeenCalledWith('add_request_to_library',expect.objectContaining({_fields:expect.objectContaining({property_ids:['us'],not_available_in_uk:false,send_on_plane:false,uk_website_url:null,uk_asin:null})})));
 });
 it('shows duplicate matches and links the chosen existing item without overwriting fields', async () => {
  vi.useFakeTimers(); const done = vi.fn(); ui(row, done);
  await act(async () => { vi.advanceTimersByTime(450); }); vi.useRealTimers();
  expect(m.rpc).toHaveBeenCalledWith('library_similar_items', { _name: 'Dish soap', _property_id: 'us' });
  fireEvent.click(screen.getByRole('button', { name: 'Use this one' })); await waitFor(() => expect(done).toHaveBeenCalled());
  expect(m.rpc).toHaveBeenCalledWith('add_request_to_library', expect.objectContaining({ _request_id: 'r1', _use_existing_item: 'lib9', _aliases: ['Dish soap'] }));
  const call = m.rpc.mock.calls.find(c => c[0] === 'add_request_to_library'); expect(call?.[1]).not.toHaveProperty('_fields'); expect(m.create).not.toHaveBeenCalled();
 });
 it('keeps the form open and shows the server error when save fails', async () => { m.rpc.mockResolvedValue({ data: null, error: { message: 'Already linked' } }); const done = vi.fn(), close = vi.fn(); ui(row, done, close); fireEvent.click(screen.getByRole('button', { name: 'Save' })); await waitFor(() => expect(m.err).toHaveBeenCalledWith('Already linked')); expect(done).not.toHaveBeenCalled(); expect(close).not.toHaveBeenCalled(); expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled(); });
});
