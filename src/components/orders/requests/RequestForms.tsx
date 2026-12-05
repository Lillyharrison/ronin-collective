import {newRequestName,photoRequestName} from "@/lib/spanishDisplay";
import { useContentTranslation, TranslationNotice } from "@/components/ContentTranslation";
import './requests.css';
import { useEffect, useRef, useState } from 'react';
import { Camera, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import type { PropertyOption } from '@/hooks/useScopedProperties';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { usePermissions } from "@/hooks/usePermissions";
import { toast } from 'sonner';
import { canChangeRequest, compressRequestPhoto, defaultQuantity, requestPayload, requestPhotoPath, sendListArgs, validRequest, type HouseRequest, type RequestLibraryItem } from './logic';

export function QuantityStepper({ value, onChange, es }: { value: number; onChange: (n:number) => void; es: boolean }) {
  return <div className="request-quantity-stepper flex items-center justify-between gap-4"><span>{es ? 'Cantidad' : 'Quantity'}</span><div className="flex items-center gap-4">
    <Button type="button" variant="outline" size="icon" className="h-14 w-14" aria-label={es ? 'Menos' : 'Decrease quantity'} disabled={value <= 1} onClick={() => onChange(Math.max(1,value-1))}><Minus /></Button>
    <output className="w-10 text-center text-xl tabular-nums">{value}</output>
    <Button type="button" variant="outline" size="icon" className="h-14 w-14" aria-label={es ? 'Más' : 'Increase quantity'} onClick={() => onChange(value+1)}><Plus /></Button>
  </div></div>;
}
const failure = (es: boolean) => es ? 'No se pudo guardar. Comprueba tu conexión y vuelve a intentarlo; tu solicitud sigue aquí.' : 'Could not save. Check your connection and try again; your request is still here.';

export function RequestScreen({ properties, userId, es, onSent }: { properties: PropertyOption[]; userId: string; es: boolean; onSent: (urgent: boolean, houseId: string) => void }) {
  const { canAdd } = usePermissions();
  const allowed = canAdd('orders');
  const [selectedHouseId, setSelectedHouseId] = useState(() => properties.length === 1 ? properties[0].id : '');
  const houseId = properties.length === 1 ? properties[0].id : selectedHouseId;
  const hasProperty = properties.some(p => p.id === houseId);
  const [name,setName] = useState(''); const [notes,setNotes] = useState(''); const [quantity,setQuantity] = useState(1);
  const [urgent,setUrgent] = useState(false); const [file,setFile] = useState<File|null>(null); const [preview,setPreview] = useState('');
  const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  const pendingId = useRef<string|null>(null);
  const uploaded = useRef<{ file: File; url: string }|null>(null); const input = useRef<HTMLInputElement>(null);
  const selectPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0];
    if (next) { setFile(next); setError(''); }
    e.target.value = '';
  };
  useEffect(() => { if (!file) { setPreview(''); return; } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);
  const send = async () => {
    if (!allowed || busy || !hasProperty || !validRequest(name,file)) return;
    setBusy(true); setError('');
    try {
      let photoUrl: string|null = null;
      if (file) {
        if (uploaded.current?.file === file) photoUrl = uploaded.current.url;
        else {
          const blob = await compressRequestPhoto(file); const path = requestPhotoPath();
          const { error: uploadError } = await supabase.storage.from('order-library').upload(path,blob,{ contentType:'image/jpeg', upsert:false });
          if (uploadError) throw uploadError;
          photoUrl = supabase.storage.from('order-library').getPublicUrl(path).data.publicUrl;
          uploaded.current = { file, url: photoUrl };
        }
      }
      if (!pendingId.current) {
        const payload = requestPayload({ houseId,userId,name:newRequestName(name,es),quantity,notes,urgent,photoUrl });
        const { data, error: insertError } = await supabase.from('shopping_list_items').insert(payload).select('id').single();
        if (insertError || !data) throw insertError ?? new Error('Not saved');
        pendingId.current = data.id;
      } else {
        // A failed urgent send may be retried after edits without duplicating its draft.
        const { data, error: updateError } = await supabase.from('shopping_list_items').update(requestPayload({ houseId,userId,name:newRequestName(name,es),quantity,notes,urgent,photoUrl })).eq('id',pendingId.current).eq('created_by',userId).eq('status','draft').select('id').single();
        if (updateError || !data) throw updateError ?? new Error('Not saved');
      }
      if (urgent) {
        const {data,error: sendError} = await supabase.rpc('send_request_list',sendListArgs(houseId,[pendingId.current]));
        if (sendError || !data) throw sendError ?? new Error('Not sent');
      }
      toast.success(urgent ? (es ? 'Enviado. La PA tiene tu solicitud.' : 'Sent. The PA has your request.') : (es ? 'Añadido a tu lista' : 'Added to your list')); onSent(urgent,houseId);
    } catch { setError(failure(es)); } finally { setBusy(false); }
  };
  if (!allowed) return null;
  return <div className="space-y-5 text-base">
    <input ref={input} type="file" accept="image/*" className="hidden" disabled={busy} aria-label={es ? 'Añadir foto' : 'Add photo'} onChange={selectPhoto} />
    <Button type="button" variant="outline" disabled={busy} className="w-full h-auto min-h-40 rounded-xl border-2 border-dashed border-border bg-muted/30 hover:border-gold/40 hover:bg-gold/5 flex flex-col items-center justify-center gap-2 py-5 whitespace-normal text-muted-foreground" onClick={() => input.current?.click()}>
      {preview ? <img src={preview} alt={es ? 'Foto de la solicitud' : 'Request photo'} className="h-40 max-w-full object-contain rounded-lg" /> : <Camera className="!h-7 !w-7 text-muted-foreground/50" />}
      <span className="text-sm font-medium">{preview ? (es ? 'Cambiar foto' : 'Change photo') : (es ? 'Toca para añadir una foto' : 'Tap to add a photo')}</span>
    </Button>
    <div className="space-y-2">
      <Label htmlFor="request-property" className="text-base">{es ? 'Propiedad' : 'Property'} <span className="text-destructive">*</span></Label>
      <Select value={hasProperty ? houseId : ''} onValueChange={setSelectedHouseId} disabled={busy} required>
        <SelectTrigger id="request-property" aria-required="true" className="h-auto min-h-12 w-full text-base [&>span]:whitespace-normal [&>span]:text-left [&>span]:break-words">
          <SelectValue placeholder={es ? 'Seleccionar propiedad' : 'Select property'} />
        </SelectTrigger>
        <SelectContent>{properties.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <label className="block space-y-2">{es ? '¿Qué es? (opcional)' : 'What is it? (optional)'}<Input className="h-12 text-base" value={name} disabled={busy} onChange={e=>setName(e.target.value)} /></label>
    <QuantityStepper value={quantity} onChange={setQuantity} es={es} />
    <label className="block space-y-2">{es ? 'Nota (opcional)' : 'Note (optional)'}<Textarea className="text-base" value={notes} disabled={busy} onChange={e=>setNotes(e.target.value)} /></label>
    <label className="flex items-center justify-between min-h-14 gap-3 request-urgent"><span>{es ? 'Se necesita con urgencia' : 'Needed urgently'}</span><span className="flex min-h-11 items-center"><Switch checked={urgent} disabled={busy} onCheckedChange={setUrgent} className="data-[state=checked]:bg-status-progress" /></span></label>
    {!validRequest(name,file) && <p className="text-muted-foreground text-sm">{es ? 'Añade una foto o escribe qué necesitas.' : 'Add a photo or say what you need.'}</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <Button className="w-full min-h-16 text-base" disabled={busy || !hasProperty || !validRequest(name,file)} onClick={send}>{busy ? (es ? 'Guardando…' : 'Saving…') : error ? (es ? 'Reintentar' : 'Retry') : urgent ? (es ? 'Enviar ya' : 'Send now') : (es ? 'Añadir a mi lista' : 'Add to my list')}</Button>
  </div>;
}

export function RequestEditSheet({ item, row, houseId, userId, es, onClose, onSaved }: {
  item?: RequestLibraryItem; row?: HouseRequest; houseId:string; userId:string; es:boolean; onClose:()=>void; onSaved:()=>void;
}) {
  const { canAdd } = usePermissions();
  const allowed = !!row || canAdd('orders');
  const content=useContentTranslation(es ? [row?.name??item?.name??'', item?.notes??'', item?.size??''] : []);
  const [quantity,setQuantity] = useState(defaultQuantity(row?.quantity ?? item?.default_quantity ?? null));
  const [notes,setNotes] = useState(row?.notes ?? ''); const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  const save = async () => {
    if (!allowed || busy || (row && !canChangeRequest(row,userId))) return;
    setBusy(true); setError('');
    try {
      const result = row ? await supabase.from('shopping_list_items').update({quantity:String(quantity),notes:notes.trim() || null}).eq('id',row.id).eq('created_by',userId).eq('status',row.status).select('id').single()
        : await supabase.from('shopping_list_items').insert(requestPayload({houseId,userId,name:item?.name ?? '',quantity,notes,libraryItem:item})).select('id').single();
      if (result.error || !result.data) throw result.error ?? new Error('Not saved');
      toast.success(es ? 'Guardado en tu lista' : 'Saved to your list'); onSaved(); onClose();
    } catch { setError(failure(es)); } finally {setBusy(false);}
  };
  if (!allowed) return null;
  return <Dialog open onOpenChange={open=>{if(!open && !busy) onClose();}}><DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col max-w-lg">
    <DialogHeader><DialogTitle className="break-words">{content.text(photoRequestName(row?.name ?? item?.name ?? "",es))}</DialogTitle></DialogHeader>
    <TranslationNotice value={content}/>{item?.notes&&<p className="text-muted-foreground break-words">{content.text(item.notes)}</p>}{item?.size&&<p className="text-muted-foreground break-words">{content.text(item.size)}</p>}
    <div className="space-y-5 py-4"><QuantityStepper value={quantity} onChange={setQuantity} es={es}/><label className="block space-y-2">{es ? 'Nota (opcional)' : 'Note (optional)'}<Textarea className="text-base" value={notes} onChange={e=>setNotes(e.target.value)} /></label>{error && <p role="alert" className="text-destructive">{error}</p>}</div>
    <div className="mt-auto border-t border-border pt-3"><Button className="w-full min-h-14 text-base" disabled={busy} onClick={save}>{busy ? (es ? 'Guardando…' : 'Saving…') : row ? (es ? 'Guardar' : 'Save') : (es ? 'Añadir a mi lista' : 'Add to my list')}</Button></div>
  </DialogContent></Dialog>;
}
