import { itemCount, photoRequestName } from "@/lib/spanishDisplay";
import { useContentTranslation, TranslationNotice } from "@/components/ContentTranslation";
import './requests.css';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { usePermissions } from "@/hooks/usePermissions";
import { useLanguage } from '@/contexts/LanguageContext';
import { useScopedProperties } from '@/hooks/useScopedProperties';
import { toast } from 'sonner';
import { byBatch, createOrderArgs, toggleQueueSelection, urgentFirst, type HouseRequest } from './logic';
import { RequestThumbnail } from './RequesterOrders';
import { useHouseRequests } from './useHouseRequests';
import { useQuery } from '@tanstack/react-query';
import { LibraryItemFormModal } from '../library/LibraryItemFormModal';
import { nameKey } from './addToLibrary';
import { RetailerLinksView } from '@/components/orders/AmazonCartButton';
import { LibraryItemDetailModal } from '@/components/orders/library/LibraryItemDetailModal';
import type { OrderLibraryItem } from '@/hooks/useOrderLibrary';
import { retailerLink } from '@/lib/amazonCart';
import { Store } from 'lucide-react';
import { FamilyPlaneBadge } from './FamilyPlaneBadge';
export function RequestsQueue({ onCreated }: {onCreated?:()=>void}) {
  const {canEdit,userId}=usePermissions();
  const {language}=useLanguage(); const es=language==='es';const {properties}=useScopedProperties();
  const data=useHouseRequests(null,true);const [selected,setSelected]=useState<string[]>([]);
  const [confirm,setConfirm]=useState(false);const [delivery,setDelivery]=useState('');const [busy,setBusy]=useState(false);
  const [photo,setPhoto]=useState<string|null>(null);const [cancel,setCancel]=useState<HouseRequest|null>(null);
  const [addLib,setAddLib]=useState<HouseRequest|null>(null);
  const [detailId,setDetailId]=useState<string|null>(null);
  const [ordering,setOrdering]=useState<string|null>(null);
  const repeats=useQuery({queryKey:['request-repeat-counts'],enabled:canEdit('orders'),queryFn:async()=>{const{data,error}=await supabase.rpc('request_repeat_counts' as never);if(error)throw error;return new Map(((data as {name_key:string;times:number}[]|null)??[]).map(r=>[r.name_key,r.times]));}});
  const libraryIds=[...new Set(data.rows.map(r=>r.library_item_id).filter((id):id is string=>!!id))].sort();
  const library=useQuery({queryKey:['request-linked-library',userId,libraryIds],enabled:!!userId&&canEdit('orders')&&libraryIds.length>0,queryFn:async()=>{
    const items:OrderLibraryItem[]=[];
    for(let from=0;from<libraryIds.length;from+=100){
      const ids=libraryIds.slice(from,from+100);
      const{data,error}=await supabase.from('order_library_items').select('id,name,category,image_url,website_url,asin,uk_website_url,uk_asin,not_available_in_uk,send_on_plane,notes,default_quantity,size,purchase,status,substitutions_allowed,search_aliases,property_ids,created_by,created_at,updated_at').in('id',ids).limit(ids.length);
      if(error)throw error;items.push(...((data??[]) as OrderLibraryItem[]));
    }
    return new Map(items.map(item=>[item.id,item]));
  }});
  const libraryItems=[...(library.data?.values()??[])];
  const openLibrary=(id:string)=>{if(library.data?.has(id))setDetailId(id);else toast.error(es?'No se pudo cargar la entrada de la biblioteca. Vuelve a intentarlo.':'Could not load the library entry. Please try again.');};
  const location=useLocation(); const batch=new URLSearchParams(location.search).get('batch'); const [highlight,setHighlight]=useState<string|null>(null);
  const content=useContentTranslation(data.rows.flatMap(r=>[r.name === "Photo request" ? "" : r.name,r.notes??""]));
  const text=(s:string|null|undefined)=>content.text(photoRequestName(s??"",es));
  const rows=urgentFirst(data.rows);const validSelected=selected.filter(id=>rows.some(r=>r.id===id));
  const queueHouseIds=[...new Set(rows.map(r=>r.property_id))].sort();
  const queueCountries=useQuery({queryKey:['request-property-countries',userId,queueHouseIds],enabled:!!userId&&canEdit('orders')&&queueHouseIds.length>0,staleTime:300_000,queryFn:async()=>{
    const{data,error}=await supabase.from('properties').select('id,country').in('id',queueHouseIds).limit(queueHouseIds.length);
    if(error)throw error;return new Map((data??[]).map(p=>[p.id,p.country]));
  }});
  const selectedHouse=rows.find(r=>validSelected.includes(r.id))?.property_id??null;
  const selectedCountry=useQuery({queryKey:['property-country',selectedHouse],enabled:!!selectedHouse,staleTime:300_000,queryFn:async()=>{const{data}=await supabase.from('properties').select('country').eq('id',selectedHouse as string).maybeSingle();return (data?.country as string|null)??null;}});
  useEffect(()=>{if(!batch||!rows.some(r=>r.batch_id===batch))return;const el=document.getElementById(`request-batch-${batch}`);el?.scrollIntoView?.({behavior:'smooth',block:'center'});setHighlight(batch);const timer=setTimeout(()=>setHighlight(null),3500);return()=>clearTimeout(timer);},[batch,data.rows]);
  const groups=[...new Set(rows.map(r=>r.property_id))];
  const create=async()=>{if(busy)return;setBusy(true);try{
    const args=createOrderArgs(validSelected,rows,delivery);const{data:id,error}=await supabase.rpc('create_order_from_requests',args);
    if(error||!id)throw error;await data.refresh();setConfirm(false);setSelected([]);setDelivery('');toast.success(es?'Marcado como pedido':'Marked as ordered');onCreated?.();
  }catch{toast.error(es?'No se pudo marcar como pedido. Vuelve a intentarlo.':'Could not mark as ordered. Please try again.');}finally{setBusy(false);}};
  const orderOne=async(r:HouseRequest)=>{if(busy||ordering)return;setBusy(true);setOrdering(r.id);try{
    const args=createOrderArgs([r.id],rows,'');const{data:id,error}=await supabase.rpc('create_order_from_requests',args);
    if(error||!id)throw error;
    setSelected(s=>s.filter(x=>x!==r.id));await data.refresh();toast.success(es?'Marcado como pedido':'Marked as ordered');
  }catch{toast.error(es?'No se pudo marcar como pedido. Vuelve a intentarlo.':'Could not mark as ordered. Please try again.');}finally{setBusy(false);setOrdering(null);}};
  const remove=async()=>{if(!cancel||busy)return;setBusy(true);try{const{data:row,error}=await supabase.from('shopping_list_items').update({status:'cancelled'}).eq('id',cancel.id).eq('status','requested').select('id').single();if(error||!row)throw error;await data.refresh();setCancel(null);}catch{toast.error(es?'No se pudo quitar.':'Could not remove.');}finally{setBusy(false);}};
  if (!canEdit("orders")) return null;
  return <div className="px-4 py-4 pb-32 max-w-3xl lg:max-w-[1400px] lg:px-6 mx-auto min-w-0 text-base">
    <TranslationNotice value={content}/>
    {data.isLoading&&<p>{es?'Cargando…':'Loading…'}</p>}{data.isError&&<><p role="alert">{es?'No se pudieron cargar las solicitudes.':'Could not load requests.'}</p><Button onClick={()=>{void data.refetch();}}>{es?'Reintentar':'Retry'}</Button></>}
    {!data.isLoading&&!data.isError&&!rows.length&&<p className="text-muted-foreground">{es?'No hay solicitudes pendientes.':'No requests waiting.'}</p>}
    {groups.map(h=>{const houseRows=rows.filter(r=>r.property_id===h);return <section key={h} className="mb-7 lg:mb-5">
      <div className="lg:flex lg:items-center lg:gap-4 lg:flex-wrap"><h3 className="font-display text-xl break-words">{properties.find(p=>p.id===h)?.name ?? (es?'Casa':'House')}</h3>
      <Button variant="ghost" className="min-h-11 h-auto whitespace-normal my-2 lg:my-0 lg:min-h-8 lg:h-8 lg:px-2 lg:text-sm lg:gap-2" onClick={()=>setSelected(houseRows.every(r=>validSelected.includes(r.id))?[]:houseRows.map(r=>r.id))}><span aria-hidden="true" className={`hidden lg:inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-gold text-[0.7rem] leading-none ${(houseRows.length>0&&houseRows.every(r=>validSelected.includes(r.id)))?'bg-gold text-background':''}`}>{(houseRows.length>0&&houseRows.every(r=>validSelected.includes(r.id)))?'✓':''}</span>{es?'Seleccionar todo para esta casa':'Select all for this house'}</Button></div>
      <div className="space-y-5 lg:space-y-3">{byBatch(houseRows).map(([batchId,batchRows])=><div key={batchId} id={`request-batch-${batchId}`} className={`min-w-0 p-2 lg:py-1 border-l-2 ${highlight===batchId?'border-gold bg-gold/10':'border-border'}`}><div className="lg:flex lg:items-center lg:gap-4 lg:flex-wrap"><h4 className="break-words lg:text-sm lg:text-muted-foreground">{data.names.get(batchRows[0].created_by??'') || (es?'Solicitante':'Requester')} · {new Date(batchRows[0].sent_at ?? batchRows[0].created_at).toLocaleString(es?'es-ES':'en-US',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})} · {itemCount(batchRows.length,es)}</h4><Button variant="ghost" className="min-h-11 h-auto whitespace-normal lg:min-h-8 lg:h-8 lg:px-2 lg:text-sm lg:gap-2" onClick={()=>setSelected(s=>{const sameHouse=s.every(id=>rows.find(r=>r.id===id)?.property_id===h);const base=sameHouse?s:[];return batchRows.every(r=>base.includes(r.id))?base.filter(id=>!batchRows.some(r=>r.id===id)):[...new Set([...base,...batchRows.map(r=>r.id)])];})}><span aria-hidden="true" className={`hidden lg:inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-gold text-[0.7rem] leading-none ${batchRows.every(r=>validSelected.includes(r.id))?'bg-gold text-background':''}`}>{batchRows.every(r=>validSelected.includes(r.id))?'✓':''}</span>{es?'Seleccionar toda esta lista':'Select all in this list'}</Button></div><div className="space-y-3 lg:space-y-1">{batchRows.map(r=>{const url=retailerLink(library.data?.get(r.library_item_id??''),queueCountries.data?.get(r.property_id));return <article key={r.id} className="bg-card border border-border rounded-lg p-3 min-w-0 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto] lg:items-center lg:gap-4 lg:py-1.5 lg:px-2">
        <div className="flex items-start gap-2 lg:items-center min-w-0 request-row-main"><label className="min-h-11 min-w-11 lg:min-h-9 lg:min-w-9 shrink-0 flex items-center justify-center"><Checkbox aria-label={`${es?'Seleccionar':'Select'} ${text(r.name)}`} checked={validSelected.includes(r.id)} onCheckedChange={()=>setSelected(s=>toggleQueueSelection(s,r,rows))}/></label>
        <RequestThumbnail row={r} library={libraryItems} onClick={()=>setPhoto(r.photo_url??library.data?.get(r.library_item_id??'')?.image_url??null)}/><div className="min-w-0 flex-1"><div className="lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-2"><h4 className="break-words font-medium">{text(r.name)}</h4><p className="lg:text-sm">× {r.quantity||'1'}</p><FamilyPlaneBadge item={library.data?.get(r.library_item_id??'')} country={queueCountries.data?.get(r.property_id)} es={es}/></div>{r.urgent&&<span className="request-urgent">{es?'Urgente':'Urgent'}</span>}</div></div>
        <p className={`break-words mt-2 lg:mt-0 lg:text-sm min-w-0 ${r.notes?'':'hidden lg:block'}`}>{r.notes?text(r.notes):''}</p><p className="text-muted-foreground text-sm mt-2 lg:mt-0 break-words min-w-0 lg:hidden">{data.names.get(r.created_by??'') || (es?'Solicitante':'Requester')} · {new Date(r.created_at).toLocaleString(es?'es-ES':'en-US',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</p>
        <div className="flex flex-wrap items-center gap-2 mt-1 lg:mt-0 lg:justify-end request-row-actions">{url&&<Button asChild variant="outline" className="hidden lg:inline-flex min-h-11 h-auto whitespace-nowrap"><a href={url} target="_blank" rel="noopener noreferrer"><Store aria-hidden="true"/>{es?'Ir a la tienda':'Go to retailer'}</a></Button>}{r.library_item_id?<Button variant="outline" className="min-h-11 h-auto whitespace-normal" disabled={library.isLoading} onClick={()=>{if(r.library_item_id)openLibrary(r.library_item_id);}}>{es?'En la biblioteca':'In library'}</Button>:<><Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={()=>setAddLib(r)}>{es?'Añadir a la biblioteca':'Add to library'}</Button>{(repeats.data?.get(nameKey(r.name))??0)>=2&&<span className="rounded-full px-3 py-1 text-sm bg-muted text-muted-foreground">{es?`Pedido ${repeats.data?.get(nameKey(r.name))} veces`:`Asked ${repeats.data?.get(nameKey(r.name))} times`}</span>}</>}
        <Button variant="outline" className="min-h-11 border-gold text-gold hover:bg-gold/10" disabled={busy} onClick={()=>orderOne(r)}>{ordering===r.id?(es?'Pidiendo…':'Ordering…'):(es?'Pedido':'Ordered')}</Button>
        <Button variant="ghost" className="min-h-11 text-destructive" onClick={()=>setCancel(r)}>{es?'Quitar':'Remove'}</Button></div>
      </article>;})}</div></div>)}</div></section>;})}
    {validSelected.length>0&&<div className="fixed bottom-20 left-4 right-4 mx-auto max-w-xl lg:max-w-[1352px] z-20 flex flex-col sm:flex-row gap-2"><RetailerLinksView requireLink className="min-h-14 h-auto whitespace-normal w-full sm:flex-1 bg-card" lines={rows.filter(r=>validSelected.includes(r.id))} lib={library.data ?? new Map()} country={selectedCountry.data ?? null}/><Button className="min-h-14 h-auto whitespace-normal w-full sm:flex-1 text-base" onClick={()=>setConfirm(true)}>{es?`Marcar ${validSelected.length} como pedido`:`Mark ${validSelected.length} as ordered`}</Button></div>}
    <Dialog open={confirm} onOpenChange={o=>{if(!busy)setConfirm(o);}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle>{es?`Marcar ${validSelected.length} como pedido`:`Mark ${validSelected.length} as ordered`}</DialogTitle></DialogHeader>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3"><p className="text-muted-foreground">{properties.find(p=>p.id===rows.find(r=>validSelected.includes(r.id))?.property_id)?.name}</p>
      <ul className="space-y-1">{rows.filter(r=>validSelected.includes(r.id)).map(r=><li key={r.id} className="flex justify-between gap-3 min-w-0"><span className="break-words min-w-0">{text(r.name)}</span><span className="shrink-0">× {r.quantity||'1'}</span></li>)}</ul>
      <label className="block space-y-2">{es?'Entrega prevista (opcional)':'Expected delivery (optional)'}<Input type="date" className="h-12 text-base" value={delivery} onChange={e=>setDelivery(e.target.value)}/></label></div>
      <Button className="min-h-14" disabled={busy||!validSelected.length} onClick={create}>{es?'Marcar como pedido':'Mark as ordered'}</Button>
    </DialogContent></Dialog>
    <Dialog open={!!photo} onOpenChange={o=>{if(!o)setPhoto(null);}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle>{es?'Foto':'Photo'}</DialogTitle></DialogHeader>{photo&&<img src={photo} alt={es?'Foto de la solicitud':'Request photo'} className="object-contain min-h-0 max-h-[70dvh]"/>}</DialogContent></Dialog>
    <Dialog open={!!cancel} onOpenChange={o=>{if(!o&&!busy)setCancel(null);}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col"><DialogHeader><DialogTitle>{es?'¿Quitar la solicitud?':'Remove request?'}</DialogTitle></DialogHeader><p>{text(cancel?.name)}</p><Button variant="destructive" className="mt-auto min-h-14" disabled={busy} onClick={remove}>{es?'Quitar':'Remove'}</Button></DialogContent></Dialog>
    {addLib&&<LibraryItemFormModal open item={null} request={addLib} onClose={()=>setAddLib(null)} onDone={()=>data.refresh()}/>}
    <LibraryItemDetailModal item={library.data?.get(detailId??'')??null} onClose={()=>setDetailId(null)} canEdit={false}/>
  </div>;
}
