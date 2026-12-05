/** Read-only library item view with shopping-list and edit actions. */
import { useRef, useState, type TouchEvent } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ExternalLink, Lock, RefreshCw, Package, ShoppingBag, ZoomIn } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useScopedProperties } from "@/hooks/useScopedProperties";
import { stockCountry } from "@/components/orders/requests/logic";
import { cn } from "@/lib/utils";
import { AddToShoppingListSheet } from "./AddToShoppingListSheet";
import type { OrderLibraryItem } from "@/hooks/useOrderLibrary";

interface Props {
  item: OrderLibraryItem | null;
  onClose: () => void;
  onEdit?: (item: OrderLibraryItem) => void;
  canEdit: boolean;
}

const CATEGORY_LABELS: Record<string, [string, string]> = {
  food: ["Food & Drink", "Comida y bebida"],
  cleaning: ["Cleaning", "Limpieza"],
  supplies: ["Supplies", "Suministros"],
  personal: ["Personal Care", "Cuidado personal"],
  laundry: ["Laundry", "Lavandería"],
  tech: ["Tech & Electronics", "Tecnología"],
  other: ["Other", "Otro"],
};

function touchDistance(touches: React.TouchList) {
  const [first, second] = [touches[0], touches[1]];
  return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
}

export function LibraryItemDetailModal({ item, onClose, onEdit, canEdit }: Props) {
  const { language } = useLanguage();
  const isL = language === "es";
  const { properties } = useScopedProperties();
  const [showAdd, setShowAdd] = useState(false);
  const [showZoom, setShowZoom] = useState(false);
  const [zoom, setZoom] = useState(1);
  const pinch = useRef<{ distance: number; scale: number } | null>(null);

  if (!item) return null;
  const isDeprecated = item.status === "no_longer_preferred";
  const selectedHouseIds = item.property_ids ?? [];
  const usHouseIds = properties.filter((property) => stockCountry(property.country) === "us").map((property) => property.id);
  const isUsOnly =
    usHouseIds.length > 0 &&
    selectedHouseIds.length === usHouseIds.length &&
    usHouseIds.every((id) => selectedHouseIds.includes(id));
  const selectedHouseNames = selectedHouseIds.map((id) => properties.find((property) => property.id === id)?.name);
  const housesLabel = selectedHouseIds.length === 0
    ? isL ? "Todas las casas" : "All houses"
    : isUsOnly
      ? isL ? "No disponible en Reino Unido" : "Not available in UK"
      : selectedHouseNames.every(Boolean)
        ? selectedHouseNames.join(", ")
        : isL ? "Casas específicas" : "Specific houses";
  const categoryLabel = CATEGORY_LABELS[item.category]?.[isL ? 1 : 0] ?? item.category;

  const openZoom = () => {
    setZoom(1);
    setShowZoom(true);
  };
  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      pinch.current = { distance: touchDistance(event.touches), scale: zoom };
    }
  };
  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 2 || !pinch.current || pinch.current.distance === 0) return;
    const nextZoom = pinch.current.scale * touchDistance(event.touches) / pinch.current.distance;
    setZoom(Math.min(4, Math.max(1, nextZoom)));
  };
  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length < 2) pinch.current = null;
  };

  return (
    <>
      <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="desktop-entry-dialog flex h-[90dvh] flex-col overflow-hidden sm:h-auto sm:max-h-[90dvh] sm:max-w-lg">
          <DialogHeader className="min-w-0 shrink-0 space-y-0 text-left">
            <div className="flex min-w-0 items-start gap-3">
              {item.image_url ? (
                <button
                  type="button"
                  onClick={openZoom}
                  aria-label={isL ? "Ampliar imagen" : "Zoom image"}
                  className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-border bg-muted/30 p-2"
                >
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className={cn("h-full w-full object-contain", isDeprecated && "grayscale")}
                  />
                  <span className="pointer-events-none absolute bottom-1 right-1 rounded-md border border-border bg-background/90 p-1 text-muted-foreground">
                    <ZoomIn size={14} />
                  </span>
                </button>
              ) : (
                <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/30">
                  <Package size={36} className="text-muted-foreground/30" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <DialogTitle className="break-words pr-6 text-lg leading-tight">{item.name}</DialogTitle>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold",
                      isDeprecated
                        ? "border-border bg-muted text-muted-foreground"
                        : "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", isDeprecated ? "bg-muted-foreground/60" : "bg-emerald-500")} />
                    {isDeprecated
                      ? isL ? "Ya no preferido" : "No longer preferred"
                      : isL ? "Preferido" : "Preferred"}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold",
                      item.substitutions_allowed
                        ? "border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                        : "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                    )}
                  >
                    {item.substitutions_allowed ? <RefreshCw size={11} /> : <Lock size={11} />}
                    {item.substitutions_allowed
                      ? isL ? "Sustituciones permitidas" : "Substitutions allowed"
                      : isL ? "Sin sustituciones" : "No substitutions"}
                  </span>
                </div>

                <div className="mt-2 space-y-0.5">
                  {item.category && <CompactField label={isL ? "Categoría" : "Category"} value={categoryLabel} />}
                  {item.size && <CompactField label={isL ? "Tamaño" : "Size"} value={item.size} />}
                  {item.default_quantity && <CompactField label={isL ? "Cantidad estándar" : "Default quantity"} value={item.default_quantity} />}
                  {item.purchase && <CompactField label={isL ? "Compra" : "Purchase"} value={item.purchase} />}
                </div>
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden pt-1 sm:flex-none sm:overflow-visible">
            {(item.website_url || item.uk_website_url) && (
              <div className="flex min-w-0 gap-2">
                {item.website_url && (
                  <Button asChild variant="outline" className="min-w-0 flex-1 gap-1.5 whitespace-normal">
                    <a href={item.website_url} target="_blank" rel="noreferrer">
                      <ExternalLink size={14} className="shrink-0" />
                      {isL ? "Enlace EE. UU." : "US link"}
                    </a>
                  </Button>
                )}
                {item.uk_website_url && (
                  <Button asChild variant="outline" className="min-w-0 flex-1 gap-1.5 whitespace-normal">
                    <a href={item.uk_website_url} target="_blank" rel="noreferrer">
                      <ExternalLink size={14} className="shrink-0" />
                      {isL ? "Enlace Reino Unido" : "UK link"}
                    </a>
                  </Button>
                )}
              </div>
            )}

            <Field label={isL ? "Casas" : "Houses"}>
              <p className="break-words leading-5">{housesLabel}</p>
            </Field>

            {item.notes && (
              <Field label={isL ? "Notas" : "Notes"}>
                <div className="max-h-24 overflow-y-auto overflow-x-hidden rounded-md border border-border bg-muted/20 p-2">
                  <p className="whitespace-pre-wrap break-words leading-5">{item.notes}</p>
                </div>
              </Field>
            )}

            {item.search_aliases.length > 0 && (
              <Field label={isL ? "Conocido como" : "Also known as"}>
                <div className="flex flex-wrap gap-1.5">
                  {item.search_aliases.map((alias) => (
                    <span
                      key={alias}
                      className="max-w-full break-words rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[0.6875rem] text-muted-foreground"
                    >
                      {alias}
                    </span>
                  ))}
                </div>
              </Field>
            )}
          </div>

          <div className="flex shrink-0 gap-2 border-t border-border pt-3">
            {canEdit && onEdit && (
              <Button variant="outline" onClick={() => onEdit(item)} className="flex-1">
                {isL ? "Editar" : "Edit"}
              </Button>
            )}
            <Button onClick={() => setShowAdd(true)} className="flex-1 gap-1.5">
              <ShoppingBag size={14} />
              {isL ? "Agregar a la lista" : "Add to list"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {showZoom && item.image_url && (
        <Dialog open={showZoom} onOpenChange={setShowZoom}>
          <DialogContent className="desktop-entry-dialog z-[60] flex h-[90dvh] w-[calc(100vw-1rem)] max-w-3xl flex-col overflow-hidden sm:h-auto sm:max-h-[90dvh]">
            <DialogHeader>
              <DialogTitle>{isL ? "Imagen ampliada" : "Enlarged image"}</DialogTitle>
            </DialogHeader>
            <div
              className="flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/30 p-3 sm:flex-none"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
            >
              <img
                src={item.image_url}
                alt={item.name}
                className={cn("max-h-[65dvh] max-w-full object-contain", isDeprecated && "grayscale")}
                style={{ transform: `scale(${zoom})` }}
              />
            </div>
            <p className="shrink-0 text-center text-xs text-muted-foreground">
              {isL ? "Pellizca para ampliar" : "Pinch to zoom"}
            </p>
          </DialogContent>
        </Dialog>
      )}

      {showAdd && (
        <AddToShoppingListSheet
          item={item}
          open={showAdd}
          onClose={() => setShowAdd(false)}
          onAdded={onClose}
        />
      )}
    </>
  );
}

function CompactField({ label, value }: { label: string; value: string }) {
  return (
    <p className="break-words text-sm leading-5">
      <span className="text-muted-foreground">{label}: </span>
      <span className="text-foreground">{value}</span>
    </p>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}
