import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { retailerLink, retailerHost, type LibInfo, type ListLine } from "@/lib/amazonCart";
import { Check, ExternalLink, Store } from "lucide-react";

interface View {
  lines: ListLine[];
  lib: Map<string, LibInfo>;
  onMarkPlaced?: () => void;
  /** Hide the button when no line has a link. */
  requireLink?: boolean;
  className?: string;
  /** Country of the house the order is for; picks the UK link for United Kingdom. */
  country?: string | null;
}

/** "Go to retailer": a plain per-item list of links to buy each item. */
export function RetailerLinksView({ lines, lib, onMarkPlaced, requireLink, className, country }: View) {
  const { language } = useLanguage();
  const es = language === "es";
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const items = lines.map(l => { const info = l.library_item_id ? lib.get(l.library_item_id) : undefined; return { name: l.name, quantity: l.quantity || info?.default_quantity || "1", url: retailerLink(info, country) }; });
  if (!lines.length || (requireLink && !items.some(i => i.url))) return null;
  const go = es ? "Ir a la tienda" : "Go to retailer";
  return <>
    <Button variant="outline" className={className ?? "w-full min-h-11 h-auto whitespace-normal"} onClick={() => setOpen(true)}><Store />{go}</Button>
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setOpened(false); }}>
      <DialogContent className="h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col max-w-full sm:max-w-lg">
        <DialogHeader><DialogTitle>{es ? "Dónde comprar" : "Where to buy"}</DialogTitle></DialogHeader>
        <ul className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 py-2 text-base">
          {items.map((it, i) => <li key={i} className="rounded-lg border border-border p-3 min-w-0 space-y-2">
            <div className="flex justify-between gap-3 min-w-0"><span className="break-words min-w-0">{it.name}</span><span className="shrink-0 tabular-nums">× {it.quantity}</span></div>
            {it.url ? <Button asChild variant="outline" className="w-full min-h-11 h-auto whitespace-normal break-all">
              <a href={it.url} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}><ExternalLink />{es ? `Ir a ${retailerHost(it.url)}` : `Go to ${retailerHost(it.url)}`}</a>
            </Button> : <p className="text-muted-foreground">{es ? "No hay enlace guardado" : "No link saved"}</p>}
          </li>)}
        </ul>
        {opened && onMarkPlaced && <div className="border-t border-border pt-3"><Button variant="outline" className="w-full min-h-11" onClick={() => { setOpen(false); onMarkPlaced(); }}>
          <Check />{es ? "Después de comprar: marcar como colocado" : "After buying: mark as placed"}</Button></div>}
      </DialogContent>
    </Dialog>
  </>;
}

/** Loads an order's submitted list and its library links. */
export function AmazonCartButton({ orderId, propertyId, onMarkPlaced }: { orderId: string; propertyId?: string | null; onMarkPlaced?: () => void }) {
  const { data } = useQuery({
    queryKey: ["retailer-links", orderId, propertyId ?? null],
    queryFn: async () => {
      const { data: sub } = await supabase.from("order_list_submissions").select("lines").eq("order_id", orderId).limit(1).maybeSingle();
      const lines = ((sub?.lines as unknown as ListLine[]) ?? []).filter(l => l && l.name);
      const ids = [...new Set(lines.map(l => l.library_item_id).filter(Boolean) as string[])];
      const { data: li } = ids.length ? await supabase.from("order_library_items").select("id, asin, website_url, uk_asin, uk_website_url, default_quantity").in("id", ids).limit(500) : { data: [] };
      const { data: prop } = propertyId ? await supabase.from("properties").select("country").eq("id", propertyId).maybeSingle() : { data: null };
      return { country: prop?.country ?? null, lines, lib: new Map<string, LibInfo>(((li ?? []) as Array<LibInfo & { id: string }>).map(r => [r.id, r])) };
    },
  });
  if (!data?.lines.length) return null;
  return <RetailerLinksView {...data} onMarkPlaced={onMarkPlaced} />;
}
