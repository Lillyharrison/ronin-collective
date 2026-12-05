import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { usePermissions } from "@/hooks/usePermissions";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { OrderDetailModal, Order } from "@/components/orders/OrderDetailModal";
import { OrderLibraryTab } from "@/components/orders/library/OrderLibraryTab";
import { BookOpen } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useNavigation } from "@/contexts/NavigationContext";
import { OrderedTab, ArrivedTab } from '@/components/orders/requests/ManagementPipeline';

import { RequesterOrders } from '@/components/orders/requests/RequesterOrders';
import { RequestsQueue } from '@/components/orders/requests/RequestsQueue';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';

export function OrdersSection() {
  const { canEdit, userId } = usePermissions();
  const canChange = canEdit('orders');
  const [params, setParams] = useSearchParams();
  const waiting = useQuery({ queryKey: ['request-counts', userId, 'more-badge'], enabled: canChange, refetchInterval: 60000, queryFn: async () => {
    const { count, error } = await supabase.from('shopping_list_items').select('id', { count: 'exact', head: true }).eq('status', 'requested');
    if (error) throw error; return count ?? 0;
  } });
  if (canChange && params.get('more') === '1') return <ManagementOrders onBack={() => { const q = new URLSearchParams(params); ['more','view','batch','order','list'].forEach(k => q.delete(k)); setParams(q, { replace: true }); }} />;
  return <RequesterOrders onMore={canChange ? () => { const q = new URLSearchParams(params); q.set('more','1'); q.delete('view'); setParams(q); } : undefined} moreCount={waiting.data ?? 0} />;
}

type PipeTab = "order" | "ordered" | "arrived";

function ManagementOrders({ onBack }: { onBack: () => void }) {
  const { language } = useLanguage();
  const isL = language === "es";
  const { canAdd, userId } = usePermissions();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useLocalStorage<PipeTab>("orders-pipeline-tab", "order");
  const [requesting, setRequesting] = useState(params.get('view') === 'request');
  const [library, setLibrary] = useState(false);
  const [modalOrder, setModalOrder] = useState<Order | null>(null);
  const counts = useQuery({ queryKey: ['request-counts', userId, 'pipeline'], refetchInterval: 60000, queryFn: async () => {
    const res = await Promise.all(['requested', 'ordered'].map(st => supabase.from('shopping_list_items').select('id', { count: 'exact', head: true }).eq('status', st)));
    const bad = res.find(r => r.error); if (bad) throw bad.error; return { requested: res[0].count ?? 0, ordered: res[1].count ?? 0 };
  } });
  const { registerBackHandler } = useNavigation();
  useEffect(() => { if (params.get('view') === 'requests') setTab('order'); if (params.get('view') === 'request') setRequesting(true); }, [params.get('view')]);
  const closeOrder = () => { setModalOrder(null); const next = new URLSearchParams(params); next.delete("order"); setParams(next, { replace: true }); };
  useEffect(() => {
    const id = params.get("order"); if (!id) return; let cancelled = false;
    supabase.from("orders")
      .select("id, title, description, property_id, status, expected_delivery, delivered_at, carrier, tracking_number, tracking_url, packing_list, notes, created_at, assigned_to, property:properties(name), assignee:profiles!orders_assigned_to_fkey(full_name)")
      .eq("id", id).maybeSingle().then(({ data }) => { if (!cancelled && data) setModalOrder(data as unknown as Order); });
    return () => { cancelled = true; };
  }, [params.get("order")]);
  useEffect(() => {
    registerBackHandler(() => {
      if (modalOrder) { closeOrder(); return true; }
      if (library) { setLibrary(false); return true; }
      onBack(); return true;
    });
    return () => registerBackHandler(null);
  }, [modalOrder, library, params, registerBackHandler, onBack]);

  if (requesting) return <RequesterOrders management onExit={()=>{setRequesting(false);const q=new URLSearchParams(params);q.delete('view');setParams(q,{replace:true});}} />;
  const tabs: { id: PipeTab; label: string }[] = [
    { id: 'order', label: `${isL ? 'Por pedir' : 'To order'} (${counts.data?.requested ?? 0})` },
    { id: 'ordered', label: `${isL ? 'Pedido' : 'Ordered'} (${counts.data?.ordered ?? 0})` },
    { id: 'arrived', label: isL ? 'Llegado' : 'Arrived' },
  ];
  return (
    <div className="animate-fade-in pb-6 min-w-0">
      <div className="px-4 pt-5 pb-3 max-w-3xl lg:max-w-[1400px] lg:px-6 mx-auto flex flex-wrap items-center gap-2">
        <Button variant="ghost" className="min-h-11" onClick={library ? () => setLibrary(false) : onBack}>{isL ? '‹ Volver' : '‹ Back'}</Button>
        <h1 className="font-display text-2xl flex-1 min-w-0 break-words">{library ? (isL ? 'Biblioteca' : 'Library') : (isL ? 'Pedidos' : 'Orders')}</h1>
        {!library && <Button variant="outline" className="min-h-11 h-auto whitespace-normal gap-2" onClick={() => setLibrary(true)}><BookOpen size={18} />{isL ? 'Biblioteca' : 'Library'}</Button>}
        {!library && canAdd('orders') && <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => setRequesting(true)}>{isL ? 'Pedir algo' : 'Request something'}</Button>}
      </div>
      {library ? <OrderLibraryTab /> : <>
        <div role="tablist" className="px-4 max-w-3xl lg:max-w-[1400px] lg:px-6 mx-auto grid grid-cols-3 gap-1">
          {tabs.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cn("min-h-12 px-2 rounded-lg text-base font-medium break-words", tab === t.id ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground")}>{t.label}</button>)}
        </div>
        {tab === 'order' && <RequestsQueue />}
        {tab === 'ordered' && <div className="px-4 py-4 max-w-3xl lg:max-w-[1400px] lg:px-6 mx-auto"><OrderedTab es={isL} /></div>}
        {tab === 'arrived' && <div className="px-4 py-4 max-w-3xl lg:max-w-[1400px] lg:px-6 mx-auto"><ArrivedTab es={isL} /></div>}
      </>}
      {modalOrder && <OrderDetailModal order={modalOrder} onClose={closeOrder} onSaved={() => {}} />}
    </div>
  );
}
