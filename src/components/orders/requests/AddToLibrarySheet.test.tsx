import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { extractAmazonCode } from '@/lib/amazonCart';
import { addToLibraryArgs } from './addToLibrary';
const m=vi.hoisted(()=>({rpc:vi.fn(),ok:vi.fn(),err:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:m.rpc}}));
vi.mock('@tanstack/react-query',()=>({useQueryClient:()=>({invalidateQueries:vi.fn()})}));
vi.mock('sonner',()=>({toast:{success:m.ok,error:m.err}}));
import { AddToLibrarySheet } from './AddToLibrarySheet';
const row={id:'r1',property_id:'h',name:'Dish soap',quantity:'2',photo_url:null,library_item_id:null} as never;
const ui=(done=vi.fn())=>render(<AddToLibrarySheet row={row} houseName="Moreno" es={false} onClose={()=>{}} onDone={done}/>);
beforeEach(()=>{vi.clearAllMocks();m.rpc.mockImplementation(async(fn:string)=>fn==='library_similar_items'?{data:[{id:'lib9',name:'Dish Soap Lemon',image_url:null,size:'500ml'}],error:null}:{data:{item_id:'x',created:true,linked_requests:2},error:null});});
describe('Amazon code extraction',()=>{
 it.each([['https://www.amazon.com/Some-Thing/dp/B0ABCDEF12/ref=x','B0ABCDEF12'],['https://amazon.co.uk/gp/product/b0abcdef12','B0ABCDEF12'],['https://www.amazon.com/gp/aw/d/B0ABCDEF12?th=1','B0ABCDEF12'],['https://www.amazon.es/s?asin=B0ABCDEF12','B0ABCDEF12'],['b0abcdef12','B0ABCDEF12']])('%s',(i,o)=>expect(extractAmazonCode(i)).toBe(o));
 it.each(['','soap','B0ABC','https://example.com/dp/B0ABCDEF12','https://www.amazon.com/dp/B0ABC'])('rejects %s',i=>expect(extractAmazonCode(i)).toBeNull());
});
describe('add to library sheet',()=>{
 it('maps RPC arguments',()=>expect(addToLibraryArgs('r1',{name:' Soap ',category:'',size:'',defaultQuantity:'2',asin:'B0ABCDEF12',allHouses:true,substitutions:true,aliases:['soap',' ']})).toEqual({_request_id:'r1',_name:'Soap',_category:'other',_size:null,_default_quantity:'2',_asin:'B0ABCDEF12',_website_url:null,_all_houses:true,_substitutions_allowed:true,_aliases:['soap'],_use_existing_item:null,_notes:null}));
 it('prefills from the line',()=>{ui();expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Dish soap');expect((screen.getByLabelText('Default quantity') as HTMLInputElement).value).toBe('2');expect(screen.getByText('This house only: Moreno').getAttribute('aria-checked')).toBe('true');expect(screen.getAllByText('Dish soap').length).toBeGreaterThan(0);});
 it('shows code from a pasted link',()=>{ui();fireEvent.change(screen.getByLabelText('Amazon link or code'),{target:{value:'https://www.amazon.com/dp/B0ABCDEF12'}});expect(screen.getByText('Code: B0ABCDEF12')).toBeTruthy();});
 it('duplicate guard and Use this one links existing item',async()=>{vi.useFakeTimers();const done=vi.fn();ui(done);await act(async()=>{vi.advanceTimersByTime(450);});vi.useRealTimers();
  expect(m.rpc).toHaveBeenCalledWith('library_similar_items',{_name:'Dish soap',_property_id:'h'});await screen.findByText('Already in the library:');
  fireEvent.click(screen.getByRole('button',{name:'Use this one'}));await waitFor(()=>expect(done).toHaveBeenCalled());
  expect(m.rpc).toHaveBeenCalledWith('add_request_to_library',expect.objectContaining({_request_id:'r1',_use_existing_item:'lib9',_aliases:['Dish soap']}));expect(m.ok).toHaveBeenCalledWith('Added to the library. 2 requests linked.');});
 it('bare code needs UK or US and saves a full link',async()=>{ui();fireEvent.change(screen.getByLabelText('Amazon link or code'),{target:{value:'b0abcdef12'}});const save=screen.getByRole('button',{name:'Add to library'});expect((save as HTMLButtonElement).disabled).toBe(true);fireEvent.click(screen.getByRole('radio',{name:'US (amazon.com)'}));fireEvent.click(save);await waitFor(()=>expect(m.rpc).toHaveBeenCalledWith('add_request_to_library',expect.objectContaining({_asin:'B0ABCDEF12',_website_url:'https://www.amazon.com/dp/B0ABCDEF12'})));});
 it('pasted link keeps its own site with no choice',async()=>{ui();fireEvent.change(screen.getByLabelText('Amazon link or code'),{target:{value:'https://www.amazon.co.uk/dp/B0ABCDEF12'}});expect(screen.queryByText('Which Amazon? UK or US')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Add to library'}));await waitFor(()=>expect(m.rpc).toHaveBeenCalledWith('add_request_to_library',expect.objectContaining({_website_url:'https://www.amazon.co.uk/dp/B0ABCDEF12'})));});
 it('shows server message on error',async()=>{m.rpc.mockResolvedValue({data:null,error:{message:'Already linked'}});ui();fireEvent.click(screen.getByRole('button',{name:'Add to library'}));await waitFor(()=>expect(m.err).toHaveBeenCalledWith('Already linked'));});
});
