import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({add:true,insert:vi.fn(),update:vi.fn(),single:vi.fn(),saved:vi.fn(),close:vi.fn(),rpc:vi.fn(),upload:vi.fn(),compress:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mock.rpc,from:()=>({insert:mock.insert,update:mock.update}),storage:{from:()=>({upload:mock.upload,getPublicUrl:()=>({data:{publicUrl:'https://example.test/request.jpg'}})})}}}));
vi.mock('./logic',async importOriginal=>({...await importOriginal<typeof import('./logic')>(),compressRequestPhoto:mock.compress}));
vi.mock('@/hooks/usePermissions',()=>({usePermissions:()=>({canAdd:()=>mock.add})}));
import { RequestEditSheet, RequestScreen } from './RequestForms';
beforeEach(()=>{vi.clearAllMocks();mock.add=true;const q={eq:()=>q,select:()=>q,single:mock.single};mock.insert.mockReturnValue(q);mock.update.mockReturnValue(q);mock.single.mockResolvedValue({data:{id:'saved'},error:null});mock.rpc.mockResolvedValue({data:{sent:1},error:null});});
describe('request forms',()=>{
  it('defaults the only visible property and saves to that property',async()=>{
    render(<RequestScreen properties={[{id:'a',name:'Rockingham'}]} userId="me" es={false} onSent={mock.saved}/>);
    expect(screen.getByRole('combobox')).toHaveTextContent('Rockingham');
    fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Soap'}});
    fireEvent.click(screen.getByRole('button',{name:'Add to my list'}));
    await waitFor(()=>expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({property_id:'a'})));
  });
  it('requires a deliberate property selection for multiple houses before saving or urgent sending',async()=>{
    HTMLElement.prototype.scrollIntoView = vi.fn();
    render(<RequestScreen properties={[{id:'a',name:'Rockingham'},{id:'b',name:'Moreno'}]} userId="me" es={false} onSent={mock.saved}/>);
    fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Soap'}});
    expect(screen.getByRole('combobox')).toHaveTextContent('Select property');
    expect(screen.getByRole('button',{name:'Add to my list'})).toBeDisabled();
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button',{name:'Send now'}));
    expect(mock.insert).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('combobox'),{key:'ArrowDown'});
    fireEvent.click(await screen.findByRole('option',{name:'Moreno'}));
    fireEvent.click(screen.getByRole('button',{name:'Send now'}));
    await waitFor(()=>expect(mock.saved).toHaveBeenCalledWith(true,'b'));
    expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({property_id:'b'}));
    expect(mock.rpc).toHaveBeenCalledWith('send_request_list',{_property_id:'b',_ids:['saved']});
  });
  it('does not save when no visible property exists',()=>{
    render(<RequestScreen properties={[]} userId="me" es={false} onSent={mock.saved}/>);
    fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Soap'}});
    fireEvent.click(screen.getByRole('button',{name:'Add to my list'}));
    expect(mock.insert).not.toHaveBeenCalled();
  });
  it('saves a photo from the unified device picker using the existing request upload',async()=>{
    Object.defineProperty(URL,'createObjectURL',{configurable:true,value:vi.fn(()=> 'blob:request-preview')});
    Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:vi.fn()});
    const compressed=new Blob(['compressed'],{type:'image/jpeg'});
    mock.compress.mockResolvedValue(compressed);mock.upload.mockResolvedValue({error:null});
    render(<RequestScreen properties={[{id:"a",name:"Rockingham"}]} userId="me" es={false} onSent={mock.saved}/>);
    const file=new File(['photo'],'phone.jpg',{type:'image/jpeg'});
    const picker = screen.getByLabelText('Add photo');
    expect(picker).not.toHaveAttribute('capture');
    const openPicker = vi.spyOn(picker, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Tap to add a photo' }));
    expect(openPicker).toHaveBeenCalledOnce();
    fireEvent.change(picker,{target:{files:[file]}});
    expect(await screen.findByRole('img',{name:'Request photo'})).toHaveAttribute('src','blob:request-preview');
    fireEvent.click(screen.getByRole('button',{name:'Add to my list'}));
    await waitFor(()=>expect(mock.saved).toHaveBeenCalledWith(false,"a"));
    expect(mock.compress).toHaveBeenCalledWith(file);
    expect(mock.upload).toHaveBeenCalledWith(expect.any(String),compressed,{contentType:'image/jpeg',upsert:false});
    expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({photo_url:'https://example.test/request.jpg',property_id:'a',created_by:'me'}));
  });
  it('urgent send only sends the inserted draft and retries without another insert',async()=>{render(<RequestScreen properties={[{id:"a",name:"Rockingham"}]} userId="me" es={false} onSent={mock.saved}/>);fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Urgent soap'}});fireEvent.click(screen.getByRole('switch'));mock.rpc.mockResolvedValueOnce({data:null,error:{message:'offline'}});fireEvent.click(screen.getByRole('button',{name:'Send now'}));await screen.findByRole('alert');fireEvent.click(screen.getByRole('button',{name:'Retry'}));await waitFor(()=>expect(mock.saved).toHaveBeenCalledWith(true,"a"));expect(mock.insert).toHaveBeenCalledTimes(1);expect(mock.insert.mock.calls[0][0]).not.toHaveProperty('status');expect(mock.rpc).toHaveBeenCalledWith('send_request_list',{_property_id:'a',_ids:['saved']});});
  it('Spanish urgent action',()=>{render(<RequestScreen properties={[{id:"a",name:"Rockingham"}]} userId="me" es onSent={mock.saved}/>);expect(screen.getByRole('button',{name:'Añadir a mi lista'})).toBeDisabled();fireEvent.click(screen.getByRole('switch'));expect(screen.getByRole('button',{name:'Enviar ya'})).toBeDisabled();});

  it('sends named request with quantity, house and author',async()=>{
    render(<RequestScreen properties={[{id:"a",name:"Rockingham"}]} userId="me" es={false} onSent={mock.saved}/>);
    expect((screen.getByRole('button',{name:'Add to my list'}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Towels'}});
    fireEvent.click(screen.getByLabelText('Increase quantity'));fireEvent.click(screen.getByRole('button',{name:'Add to my list'}));
    await waitFor(()=>expect(mock.saved).toHaveBeenCalledWith(false,"a"));expect(mock.rpc).not.toHaveBeenCalled();expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({name:'Towels',quantity:'2',property_id:'a',created_by:'me'}));
  });
  it('failed request keeps text and permits retry',async()=>{mock.single.mockResolvedValueOnce({data:null,error:{message:'offline'}});render(<RequestScreen properties={[{id:"a",name:"Rockingham"}]} userId="me" es={false} onSent={mock.saved}/>);fireEvent.change(screen.getByLabelText('What is it? (optional)'),{target:{value:'Towels'}});fireEvent.click(screen.getByRole('button',{name:'Add to my list'}));await screen.findByRole('alert');expect((screen.getByLabelText('What is it? (optional)') as HTMLInputElement).value).toBe('Towels');fireEvent.click(screen.getByRole('button',{name:'Retry'}));await waitFor(()=>expect(mock.saved).toHaveBeenCalled());});
  it('library sheet begins at default and saves chosen units',async()=>{render(<RequestEditSheet item={{id:'i',name:'Soap',category:'cleaning',image_url:null,size:null,default_quantity:'3'}} houseId="a" userId="me" es={true} onSaved={mock.saved} onClose={mock.close}/>);fireEvent.click(screen.getByLabelText('Más'));fireEvent.click(screen.getByRole('button',{name:'Añadir a mi lista'}));await waitFor(()=>expect(mock.saved).toHaveBeenCalled());expect(mock.insert).toHaveBeenCalledWith(expect.objectContaining({quantity:'4',library_item_id:'i',category:'cleaning'}));});
});

it('request creation and library insert sheet do not render without Add',()=>{
 mock.add=false;const first=render(<RequestScreen properties={[{id:"a",name:"Rockingham"}]} userId="me" es={false} onSent={mock.saved}/>);expect(first.container).toBeEmptyDOMElement();first.unmount();
 render(<RequestEditSheet item={{id:'i',name:'Soap',category:'cleaning',image_url:null,size:null,default_quantity:'1'}} houseId="a" userId="me" es={false} onSaved={mock.saved} onClose={mock.close}/>);
 expect(screen.queryByRole('button',{name:'Add to my list'})).toBeNull();expect(mock.insert).not.toHaveBeenCalled();
});
