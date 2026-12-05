import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useScopedProperties } from '@/hooks/useScopedProperties';
import { useContentTranslation, TranslationNotice } from '@/components/ContentTranslation';
import { photoRequestName } from '@/lib/spanishDisplay';
import { localDateKey } from '@/lib/calendarTime';
import { displayDelivery, byOrder, type HouseRequest } from './logic';
import { useHouseRequests, useRequestPlaneFlags } from './useHouseRequests';
import { FamilyPlaneBadge } from './FamilyPlaneBadge';

/** Day label for a timestamp: "today" or a short local date. */
export function stampLabel(stamp: string | null, es: boolean, now = new Date()) {
  if (!stamp) return '';
  const key = localDateKey(new Date(stamp));
  return key === localDateKey(now) ? (es ? 'hoy' : 'today') : displayDelivery(key, es);
}

function useHouseNames() { const { properties } = useScopedProperties(); return (id: string | null) => properties.find(p => p.id === id)?.name ?? ''; }

export function OrderedTab({ es }: { es: boolean }) {
  const data = useHouseRequests(null, true, 'ordered'); const houseName = useHouseNames();
  const plane = useRequestPlaneFlags(data.rows);
  const [busy, setBusy] = useState(false);
  const orderIds = [...new Set(data.rows.map(r => r.order_id).filter((v): v is string => !!v))];
  const orders = useQuery({ queryKey: ['request-orders', 'pipeline', orderIds], enabled: orderIds.length > 0, queryFn: async () => {
    const { data, error } = await supabase.from('orders').select('id,expected_delivery').in('id', orderIds).limit(orderIds.length);
    if (error) throw error; return new Map((data ?? []).map(o => [o.id, o.expected_delivery as string | null]));
  } });
  const content = useContentTranslation(data.rows.map(r => r.name === 'Photo request' ? '' : r.name));
  const text = (s: string) => content.text(photoRequestName(s, es));
  const receive = async (ids: string[]) => { if (busy) return; setBusy(true); try {
    const { data: n, error } = await supabase.rpc('confirm_items_received', { _ids: ids }); if (error || !n) throw error ?? new Error('none');
    await data.refresh(); toast.success(es ? 'Recibido' : 'Received');
  } catch { toast.error(es ? 'No se pudo confirmar. Vuelve a intentarlo.' : 'Could not confirm. Please try again.'); } finally { setBusy(false); } };
  const houses = [...new Set(data.rows.map(r => r.property_id))];
  return <div className="space-y-6"><TranslationNotice value={content} />
    {data.isLoading && <p>{es ? 'Cargando…' : 'Loading…'}</p>}
    {!data.isLoading && !data.rows.length && <p className="text-muted-foreground">{es ? 'No hay nada pedido.' : 'Nothing ordered.'}</p>}
    {houses.map(h => <section key={h ?? 'none'} className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3 lg:items-start"><h3 className="font-display text-xl break-words lg:col-span-full">{houseName(h) || (es ? 'Casa' : 'House')}</h3>
      {byOrder(data.rows.filter(r => r.property_id === h)).map(([id, lines]: [string, HouseRequest[]]) => { const exp = orders.data?.get(lines[0].order_id ?? ''); return <article key={id} className="bg-card border border-border rounded-lg p-3 min-w-0 space-y-2">
        <ul className="space-y-1">{lines.map(r => <li key={r.id} className="flex justify-between gap-3 min-w-0"><span className="font-medium break-words min-w-0">{text(r.name)} <FamilyPlaneBadge item={plane.library?.get(r.library_item_id ?? '')} country={plane.countries?.get(r.property_id)} es={es}/></span><span className="shrink-0">× {r.quantity || '1'}</span></li>)}</ul>
        <p className="text-sm text-muted-foreground break-words">{[...new Set(lines.map(r => data.names.get(r.created_by ?? '')).filter(Boolean))].join(', ')} · {es ? 'Pedido' : 'Ordered'} {stampLabel(lines[0].ordered_at, es)}{exp ? ` · ${es ? 'Llega' : 'Expected'} ${displayDelivery(exp, es)}` : ''}</p>
        <Button className="w-full min-h-14 text-base" disabled={busy} onClick={() => receive(lines.map(r => r.id))}>{es ? 'Ha llegado' : 'It has arrived'}</Button>
      </article>; })}</section>)}
  </div>;
}

export function ArrivedTab({ es }: { es: boolean }) {
  const data = useHouseRequests(null, true, 'received'); const houseName = useHouseNames();
  const content = useContentTranslation(data.rows.map(r => r.name === 'Photo request' ? '' : r.name));
  const rows = [...data.rows].sort((a, b) => (b.received_at ?? '').localeCompare(a.received_at ?? ''));
  const houses = [...new Set(rows.map(r => r.property_id))];
  return <div className="space-y-6"><TranslationNotice value={content} />
    {data.isLoading && <p>{es ? 'Cargando…' : 'Loading…'}</p>}
    {!data.isLoading && !rows.length && <p className="text-muted-foreground">{es ? 'Nada ha llegado en los últimos 30 días.' : 'Nothing arrived in the last 30 days.'}</p>}
    {houses.map(h => <section key={h ?? 'none'} className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3 lg:items-start"><h3 className="font-display text-xl break-words lg:col-span-full">{houseName(h) || (es ? 'Casa' : 'House')}</h3>
      {rows.filter(r => r.property_id === h).map(r => <article key={r.id} className="bg-card border border-border rounded-lg p-3 min-w-0">
        <div className="flex justify-between gap-3 min-w-0"><span className="font-medium break-words min-w-0">{content.text(photoRequestName(r.name, es))}</span><span className="shrink-0">× {r.quantity || '1'}</span></div>
        <p className="text-sm text-muted-foreground">{es ? 'Llegó' : 'Arrived'} {stampLabel(r.received_at, es)}</p>
      </article>)}</section>)}
  </div>;
}
