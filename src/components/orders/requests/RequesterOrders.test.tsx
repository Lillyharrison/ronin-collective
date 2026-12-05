import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks=vi.hoisted(()=>({es:false,add:true,properties:[{id:'h',name:'Rockingham'}],rows:[] as any[],rpc:vi.fn(),refresh:vi.fn(),insert:vi.fn(),single:vi.fn()}));
vi.mock('@/hooks/usePermissions',()=>({usePermissions:()=>({userId:'me',canAdd:()=>mocks.add})}));
vi.mock('@/contexts/LanguageContext',()=>({useLanguage:()=>({language:mocks.es?'es':'en'})}));
vi.mock('@/hooks/useScopedProperties',()=>({useScopedProperties:()=>({properties:mocks.properties,loading:false})}));
vi.mock('@/contexts/NavigationContext',()=>({useNavigation:()=>({registerBackHandler:()=>{},activePropertyId:null,setActivePropertyId:()=>{}})}));
vi.mock('./useHouseRequests',()=>({REQUEST_ORDER_COLUMNS:'id',useHouseRequests:()=>({rows:mocks.rows,names:new Map([['colleague','Ana']]),counts:{draft:1,requested:1,ordered:1,way:2},refresh:mocks.refresh}),useRequestLibrary:()=>({data:[{id:'soap',name:'Soap',category:'cleaning',size:'500 ml',image_url:null,default_quantity:'2'}]})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mocks.rpc,from:()=>({insert:mocks.insert,select:()=>({in:()=>({limit:async()=>({data:[{id:'o',status:'placed'}]})})})})}}));
import { RequesterOrders } from './RequesterOrders';
const row=(id:string,creator='me',extra:any={})=>({id,property_id:'h',name:id==='1'?'Soap':'Towels',category:'other',quantity:'2',notes:null,created_by:creator,library_item_id:'soap',photo_url:null,urgent:false,status:'draft',order_id:null,created_at:'2026-11-13T10:00:00Z',ordered_at:null,received_at:null,...extra});
function mount(path='/orders'){return render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><RequesterOrders/></QueryClientProvider></MemoryRouter>);}
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();mocks.es=false;mocks.add=true;mocks.properties=[{id:'h',name:'Rockingham'}];mocks.rows=[row('1'),row('2','colleague')];mocks.rpc.mockResolvedValue({data:1,error:null});mocks.insert.mockReturnValue({select:()=>({single:mocks.single})});mocks.single.mockResolvedValue({data:{id:'new'},error:null});});
describe('requester screens',()=>{
  it('does not preselect a remembered house for a multi-property request',()=>{
    mocks.properties.push({id:'h2',name:'Moreno'});
    localStorage.setItem('request-house:me','h2');
    mount('/orders?view=request&house=h2');
    expect(screen.getByRole('combobox')).toHaveTextContent('Select property');
    fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Soap'}});
    expect(screen.getByRole('button',{name:'Add to my list'})).toBeDisabled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('confirm sends all drafts without ids and opens arrivals',async()=>{mocks.rpc.mockResolvedValue({data:{sent:1,batch_id:'b',urgent:false},error:null});mount('/orders?view=list');fireEvent.click(screen.getByRole('button',{name:'Send list (1)'}));expect(screen.getByRole('button',{name:'Keep editing'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Send'}));await waitFor(()=>expect(mocks.rpc).toHaveBeenCalledWith('send_request_list',{_property_id:'h'}));await waitFor(()=>expect(screen.getByRole('heading',{name:'On the way'})).toBeTruthy());});
  it('failed send keeps list and offers retry',async()=>{mocks.rpc.mockResolvedValueOnce({data:null,error:{message:'offline'}});mount('/orders?view=list');fireEvent.click(screen.getByRole('button',{name:'Send list (1)'}));fireEvent.click(screen.getByRole('button',{name:'Send'}));await screen.findByRole('alert');expect(screen.getByRole('button',{name:'Retry'})).toBeTruthy();expect(screen.getByText('Soap × 2')).toBeTruthy();});
  it('empty list has no send action',()=>{mocks.rows=[];mount('/orders?view=list');expect(screen.getByText('Your list is empty. Use Request or Library to add things.')).toBeTruthy();expect(screen.queryByRole('button',{name:/Send list/})).toBeNull();});
  it('sent and ordered groups show colleagues and receipt calls',async()=>{mocks.rows=[row('1','me',{status:'requested',batch_id:'b',sent_at:'2026-11-13T10:00:00Z'}),row('2','colleague',{status:'ordered',order_id:'o'})];mount('/orders?view=way');expect(screen.getByRole('heading',{name:/Sent to the PA/})).toBeTruthy();expect(screen.getByText('Ana')).toBeTruthy();expect(screen.getByRole('button',{name:'Remove Soap'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Remove Towels'})).toBeNull();fireEvent.click(screen.getAllByRole('button',{name:'Arrived'})[0]);await waitFor(()=>expect(mocks.rpc).toHaveBeenCalledWith('confirm_items_received',{_ids:['1']}));});
  it('ordered items without a delivery date show the order date and say delivery is not set',()=>{mocks.rows=[row('1','me',{status:'ordered',order_id:'o',ordered_at:'2026-11-13T10:00:00Z'})];mount('/orders?view=way');expect(screen.getByRole('heading',{name:/delivery date not set/})).toBeTruthy();expect(screen.queryByText(/Being ordered/)).toBeNull();});
  it('ordered items with no order date just say Ordered',()=>{mocks.rows=[row('1','me',{status:'ordered',order_id:'o'})];mount('/orders?view=way');expect(screen.getByRole('heading',{name:'Ordered'})).toBeTruthy();expect(screen.queryByText(/Being ordered/)).toBeNull();});
  it('Spanish ordered heading without a delivery date',()=>{mocks.es=true;mocks.rows=[row('1','me',{status:'ordered',order_id:'o',ordered_at:'2026-11-13T10:00:00Z'})];mount('/orders?view=way');expect(screen.getByRole('heading',{name:/fecha de entrega sin definir/})).toBeTruthy();expect(screen.queryByText(/Se está pidiendo/)).toBeNull();});
  it('Spanish list send and arrival labels',()=>{mocks.es=true;mount('/orders?view=list');fireEvent.click(screen.getByRole('button',{name:'Enviar lista (1)'}));expect(screen.getByRole('button',{name:'Seguir editando'})).toBeTruthy();expect(screen.getByRole('button',{name:'Enviar'})).toBeTruthy();});

  it('single house label has no house picker and tiles show counts',()=>{mount();expect(screen.queryByRole('button',{name:/Rockingham/})).toBeNull();expect(screen.getByRole('button',{name:/My list 1/})).toBeTruthy();expect(screen.getByRole('button',{name:/On the way 2/})).toBeTruthy();});
  it('multiple houses open large-button picker',()=>{mocks.properties.push({id:'h2',name:'Moreno'});mount();fireEvent.click(screen.getByRole('button',{name:/Rockingham/}));expect(screen.getByRole('button',{name:'Moreno'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Moreno'}));expect(localStorage.getItem('request-house:me')).toBe('h2');});
  it('colleague rows remain visible, only own remove and edit are offered',()=>{mount('/orders?view=list');expect(screen.queryByText('Ana')).toBeNull();expect(screen.queryByText('Towels')).toBeNull();expect(screen.getByRole('button',{name:'Remove Soap'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Remove Towels'})).toBeNull();expect(screen.queryByRole('button',{name:'Towels'})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Soap'}));expect(screen.getByRole('button',{name:'Save'})).toBeTruthy();});
  it('library add persists selected quantity and shows added total',async()=>{mount('/orders?view=library');expect(screen.getByText('2 added')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Add Soap'}));fireEvent.click(screen.getByLabelText('Increase quantity'));fireEvent.click(screen.getByRole('button',{name:'Add to my list'}));await waitFor(()=>expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({library_item_id:'soap',quantity:'3',property_id:'h'})));});
  it('Got it calls owner receipt RPC with item id',async()=>{mocks.rows=[row('1','me',{status:'ordered',order_id:'o'})];mount('/orders?view=way');fireEvent.click(screen.getByRole('button',{name:'Arrived'}));await waitFor(()=>expect(mocks.rpc).toHaveBeenCalledWith('confirm_items_received',{_ids:['1']}));expect(mocks.refresh).toHaveBeenCalled();});
  it('Got everything sends every item in the group',async()=>{mocks.rows=[row('1','me',{status:'ordered',order_id:'o'}),row('2','colleague',{status:'ordered',order_id:'o'})];mount('/orders?view=way');fireEvent.click(screen.getByRole('button',{name:'Everything arrived'}));await waitFor(()=>expect(mocks.rpc).toHaveBeenCalledWith('confirm_items_received',{_ids:['1','2']}));});
  it('Spanish requester navigation',()=>{mocks.es=true;mount();for(const label of ['Pedir','Biblioteca','Mi lista','En camino'])expect(screen.getByRole('button',{name:new RegExp(label)})).toBeTruthy();});
});

it('without Add, Request and library add controls are hidden while browsing stays available',()=>{
 mocks.add=false;const home=mount();expect(screen.queryByRole('button',{name:/^Request/})).toBeNull();expect(screen.getByRole('button',{name:/Library/})).toBeTruthy();home.unmount();
 mount('/orders?view=library');expect(screen.getByText('Soap')).toBeTruthy();expect(screen.queryByRole('button',{name:'Add Soap'})).toBeNull();
});
it('without Add a request shortcut returns to the tile home',()=>{mocks.add=false;mount('/orders?view=request');expect(screen.getByRole('button',{name:/Library/})).toBeTruthy();expect(screen.queryByRole('button',{name:'Add to my list'})).toBeNull();});
