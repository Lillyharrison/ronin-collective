import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { extractAmazonCode, isBareAmazonCode, amazonWebsiteUrl, type AmazonChoice } from '@/lib/amazonCart';
import { addToLibraryArgs, addedMessage } from './addToLibrary';
import type { HouseRequest } from './logic';

const CATEGORIES = [['food','Food & Drink','Comida y bebida'],['cleaning','Cleaning','Limpieza'],['supplies','Supplies','Suministros'],['personal','Personal Care','Cuidado personal'],['laundry','Laundry','Lavandería'],['tech','Tech & Electronics','Tecnología'],['other','Other','Otro']] as const;
type Similar = { id: string; name: string; image_url: string | null; size: string | null };
const errMsg = (e: unknown, es: boolean) => (e as { message?: string })?.message || (es ? 'No se pudo añadir a la biblioteca.' : 'Could not add to the library.');

export function AddToLibrarySheet({ row, houseName, es, onClose, onDone }: { row: HouseRequest; houseName: string; es: boolean; onClose: () => void; onDone: () => void | Promise<void> }) {
  const qc = useQueryClient();
  const original = row.name === 'Photo request' ? '' : row.name;
  const [name, setName] = useState(original);
  const [category, setCategory] = useState('other');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(row.quantity ?? '');
  const [allHouses, setAllHouses] = useState(false);
  const [amazon, setAmazon] = useState('');
  const [subs, setSubs] = useState(false);
  const [aliases, setAliases] = useState<string[]>(original ? [original] : []);
  const [alias, setAlias] = useState('');
  const [similar, setSimilar] = useState<Similar[]>([]);
  const [busy, setBusy] = useState(false);
  const code = extractAmazonCode(amazon);
  const amazonBad = !!amazon.trim() && !code;
  const [site, setSite] = useState<AmazonChoice | null>(null);
  const needSite = !!code && isBareAmazonCode(amazon) && !site;

  useEffect(() => {
    const n = name.trim(); if (n.length < 3) { setSimilar([]); return; }
    let live = true;
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc('library_similar_items' as never, { _name: n, _property_id: row.property_id } as never);
      if (live) setSimilar(error ? [] : ((data as Similar[] | null) ?? []));
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [name, row.property_id]);

  const submit = async (useExisting: string | null) => {
    if (busy) return; setBusy(true);
    try {
      const args = addToLibraryArgs(row.id, { name: name || original || 'Item', category, size, defaultQuantity: qty, asin: code, websiteUrl: code ? amazonWebsiteUrl(amazon, site) : null, allHouses, substitutions: subs, aliases }, useExisting);
      const { data, error } = await supabase.rpc('add_request_to_library' as never, args as never);
      if (error) throw error;
      toast.success(addedMessage(Number((data as { linked_requests?: number } | null)?.linked_requests ?? 1), es));
      await qc.invalidateQueries({ predicate: q => q.queryKey.some(k => typeof k === 'string' && /library|repeat/.test(k)) });
      await onDone(); onClose();
    } catch (e) { toast.error(errMsg(e, es)); } finally { setBusy(false); }
  };
  const addAlias = () => { const a = alias.trim(); if (a && !aliases.includes(a)) setAliases([...aliases, a]); setAlias(''); };
  const opt = (on: boolean) => `min-h-14 h-auto whitespace-normal text-left justify-start w-full ${on ? 'border-gold bg-gold/10' : ''}`;

  return <Dialog open onOpenChange={o => { if (!o && !busy) onClose(); }}>
    <DialogContent className="request-sheet h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col">
      <DialogHeader><DialogTitle>{es ? 'Añadir a la biblioteca' : 'Add to library'}</DialogTitle></DialogHeader>
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-4 min-w-0 pb-2">
        <label className="block space-y-1">{es ? 'Nombre' : 'Name'}<Input className="h-12 text-base" value={name} onChange={e => setName(e.target.value)} /></label>
        {similar.length > 0 && <div className="space-y-2" data-testid="similar"><p className="font-medium">{es ? 'Ya está en la biblioteca:' : 'Already in the library:'}</p>
          {similar.map(s => <div key={s.id} className="flex items-center gap-3 border border-border rounded-lg p-2 min-w-0">
            {s.image_url ? <img src={s.image_url} alt="" className="h-12 w-12 rounded object-cover shrink-0" /> : <div className="h-12 w-12 rounded bg-muted shrink-0" />}
            <div className="min-w-0 flex-1"><p className="break-words">{s.name}</p>{s.size && <p className="text-sm text-muted-foreground break-words">{s.size}</p>}</div>
            <Button variant="outline" className="min-h-11 h-auto whitespace-normal shrink-0" disabled={busy || needSite} onClick={() => submit(s.id)}>{es ? 'Usar este' : 'Use this one'}</Button>
          </div>)}</div>}
        {row.photo_url && <img src={row.photo_url} alt={es ? 'Foto de la solicitud' : 'Request photo'} className="max-h-40 rounded object-contain" />}
        <label className="block space-y-1">{es ? 'Categoría' : 'Category'}<Select value={category} onValueChange={setCategory}><SelectTrigger className="h-12 text-base"><SelectValue /></SelectTrigger><SelectContent className="z-[90]">{CATEGORIES.map(([k, en, sp]) => <SelectItem key={k} value={k}>{es ? sp : en}</SelectItem>)}</SelectContent></Select></label>
        <label className="block space-y-1">{es ? 'Tamaño' : 'Size'}<Input className="h-12 text-base" value={size} onChange={e => setSize(e.target.value)} /></label>
        <label className="block space-y-1">{es ? 'Cantidad habitual' : 'Default quantity'}<Input className="h-12 text-base" value={qty} onChange={e => setQty(e.target.value)} /></label>
        <div className="space-y-2" role="radiogroup" aria-label={es ? 'Casas' : 'Houses'}>
          <Button type="button" role="radio" aria-checked={!allHouses} variant="outline" className={opt(!allHouses)} onClick={() => setAllHouses(false)}>{es ? 'Solo esta casa' : 'This house only'}: {houseName}</Button>
          <Button type="button" role="radio" aria-checked={allHouses} variant="outline" className={opt(allHouses)} onClick={() => setAllHouses(true)}>{es ? 'Todas las casas' : 'All houses'}</Button>
        </div>
        <label className="block space-y-1">{es ? 'Enlace o código de Amazon' : 'Amazon link or code'}<Input className="h-12 text-base" value={amazon} onChange={e => setAmazon(e.target.value)} aria-invalid={amazonBad} /></label>
        {code && <p className="text-sm text-muted-foreground">{es ? 'Código' : 'Code'}: {code}</p>}
        {code && isBareAmazonCode(amazon) && <div className="space-y-2" role="radiogroup" aria-label={es ? '¿Qué Amazon? Reino Unido o EE. UU.' : 'Which Amazon? UK or US'}>
          <p className="font-medium">{es ? '¿Qué Amazon? Reino Unido o EE. UU.' : 'Which Amazon? UK or US'}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" role="radio" aria-checked={site === 'uk'} variant="outline" className={opt(site === 'uk')} onClick={() => setSite('uk')}>{es ? 'Reino Unido (amazon.co.uk)' : 'UK (amazon.co.uk)'}</Button>
            <Button type="button" role="radio" aria-checked={site === 'us'} variant="outline" className={opt(site === 'us')} onClick={() => setSite('us')}>{es ? 'EE. UU. (amazon.com)' : 'US (amazon.com)'}</Button>
          </div></div>}
        {amazonBad && <p className="text-sm text-destructive">{es ? 'No se encontró un código de 10 letras y números.' : 'No 10-character code found.'}</p>}
        <label className="flex items-center justify-between gap-3 min-h-11">{es ? 'Se permiten sustitutos' : 'Substitutions allowed'}<Switch checked={subs} onCheckedChange={setSubs} /></label>
        <div className="space-y-2"><p>{es ? 'También conocido como' : 'Also known as'}</p>
          <div className="flex flex-wrap gap-2">{aliases.map(a => <span key={a} className="inline-flex items-center gap-1 rounded-full border border-border pl-3 max-w-full"><span className="break-words min-w-0">{a}</span><button type="button" aria-label={`${es ? 'Quitar' : 'Remove'} ${a}`} className="h-11 w-11 flex items-center justify-center shrink-0" onClick={() => setAliases(aliases.filter(x => x !== a))}><X className="h-4 w-4" /></button></span>)}</div>
          <div className="flex gap-2 min-w-0"><Input className="h-12 text-base min-w-0" value={alias} onChange={e => setAlias(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAlias(); } }} aria-label={es ? 'Otro nombre' : 'Another name'} /><Button type="button" variant="outline" className="min-h-12 shrink-0" onClick={addAlias}>{es ? 'Añadir' : 'Add'}</Button></div>
        </div>
      </div>
      <Button className="min-h-14 shrink-0" disabled={busy || !name.trim() || amazonBad || needSite} onClick={() => submit(null)}>{similar.length ? (es ? 'Guardar como nuevo' : 'Save as new item') : (es ? 'Añadir a la biblioteca' : 'Add to library')}</Button>
    </DialogContent>
  </Dialog>;
}
