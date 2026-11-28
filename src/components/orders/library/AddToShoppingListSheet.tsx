import { useContentTranslation, TranslationNotice } from "@/components/ContentTranslation";
/**
 * AddToShoppingListSheet — confirms quantity + notes before adding a
 * library item to the global shopping list. Stores `library_item_id`
 * so the shopping list can render the "from library" chip.
 */
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { logger } from "@/lib/logger";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";
import { useScopedProperties } from "@/hooks/useScopedProperties";
import { defaultQuantity, requestPayload } from "@/components/orders/requests/logic";

interface Props {
  item: OrderLibraryItem;
  open: boolean;
  onClose: () => void;
  onAdded?: () => void;
}

export function AddToShoppingListSheet({ item, open, onClose, onAdded }: Props) {
  const { language } = useLanguage();
  const isL = language === "es";
  const content=useContentTranslation(open ? [item.name,item.notes??"",item.size??""] : []);

  const [quantity, setQuantity] = useState(item.default_quantity ?? "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { properties } = useScopedProperties();
  const [house, setHouse] = useState<string>(properties.length === 1 ? properties[0].id : "");
  const houseId = properties.length === 1 ? properties[0].id : house;

  const handleAdd = async () => {
    setSubmitting(true);
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!houseId) { setSubmitting(false); return; }
    if (!userId) {
      toast.error(isL ? "Inicia sesión." : "You must be signed in.");
      setSubmitting(false);
      return;
    }
    // Same draft line the staff Request screen creates; it goes out through My list > Send list.
    const payload = requestPayload({ houseId, userId, name: item.name, quantity: defaultQuantity(quantity), notes: notes.trim() || item.notes || "", libraryItem: { id: item.id, category: item.category } as never });
    const { error } = await supabase.from("shopping_list_items").insert(payload);
    setSubmitting(false);
    if (error) {
      logger.error("[AddToShoppingListSheet] insert failed", error);
      toast.error(error.message ?? (isL ? "No se pudo agregar." : "Could not add to list."));
      return;
    }
    toast.success(isL ? "Añadido a Mi lista. Envíala cuando esté lista." : "Added to My list. Send it when ready.");
    onAdded?.();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="desktop-entry-dialog h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">
            {isL ? "Añadir a Mi lista" : "Add to My list"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pt-2">
          <TranslationNotice value={content}/>
          {item.size&&<p className="text-sm text-muted-foreground">{content.text(item.size)}</p>}
          <div className="rounded-xl border border-border bg-muted/30 p-3 text-sm">
            <p className="font-semibold text-foreground">{content.text(item.name)}</p>
            {item.notes && (
              <p className="mt-1 text-xs text-muted-foreground">{content.text(item.notes)}</p>
            )}
          </div>

          {properties.length > 1 && <div className="space-y-1.5">
            <Label htmlFor="house">{isL ? "Casa" : "House"}</Label>
            <select id="house" value={house} onChange={e => setHouse(e.target.value)} className="w-full min-h-11 rounded-md border border-input bg-background px-3 text-base">
              <option value="">{isL ? "Elige una casa" : "Choose a house"}</option>
              {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>}
          <div className="space-y-1.5">
            <Label htmlFor="qty">{isL ? "Cantidad" : "Quantity"}</Label>
            <Input
              id="qty"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={isL ? "ej. 12 unidades" : "e.g. 12 units"}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">
              {isL ? "Notas adicionales" : "Additional notes"}{" "}
              <span className="text-xs text-muted-foreground">({isL ? "opcional" : "optional"})</span>
            </Label>
            <Textarea className="desktop-entry-textarea"
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder={isL ? "Algo específico para esta compra…" : "Anything specific for this order…"}
            />
          </div>
        </div>

        <div className="flex gap-2 pt-3 border-t border-border">
          <Button variant="outline" onClick={onClose} className="flex-1">
            {isL ? "Cancelar" : "Cancel"}
          </Button>
          <Button onClick={handleAdd} disabled={submitting || !houseId} className="flex-1">
            {submitting ? (isL ? "Agregando…" : "Adding…") : (isL ? "Agregar" : "Add")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
