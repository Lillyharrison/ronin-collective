import { addedCount, photoRequestName } from "@/lib/spanishDisplay";
import { useContentTranslation, TranslationNotice } from "@/components/ContentTranslation";
import './requests.css';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, Grid2X2, ClipboardList, Truck, MapPin, Package, X, ChevronDown, MoreHorizontal } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { usePermissions } from '@/hooks/usePermissions';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { useScopedProperties } from '@/hooks/useScopedProperties';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { type Order } from '@/components/orders/OrderDetailModal';
import { RequestScreen, RequestEditSheet } from './RequestForms';
import { addedQuantity, arrivalGroups, ownDrafts, sendListArgs, canChangeRequest, displayDelivery, displaySentDate, librarySections, type HouseRequest, type RequestLibraryItem } from './logic';
import { REQUEST_ORDER_COLUMNS, useHouseRequests, useRequestLibrary } from './useHouseRequests';

const categoryLabels: Record<string, [string,string]> = {food:['Food & Drink','Comida y bebida'],cleaning:['Cleaning','Limpieza'],supplies:['Supplies','Suministros'],personal:['Personal Care','Cuidado personal'],laundry:['Laundry','Lavandería'],tech:['Tech & Electronics','Tecnología'],other:['Other','Otro']};
export type RequestView = 'home'|'request'|'library'|'list'|'way';
export function RequestThumbnail({ row, library, onClick }: {row:HouseRequest;library:RequestLibraryItem[];onClick?:()=>void}) {
  const url = row.photo_url ?? library.find(i=>i.id===row.library_item_id)?.image_url;
  const image = url ? <img src={url} alt={row.name} className="h-16 w-16 object-cover rounded-lg"/> : <Package className="h-8 w-8 text-muted-foreground"/>;
  return onClick && url ? <Button variant="ghost" size="icon" className="h-16 w-16 shrink-0" onClick={onClick} aria-label={row.name}>{image}</Button> : <div className="h-16 w-16 shrink-0 flex items-center justify-center bg-muted rounded-lg">{image}</div>;
}
export function RequesterOrders({ management = false, onExit, onMore, moreCount = 0 }: { management?: boolean; onExit?:()=>void; onMore?:()=>void; moreCount?:number }) {
  const { userId, canAdd, canEdit } = usePermissions(); const canRequest = canAdd("orders"); const { language } = useLanguage(); const es=language==='es';
  const {properties,loading:housesLoading}=useScopedProperties(); const [params,setParams]=useSearchParams();
  const {registerBackHandler,activePropertyId,setActivePropertyId}=useNavigation();
  const [chosen,setChosen]=useState(()=>activePropertyId ?? params.get('house') ?? (userId ? localStorage.getItem(`request-house:${userId}`) : null));
  const house=properties.find(p=>p.id===chosen) ?? properties[0];
  const initial = params.get('view');
  const [view,setView]=useState<RequestView>((initial==='request'&&canRequest)||initial==='library'||initial==='list'||initial==='way' ? initial : params.has('order') ? 'way' : management && canRequest ? 'request' : 'home');
  useEffect(()=>{if(view==='request'&&!canRequest)setView('home');},[view,canRequest]);
  const [wayList,setWayList]=useState<'ordered'|'waiting'|null>(null);
  const [receiving,setReceiving]=useState<{rows:HouseRequest[];all:boolean}|null>(null);
  const receiptLock=useRef(false);
  useEffect(()=>{setWayList(null);setReceiving(null);},[view,house?.id]);
  const [picker,setPicker]=useState(false); const [search,setSearch]=useState(''); const [category,setCategory]=useState('');
  const [editing,setEditing]=useState<HouseRequest|null>(null); const [adding,setAdding]=useState<RequestLibraryItem|null>(null);
  const [sendingList,setSendingList]=useState(false); const [sendError,setSendError]=useState('');
  const [removing,setRemoving]=useState<HouseRequest|null>(null); const [busy,setBusy]=useState(false);
  const data=useHouseRequests(house?.id ?? null); const library=useRequestLibrary(userId); const items=library.data ?? [];
  const countryIds=[...new Set([...properties.map(p=>p.id),...items.flatMap(i=>i.property_ids??[])])].sort();
  const countries=useQuery({queryKey:['library-house-countries',userId,countryIds.join(',')],enabled:view==='library'&&properties.length>1,staleTime:300_000,queryFn:async()=>{const{data,error}=await supabase.from('properties').select('id,country').in('id',countryIds).limit(countryIds.length||1);if(error)throw error;return new Map((data??[]).map(r=>[r.id as string,r.country as string|null]));}});
  const content=useContentTranslation(view === "library" ? items.filter(i=>(!category||i.category===category)&&i.name.toLowerCase().includes(search.toLowerCase())).flatMap(i=>[i.name,i.notes??"",i.size??""]) : view === "list" || view === "way" ? data.rows.filter(r=>view === "list" ? r.status === "draft" && r.created_by === userId : r.status !== "draft").flatMap(r=>[r.name === "Photo request" ? "" : r.name,r.notes??""]) : []);
  const text=(s:string|null|undefined)=>content.text(photoRequestName(s??"",es));
  useEffect(()=>{if(activePropertyId)setActivePropertyId(null);},[]);
  useEffect(()=>{if(house && userId){localStorage.setItem(`request-house:${userId}`,house.id);}},[house?.id,userId]);
  useEffect(()=>{const h=params.get('house');if(h)setChosen(h); const v=params.get('view'); if(v==='request'||v==='library'||v==='list'||v==='way')setView(v==='request'&&!canRequest?'home':v); else if(params.has('order'))setView('way');},[params,canRequest]);
  const go=(v:RequestView)=>{if(v==='request'&&!canRequest)return;setWayList(null);setView(v); const q=new URLSearchParams(params);q.delete('order');q.set('view',v);setParams(q,{replace:true});};
  useEffect(()=>{registerBackHandler(()=>{if(receiptLock.current)return true;if(receiving){setReceiving(null);return true;}if(adding||editing||removing||picker||sendingList){setAdding(null);setEditing(null);setRemoving(null);setPicker(false);setSendingList(false);return true;}if(view==='way'&&wayList){setWayList(null);return true;}if(view!=='home'){if(management)onExit?.();else go('home');return true;}return false;});return()=>registerBackHandler(null);},[view,wayList,receiving,adding,editing,removing,picker,sendingList,registerBackHandler]);
  const orderIds=[...new Set(data.rows.map(r=>r.order_id).filter((id):id is string=>!!id))];
  const orders=useQuery({queryKey:['request-orders',userId,house?.id,orderIds],enabled:!!house && !!orderIds.length,queryFn:async()=>{
    const {data:rows,error}=await supabase.from('orders').select(REQUEST_ORDER_COLUMNS).in('id',orderIds).limit(orderIds.length);if(error)throw error;return rows as unknown as Order[];
  }});
  // An order deep link resolves its house through the caller's access, not the previous house choice.
  useEffect(()=>{const id=params.get('order');if(!id)return;let alive=true; supabase.from('orders').select('property_id').eq('id',id).maybeSingle().then(({data:row})=>{if(alive&&row?.property_id)setChosen(row.property_id);});return()=>{alive=false;};},[params.get('order')]);
  const undoReceive=async(ids:string[])=>{
    if(receiptLock.current)return;receiptLock.current=true;setBusy(true);
    try{const{data:count,error}=await supabase.rpc('undo_items_received',{_ids:ids});if(error||!count)throw error??new Error('Nothing restored');await data.refresh();toast.success(es?'Marcado como no llegado':'Marked as not arrived');}
    catch{toast.error(es?'No se pudo deshacer. Vuelve a intentarlo.':'Could not undo. Please try again.');}
    finally{receiptLock.current=false;setBusy(false);}
  };
  const receive=async()=>{
    if(!receiving||receiptLock.current)return;
    const ids=receiving.rows.map(r=>r.id);receiptLock.current=true;setBusy(true);
    try{const{data:count,error}=await supabase.rpc('confirm_items_received',{_ids:ids});if(error||!count)throw error??new Error('Nothing confirmed');await data.refresh();setReceiving(null);toast.success(es?'Recibido':'Received',{duration:10000,action:{label:es?'Deshacer':'Undo',onClick:()=>{void undoReceive(ids);}}});}
    catch{toast.error(es?'No se pudo confirmar. Vuelve a intentarlo.':'Could not confirm. Please try again.');}
    finally{receiptLock.current=false;setBusy(false);}
  };
  const back=()=>{if(busy)return;if(view==='way'&&wayList){setWayList(null);return;}management?onExit?.():go('home');};
  const remove=async()=>{if(!removing||!canChangeRequest(removing,userId)||busy)return;setBusy(true);try{const{data:row,error}=await supabase.from('shopping_list_items').delete().eq('id',removing.id).eq('created_by',userId).eq('status',removing.status).select('id').single();if(error||!row)throw error;await data.refresh();setRemoving(null);}catch{toast.error(es?'No se pudo quitar. Vuelve a intentarlo.':'Could not remove. Please try again.');}finally{setBusy(false);}};
  const labels={home:es?'Pedidos':'Orders',request:es?'Pedir':'Request',library:es?'Biblioteca':'Library',list:es?'Mi lista':'My list',way:es?'En camino':'On the way'};
  if(housesLoading)return <p className="p-5">{es?'Cargando…':'Loading…'}</p>;
  if(!house||!userId)return <p className="p-5 text-muted-foreground">{es?'Aún no tienes una casa asignada.':'No house is assigned to you yet.'}</p>;
  const list=ownDrafts(data.rows,house.id,userId);
  const sendList=async()=>{if(busy)return;setBusy(true);setSendError('');try{const{data:result,error}=await supabase.rpc('send_request_list',sendListArgs(house.id));if(error||!result)throw error;await data.refresh();setSendingList(false);toast.success(es?'Enviado. La PA tiene tu lista.':'Sent. The PA has your list.');go('way');}catch{setSendError(es?'No se pudo enviar. Tu lista sigue aquí. Comprueba tu conexión y reintenta.':'Could not send. Your list is still here. Check your connection and retry.');}finally{setBusy(false);}};
  const titles=[['request',Camera,'text-gold bg-gold/10',es?'Haz una foto de lo que necesitas':'Take a photo of what you need'],['library',Grid2X2,'text-status-done bg-status-done/10',es?'Elige de la lista':'Pick it from the list'],['list',ClipboardList,'request-amber',es?'Revisa lo que añadiste':'Check what you added'],['way',Truck,'request-blue',es?'Mira lo que llega':'See what is arriving']] as const;
  return <div className="mx-auto w-full max-w-2xl lg:max-w-[1400px] lg:px-6 px-4 py-5 pb-28 text-base min-w-0">
    <header className="requester-orders-header flex items-center justify-between gap-2 mb-6"><div className="flex items-center min-w-0 gap-2">{view!=='home'&&<Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={es?'Volver':'Back'} onClick={back}><ArrowLeft/></Button>}<h1 className="font-display text-3xl break-words">{labels[view]}</h1></div>
      {view!=='request' && (properties.length>1 ? <Button variant="outline" className="min-h-11 h-auto whitespace-normal max-w-[55%] text-base" onClick={()=>setPicker(true)}><MapPin className="shrink-0"/><span className="break-words">{house.name}</span><ChevronDown className="shrink-0"/></Button> : <span className="text-gold flex items-center gap-2 max-w-[50%] break-words"><MapPin className="shrink-0" size={18}/>{house.name}</span>)}
    </header>
    <TranslationNotice value={content}/>
    {view==='home' ? <div className="mx-auto w-full max-w-[560px]"><div className="requester-order-tiles grid grid-cols-2 gap-3">{titles.filter(([key])=>key!=='request'||canRequest).map(([key,Icon,color,subtitle])=><Button key={key} variant="outline" className={`aspect-square h-auto w-full min-w-0 p-3 flex-col gap-3 whitespace-normal justify-center ${color}`} onClick={()=>go(key)}><Icon className="!h-10 !w-10 shrink-0"/><span className="text-xl font-display">{labels[key]}{(key==='list'||key==='way')&&<span className="ml-2 rounded-full bg-background px-2 text-base">{key==='list'?data.counts.draft:data.counts.way}</span>}</span><span className="text-sm font-normal leading-snug">{subtitle}</span></Button>)}</div>{onMore&&<Button variant="outline" className="mt-4 w-full min-h-12 text-lg gap-2" onClick={onMore}><MoreHorizontal className="shrink-0"/>{es?'Más':'More'}{moreCount>0&&<span aria-label={es?`${moreCount} listas esperando`:`${moreCount} lists waiting`} className="ml-1 rounded-full bg-gold text-charcoal px-2 text-base">{moreCount}</span>}</Button>}</div> : null}
    {view==='request'&&canRequest&&<RequestScreen properties={properties} userId={userId} es={es} onSent={(urgent,propertyId)=>{setChosen(propertyId);void data.refresh();if(!urgent&&management){onExit?.();return;}const q=new URLSearchParams(params);q.delete('order');q.set('house',propertyId);q.set('view',urgent?'way':'home');setView(urgent?'way':'home');setParams(q,{replace:true});}}/>}
    {data.isError && view!=='request' && <div role="alert" className="my-4"><p>{es?'No se pudo cargar la lista.':'Could not load the list.'}</p><Button variant="outline" className="min-h-11" onClick={()=>{void data.refetch();}}>{es?'Reintentar':'Retry'}</Button></div>}
    {view==='library'&&<>
      <Input aria-label={es?'Buscar en biblioteca':'Search library'} placeholder={es?'Buscar':'Search'} className="text-base h-12" value={search} onChange={e=>setSearch(e.target.value)}/>
      <div className="flex flex-wrap gap-2 my-4">{['',...new Set(items.map(i=>i.category))].map(c=><Button key={c} variant={category===c?'default':'outline'} className="min-h-11 h-auto whitespace-normal text-base" onClick={()=>setCategory(c)}>{c ? categoryLabels[c]?.[es?1:0] ?? c : (es?'Todo':'All')}</Button>)}</div>
      {library.isError&&<Button variant="outline" onClick={()=>{void library.refetch();}}>{es?'Reintentar':'Retry'}</Button>}
      {(()=>{const shown=items.filter(i=>(!category||i.category===category)&&i.name.toLowerCase().includes(search.toLowerCase()));const card=(i:typeof items[number])=>{const n=addedQuantity(data.rows,house.id,i.id,userId);return <article key={i.id} className="border border-border rounded-lg overflow-hidden min-w-0 bg-card">
        {i.image_url?<img src={i.image_url} alt={text(i.name)} className="aspect-square w-full object-cover"/>:<div className="aspect-square flex items-center justify-center bg-muted"><Package className="h-12 w-12 text-muted-foreground"/></div>}
        <div className="p-3"><h2 className="break-words">{text(i.name)}</h2>{i.notes&&<p className="text-sm text-muted-foreground break-words">{text(i.notes)}</p>}{i.size&&<p className="text-sm text-muted-foreground break-words">{text(i.size)}</p>}{n>0&&<p className="text-status-done bg-status-done/10 rounded-full px-2 py-1 text-sm mt-2 inline-block">{addedCount(n,es)}</p>}{canRequest&&<Button className="w-full min-h-12 mt-3" aria-label={`${es?'Añadir':'Add'} ${text(i.name)}`} onClick={()=>setAdding(i)}>+</Button>}</div></article>;};const sections=librarySections(shown,id=>countries.data?.get(id),properties.map(p=>p.id),house?.id,es);return sections?<div className="space-y-6">{sections.map(sec=><section key={sec.key}><h2 className="font-display text-xl break-words mb-3">{sec.title}</h2><div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">{sec.items.map(card)}</div></section>)}</div>:<div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">{shown.map(card)}</div>;})()}
      <div className="fixed bottom-20 left-4 right-4 z-20 mx-auto max-w-xl"><Button className="w-full min-h-14 text-base" onClick={()=>go('list')}>{es?'Ver Mi lista':'View My list'} ({data.counts.draft})</Button></div>
    </>}
    {view==='list'&&<><div className="space-y-3">{!data.isLoading&&!list.length&&<p className="text-muted-foreground">{es?'Tu lista está vacía. Usa Pedir o Biblioteca para añadir cosas.':'Your list is empty. Use Request or Library to add things.'}</p>}{list.map(r=><article key={r.id} className="flex gap-3 border-b border-border py-3 min-w-0">
      <RequestThumbnail row={r} library={items}/><div className="flex-1 min-w-0">{canChangeRequest(r,userId)?<Button variant="ghost" className="p-0 h-auto min-h-11 justify-start whitespace-normal text-left text-base w-full" onClick={()=>setEditing(r)}>{text(r.name)}</Button>:<h2 className="break-words">{text(r.name)}</h2>}<p>× {r.quantity||'1'}</p>{r.notes&&<p className="text-muted-foreground break-words">{text(r.notes)}</p>}{r.urgent&&<span className="request-urgent">{es?'Urgente':'Urgent'}</span>}<p className="text-sm text-muted-foreground">{r.created_by===userId?(es?'Añadido por ti':'Added by you'):data.names.get(r.created_by??'') || (es?'Compañero/a':'Colleague')}</p></div>
      {canChangeRequest(r,userId)&&<Button variant="ghost" size="icon" className="w-11 h-11 shrink-0" aria-label={`${es?'Quitar':'Remove'} ${text(r.name)}`} onClick={()=>setRemoving(r)}><X/></Button>}
    </article>)}</div><p className="text-muted-foreground text-sm mt-6">{es?'Prepara tu lista y pulsa Enviar lista. La PA solo la verá cuando la envíes.':'Build your list, then press Send list. The PA only sees it once you send it.'}</p>{list.length>0&&<div className="fixed bottom-20 left-4 right-4 z-20 mx-auto max-w-xl"><Button className="w-full min-h-16 text-base" onClick={()=>{setSendError('');setSendingList(true);}}>{es?'Enviar lista':'Send list'} ({data.counts.draft})</Button></div>}</>}
    {view==='way'&&!wayList&&<div className="mx-auto max-w-[560px] grid grid-cols-2 gap-3">
      <Button variant="outline" className="aspect-square h-auto min-h-44 min-w-0 flex-col gap-3 whitespace-normal text-xl" onClick={()=>setWayList('ordered')}><Truck className="!h-10 !w-10"/>{es?'Pedido':'Ordered'} ({data.rows.filter(r=>r.status==='ordered'&&r.ordered_at).length})</Button>
      <Button variant="outline" className="aspect-square h-auto min-h-44 min-w-0 flex-col gap-3 whitespace-normal text-xl" onClick={()=>setWayList('waiting')}><ClipboardList className="!h-10 !w-10"/>{es?'Esperando a ser pedido':'Waiting to be ordered'} ({data.rows.filter(r=>r.status==='requested').length})</Button>
    </div>}
    {view==='way'&&wayList&&<div className="space-y-6">
      <h2 className="font-display text-xl">{wayList==='waiting'?(es?'Esperando a ser pedido':'Waiting to be ordered'):(es?'Pedido':'Ordered')}</h2>
      {!data.isLoading&&!data.rows.some(r=>wayList==='waiting'?r.status==='requested':r.status==='ordered'&&r.ordered_at)&&<p className="text-muted-foreground">{wayList==='waiting'?(es?'No hay nada esperando a ser pedido.':'Nothing is waiting to be ordered.'):(es?'Todavía no hay nada en camino.':'Nothing is on the way yet.')}</p>}
      {arrivalGroups(data.rows.filter(r=>wayList==='waiting'?r.status==='requested':r.status==='ordered'&&!!r.ordered_at)).map(({id,rows,sent})=>{
        const order=orders.data?.find(o=>o.id===id);const ordered=rows.find(r=>r.ordered_at)?.ordered_at;
        return <section key={id} className="space-y-3 border-b border-border pb-5">
          <h3 className="font-display text-xl break-words">{sent?`${es?'Enviado a la PA':'Sent to the PA'}, ${displaySentDate(rows[0].sent_at??rows[0].created_at,es)}`:`${es?'Pedido':'Ordered'} ${displaySentDate(ordered??'',es)}, ${order?.expected_delivery?`${es?'llega':'arriving'} ${displayDelivery(order.expected_delivery,es)}`:(es?'fecha de entrega sin definir':'delivery date not set')}`}</h3>
          {order?.title&&<p className="text-muted-foreground break-words">{order.title}</p>}
          {rows.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 py-2">
            <RequestThumbnail row={r} library={items}/><span className="flex-1 min-w-0 break-words">{text(r.name)} × {r.quantity||'1'}{r.notes&&<span className="block text-muted-foreground break-words">{text(r.notes)}</span>}{r.created_by!==userId&&<span className="block text-sm text-muted-foreground">{data.names.get(r.created_by??'')||(es?'Compañero/a':'Colleague')}</span>}</span>
            {sent&&canChangeRequest(r,userId)&&<Button variant="ghost" size="icon" className="w-11 h-11 shrink-0" disabled={busy} aria-label={`${es?'Quitar':'Remove'} ${text(r.name)}`} onClick={()=>setRemoving(r)}><X/></Button>}
            {!sent&&<Button variant="outline" className="min-h-12 text-base" disabled={busy} onClick={()=>setReceiving({rows:[r],all:false})}>{es?'Llegó':'Arrived'}</Button>}
          </div>)}
          {!sent&&<div className="pt-8"><Button variant="outline" className="min-h-14 w-full text-base" disabled={busy} onClick={()=>setReceiving({rows,all:true})}>{es?'Todo llegó':'Everything arrived'}</Button></div>}
        </section>;
      })}
      {wayList==='ordered'&&data.rows.some(r=>r.status==='received')&&<section><h2 className="font-display text-xl mb-3">{es?'Llegó esta semana':'Arrived this week'}</h2>{data.rows.filter(r=>r.status==='received').map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2"><span className="min-w-0 flex-1 break-words">✓ {text(r.name)} × {r.quantity||'1'}</span>{(canEdit('orders')||(r.received_by===userId&&!!r.received_at&&Date.now()-new Date(r.received_at).getTime()<=86400000))&&<Button variant="ghost" className="min-h-11 h-auto whitespace-normal text-sm" disabled={busy} onClick={()=>{void undoReceive([r.id]);}}>{es?'No ha llegado':'Not arrived'}</Button>}</div>)}</section>}
    </div>}
    <Dialog open={!!receiving} onOpenChange={open=>{if(!open&&!busy)setReceiving(null);}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle className="break-words">{receiving?.all?(es?`¿Marcar los ${receiving.rows.length} artículos como llegados?`:`Mark all ${receiving.rows.length} items arrived?`):(es?`¿Ha llegado ${text(receiving?.rows[0]?.name)}?`:`Has ${text(receiving?.rows[0]?.name)} arrived?`)}</DialogTitle></DialogHeader>{receiving?.all&&<div className="min-h-0 flex-1 overflow-y-auto">{receiving.rows.map(r=><p key={r.id} className="py-2 break-words">{text(r.name)}</p>)}</div>}<div className="mt-auto flex flex-wrap gap-3 pt-4"><Button variant="outline" className="min-h-12 flex-1 whitespace-normal" disabled={busy} onClick={()=>setReceiving(null)}>{es?'Todavía no':'Not yet'}</Button><Button className="min-h-12 flex-1 whitespace-normal" disabled={busy} onClick={()=>{void receive();}}>{es?'Sí, llegó':'Yes, it arrived'}</Button></div></DialogContent></Dialog>
    <Dialog open={sendingList} onOpenChange={open=>{if(!busy)setSendingList(open);}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle>{es?'Enviar lista':'Send list'} ({list.length})</DialogTitle></DialogHeader><div className="min-h-0 flex-1 overflow-y-auto">{list.map(r=><p key={r.id} className="py-2 break-words">{text(r.name)} × {r.quantity||'1'}</p>)}</div>{sendError&&<p role="alert" className="text-destructive">{sendError}</p>}<div className="flex gap-3 mt-auto"><Button variant="outline" className="min-h-14 flex-1 whitespace-normal" disabled={busy} onClick={()=>setSendingList(false)}>{es?'Seguir editando':'Keep editing'}</Button><Button className="min-h-14 flex-1" disabled={busy||!list.length} onClick={sendList}>{sendError?(es?'Reintentar':'Retry'):(es?'Enviar':'Send')}</Button></div></DialogContent></Dialog>
    {((adding&&canRequest)||editing)&&<RequestEditSheet key={adding?.id??editing?.id} item={adding??undefined} row={editing??undefined} houseId={house.id} userId={userId} es={es} onClose={()=>{setAdding(null);setEditing(null);}} onSaved={()=>{void data.refresh();}}/>}
    <Dialog open={picker} onOpenChange={setPicker}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle>{es?'Elige una casa':'Choose a house'}</DialogTitle></DialogHeader><div className="flex-1 overflow-y-auto space-y-3">{properties.map(p=><Button key={p.id} variant={p.id===house.id?'default':'outline'} className="w-full min-h-16 h-auto whitespace-normal text-lg" onClick={()=>{setChosen(p.id);setAdding(null);setEditing(null);setRemoving(null);setPicker(false);const q=new URLSearchParams(params);q.delete('order');q.set('house',p.id);setParams(q,{replace:true});}}>{p.name}</Button>)}</div></DialogContent></Dialog>
    <Dialog open={!!removing} onOpenChange={open=>{if(!open&&!busy)setRemoving(null);}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle>{es?'¿Quitar esta solicitud?':'Remove this request?'}</DialogTitle></DialogHeader><p className="break-words">{text(removing?.name)}</p><div className="mt-auto flex gap-3"><Button variant="outline" className="min-h-12 flex-1" onClick={()=>setRemoving(null)}>{es?'Cancelar':'Cancel'}</Button><Button variant="destructive" className="min-h-12 flex-1" disabled={busy} onClick={remove}>{es?'Quitar':'Remove'}</Button></div></DialogContent></Dialog>
  </div>;
}
