/**
 * LibraryItemFormModal — create or edit an Order Library item.
 *
 * Used by OrderLibraryTab for both "New" and "Edit" flows. Includes
 * a destructive Delete action when editing an existing item.
 */
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { addToLibraryArgs, fullLibraryArgs, addedMessage } from "@/components/orders/requests/addToLibrary";
import type { HouseRequest } from "@/components/orders/requests/logic";
import { isValidAsin, parseAmazonUrl, amazonDpUrl, type AmazonChoice } from "@/lib/amazonCart";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Upload, Loader2, Package, Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { useScopedProperties } from "@/hooks/useScopedProperties";
import {
  useOrderLibrary,
  type OrderLibraryItem,
  type LibraryStatus,
} from "@/hooks/useOrderLibrary";

interface Props {
  open: boolean;
  item: OrderLibraryItem | null; // null = create mode
  onClose: () => void;
  request?: HouseRequest;
  onDone?: () => void | Promise<void>;
}

const CATEGORY_OPTIONS = [
  { key: "food",     label: "Food & Drink",       labelEs: "Comida y bebida" },
  { key: "cleaning", label: "Cleaning",           labelEs: "Limpieza" },
  { key: "supplies", label: "Supplies",           labelEs: "Suministros" },
  { key: "personal", label: "Personal Care",      labelEs: "Cuidado personal" },
  { key: "laundry",  label: "Laundry",            labelEs: "Lavandería" },
  { key: "tech",     label: "Tech & Electronics", labelEs: "Tecnología" },
  { key: "other",    label: "Other",              labelEs: "Otro" },
];

export function LibraryItemFormModal({ open, item, onClose, request, onDone }: Props) {
  const { language } = useLanguage();
  const isL = language === "es";
  const { createItem, updateItem, deleteItem, uploadImage } = useOrderLibrary();
  const { properties } = useScopedProperties();
  const qc = useQueryClient();
  const [similar, setSimilar] = useState<{ id: string; name: string; image_url: string | null; size: string | null }[]>([]);
  const original = request?.name === "Photo request" ? "" : request?.name ?? "";

  const [name, setName] = useState("");
  const [category, setCategory] = useState("supplies");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [asin, setAsin] = useState("");
  const [ukWebsiteUrl, setUkWebsiteUrl] = useState("");
  const [ukAsin, setUkAsin] = useState("");
  const [site, setSite] = useState<AmazonChoice | null>(null);
  const [notes, setNotes] = useState("");
  const [defaultQty, setDefaultQty] = useState("");
  const [size, setSize] = useState("");
  const [purchase, setPurchase] = useState("");
  const [status, setStatus] = useState<LibraryStatus>("preferred");
  const [subAllowed, setSubAllowed] = useState(false);
  const [aliases, setAliases] = useState("");
  const [propertyIds, setPropertyIds] = useState<string[]>([]);
  const [showConstructionHouses, setShowConstructionHouses] = useState(false);
  const [notAvailableInUk, setNotAvailableInUk] = useState(false);
  const [sendOnPlane, setSendOnPlane] = useState(false);
  const previousHouses = useRef<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  // Hydrate when item changes
  useEffect(() => {
    setDuplicating(false);
    setShowConstructionHouses(false);
    previousHouses.current = null;
    setNotAvailableInUk(item?.not_available_in_uk ?? false);
    setSendOnPlane(item?.not_available_in_uk ? item.send_on_plane ?? false : false);
    if (item) {
      setName(item.name);
      setCategory(item.category);
      setImageUrl(item.image_url);
      setWebsiteUrl(item.website_url ?? "");
      setAsin(item.asin ?? "");
      setUkWebsiteUrl(item.uk_website_url ?? "");
      setUkAsin(item.uk_asin ?? "");
      setNotes(item.notes ?? "");
      setDefaultQty(item.default_quantity ?? "");
      setSize(item.size ?? "");
      setPurchase(item.purchase ?? "");
      setStatus(item.status);
      setSubAllowed(item.substitutions_allowed);
      setAliases((item.search_aliases ?? []).join(", "));
      setPropertyIds(item.property_ids ?? []);
    } else {
      setName(original);
      setCategory(request ? "other" : "supplies");
      setImageUrl(request?.photo_url ?? null);
      setWebsiteUrl("");
      setAsin("");
      setUkWebsiteUrl("");
      setUkAsin("");
      setNotes("");
      setDefaultQty(request?.quantity ?? "");
      setSize("");
      setPurchase("");
      setStatus("preferred");
      setSubAllowed(false);
      setAliases(original);
      setPropertyIds([]);
    }
    setSite(null);
  }, [item, open, request]);

  useEffect(() => {
    setSimilar([]);
    if (!open || !request || name.trim().length < 3) return;
    let live = true;
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc('library_similar_items', { _name: name.trim(), _property_id: request.property_id });
      if (live) setSimilar(error ? [] : data ?? []);
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [open, request?.property_id, name]);

  const saveRequest = async (payload: Parameters<typeof fullLibraryArgs>[1] | null, existing: string | null = null) => {
    if (!request) return false;
    try {
      const args = payload ? fullLibraryArgs(request.id, payload) : addToLibraryArgs(request.id, { name: name || original || 'Item', category, size, defaultQuantity: defaultQty, asin: null, allHouses: true, substitutions: subAllowed, aliases: aliases.split(',') }, existing);
      const { data, error } = await supabase.rpc('add_request_to_library' as never, args as never);
      if (error) throw error;
      const result = data as { item_id?: string; linked_requests?: number } | null;
      if (!result?.item_id) throw new Error(isL ? 'No se pudo añadir a la biblioteca.' : 'Could not add to the library.');
      toast.success(addedMessage(Number(result.linked_requests ?? 1), isL));
      await qc.invalidateQueries({ predicate: q => q.queryKey.some(k => typeof k === 'string' && /library|repeat/.test(k)) });
      await onDone?.();
      return true;
    } catch (error) {
      toast.error((error as { message?: string })?.message || (isL ? 'No se pudo añadir a la biblioteca.' : 'Could not add to the library.'));
      return false;
    }
  };

  const useExisting = async (id: string) => {
    if (saving) return;
    setSaving(true);
    const ok = await saveRequest(null, id);
    setSaving(false);
    if (ok) onClose();
  };

  const usHouseIds = properties.filter(p => p.country === "USA").map(p => p.id);
  // Display only: retain the full properties feed for country scope and saves.
  // Saved selections stay visible; automatic USA selections do not reveal chips.
  const hiddenConstructionHouses = properties.filter(p => p.status === "under_construction" && !item?.property_ids?.includes(p.id));
  const chipProperties = showConstructionHouses
    ? properties
    : properties.filter(p => !hiddenConstructionHouses.some(hidden => hidden.id === p.id));
  const usInScope = propertyIds.length === 0 || properties.some(p => p.country === "USA" && propertyIds.includes(p.id));
  const ukInScope = propertyIds.length === 0 || properties.some(p => p.country === "United Kingdom" && propertyIds.includes(p.id));
  // Keep the active UK question visible after its own restriction removes London.
  const showUkSection = ukInScope || notAvailableInUk;
  const restricted = notAvailableInUk && !sendOnPlane;
  const restrictHouses = () => {
    previousHouses.current = [...propertyIds];
    setPropertyIds(propertyIds.length === 0 ? usHouseIds : propertyIds.filter(id => !properties.some(p => p.id === id && p.country === "United Kingdom")));
  };
  const restoreHouses = () => {
    if (previousHouses.current !== null) setPropertyIds(previousHouses.current);
    previousHouses.current = null;
  };
  const changeAvailability = (checked: boolean) => {
    setNotAvailableInUk(checked);
    setSendOnPlane(false);
    if (checked) restrictHouses();
    else restoreHouses();
  };
  const changePlane = (checked: boolean) => {
    setSendOnPlane(checked && notAvailableInUk);
    if (checked) restoreHouses();
    else restrictHouses();
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    const url = await uploadImage(file);
    if (url) setImageUrl(url);
    setUploading(false);
  };

  // A bare code with no link needs a UK/US choice so it is never saved without a site.
  const needSite = usInScope && isValidAsin(asin.trim()) && !websiteUrl.trim() && !site;
  const handleSave = async () => {
    if (saving || !name.trim()) return;
    if (usInScope && asin.trim() && !isValidAsin(asin.trim())) return;
    if (ukInScope && !notAvailableInUk && ukAsin.trim() && !isValidAsin(ukAsin.trim())) return;
    if (restricted && propertyIds.length === 0) return;
    if (needSite) return;
    setSaving(true);
    const aliasArr = aliases
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);
    const payload = {
      name: name.trim(),
      category,
      image_url: imageUrl,
      website_url: usInScope ? websiteUrl.trim() || (isValidAsin(asin.trim()) && site ? amazonDpUrl(asin.trim(), site) : null) : null,
      asin: usInScope ? asin.trim() || null : null,
      uk_website_url: ukInScope && !notAvailableInUk ? ukWebsiteUrl.trim() || (isValidAsin(ukAsin.trim()) ? amazonDpUrl(ukAsin.trim(), "uk") : null) : null,
      uk_asin: ukInScope && !notAvailableInUk ? ukAsin.trim() || null : null,
      not_available_in_uk: showUkSection && notAvailableInUk,
      send_on_plane: showUkSection && notAvailableInUk && sendOnPlane,
      notes: notes.trim() || null,
      default_quantity: defaultQty.trim() || null,
      size: size.trim() || null,
      purchase: purchase.trim() || null,
      status,
      substitutions_allowed: subAllowed,
      search_aliases: aliasArr,
      property_ids: propertyIds,
    };
    const result = request
      ? await saveRequest(payload)
      : item && !duplicating
      ? await updateItem(item.id, payload)
      : await createItem(payload);
    setSaving(false);
    if (result) onClose();
  };

  const handleDelete = async () => {
    if (!item) return;
    setSaving(true);
    const ok = await deleteItem(item.id);
    setSaving(false);
    if (ok) {
      setConfirmDelete(false);
      onClose();
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && !saving && onClose()}>
        <DialogContent className="desktop-entry-dialog h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {item && !duplicating
                ? isL ? "Editar artículo" : "Edit library item"
                : isL ? "Nuevo artículo" : "New library item"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden space-y-3 pt-1 pr-1">
            {request && similar.length > 0 && <div className="space-y-2">
              <p className="font-medium">{isL ? 'Ya está en la biblioteca:' : 'Already in the library:'}</p>
              {similar.map(s => <div key={s.id} className="flex items-center gap-3 border border-border rounded-lg p-2 min-w-0">
                {s.image_url ? <img src={s.image_url} alt="" className="h-12 w-12 rounded object-cover shrink-0" /> : <div className="h-12 w-12 rounded bg-muted shrink-0" />}
                <div className="min-w-0 flex-1"><p className="break-words">{s.name}</p>{s.size && <p className="text-sm text-muted-foreground break-words">{s.size}</p>}</div>
                <Button variant="outline" className="min-h-11 h-auto whitespace-normal shrink-0" disabled={saving} onClick={() => useExisting(s.id)}>{isL ? 'Usar este' : 'Use this one'}</Button>
              </div>)}
            </div>}
            {/* Image */}
            <div className="flex items-center gap-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/30 p-1">
                {imageUrl ? (
                  <img src={imageUrl} alt="" className="h-full w-full object-contain" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Package size={24} className="text-muted-foreground/40" />
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs">{isL ? "Imagen" : "Image"}</Label>
                <div className="flex gap-2">
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs hover:bg-accent">
                    {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                    {isL ? "Subir" : "Upload"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
                    />
                  </label>
                  {imageUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setImageUrl(null)}
                      className="h-8 px-2 text-xs"
                    >
                      {isL ? "Quitar" : "Remove"}
                    </Button>
                  )}
                </div>
                <Input
                  placeholder={isL ? "o pega URL de imagen" : "or paste image URL"}
                  value={imageUrl ?? ""}
                  onChange={(e) => setImageUrl(e.target.value || null)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">{isL ? "Nombre" : "Name"}</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">{isL ? "Categoría" : "Category"}</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((c) => (
                      <SelectItem key={c.key} value={c.key}>
                        {isL ? c.labelEs : c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">{isL ? "Estado" : "Status"}</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as LibraryStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="preferred">
                      {isL ? "Preferido" : "Preferred"}
                    </SelectItem>
                    <SelectItem value="no_longer_preferred">
                      {isL ? "Ya no preferido" : "No longer preferred"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">{isL ? "Cantidad estándar" : "Default quantity"}</Label>
                <Input
                  value={defaultQty}
                  onChange={(e) => setDefaultQty(e.target.value)}
                  placeholder={isL ? "p. ej. 4" : "e.g. 4"}
                />
              </div>
              <div>
                <Label className="text-xs">{isL ? "Tamaño" : "Size"}</Label>
                <Input
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder={isL ? "p. ej. 32 oz" : "e.g. 32 oz"}
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">{isL ? "Compra" : "Purchase"}</Label>
              <Input
                value={purchase}
                onChange={(e) => setPurchase(e.target.value)}
                placeholder={isL ? "p. ej. Suscripción mensual" : "e.g. Monthly subscription"}
              />
            </div>

            <div className="space-y-1.5 rounded-lg border border-border p-3">
              <Label className="text-xs">
                {isL ? "Propiedades" : "Properties"}
              </Label>
              <p className="text-[0.6875rem] text-muted-foreground">
                {isL
                  ? "Deja todas las casas sin marcar y todos podrán ver este artículo. Marca casas solo si este artículo es específico para ellas: quedará oculto en todas las casas que no marques."
                  : "Leave all houses unticked and everyone can see this item. Only tick houses if this item is specific to them: it will then be hidden from every house you do not tick."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button
                  type="button"
                  disabled={restricted}
                  onClick={() => setPropertyIds([])}
                  className={cn(
                    "h-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    propertyIds.length === 0
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted text-muted-foreground border-border hover:bg-accent",
                  )}
                >
                  {propertyIds.length === 0 && <Check className="h-3 w-3" />}
                  {isL ? "Todas las propiedades" : "All properties"}
                </Button>
                {chipProperties.map((p) => {
                  const selected = propertyIds.includes(p.id);
                  return (
                    <Button
                      key={p.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={restricted && p.country === "United Kingdom"}
                      onClick={() =>
                        setPropertyIds((prev) =>
                          prev.includes(p.id) ? (restricted && prev.length === 1 ? prev : prev.filter((x) => x !== p.id)) : [...prev, p.id],
                        )
                      }
                      className={cn(
                        "h-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                        selected
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted text-muted-foreground border-border hover:bg-accent",
                      )}
                    >
                      {selected && <Check className="h-3 w-3" />}
                      {p.name}
                    </Button>
                  );
                })}
              </div>
              {hiddenConstructionHouses.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  aria-expanded={showConstructionHouses}
                  onClick={() => setShowConstructionHouses(value => !value)}
                  className="h-auto min-h-11 max-w-full whitespace-normal px-0 text-left text-xs text-muted-foreground"
                >
                  {showConstructionHouses
                    ? isL ? "Ocultar casas en construcción" : "Hide houses under construction"
                    : `${isL ? "Mostrar casas en construcción" : "Show houses under construction"} (${hiddenConstructionHouses.length})`}
                </Button>
              )}
            </div>

            {usInScope && <>
            <div>
              <Label className="text-xs">{isL ? "Enlace EE. UU." : "US link"}</Label>
              <Input
                type="url"
                value={websiteUrl}
                onChange={(e) => {
                  setWebsiteUrl(e.target.value);
                  const parsed = parseAmazonUrl(e.target.value);
                  if (parsed) setAsin(parsed.asin);
                }}
                placeholder="https://…"
              />
            </div>

            <div>
              <Label className="text-xs" htmlFor="library-asin">{isL ? "Código de Amazon EE. UU. (ASIN)" : "US Amazon code (ASIN)"}</Label>
              <Input
                id="library-asin"
                value={asin}
                onChange={(e) => setAsin(e.target.value.toUpperCase().replace(/\s/g, ""))}
                placeholder={isL ? "Opcional, p. ej. B07XJ8C8F5" : "Optional, e.g. B07XJ8C8F5"}
                maxLength={10}
                aria-invalid={!!asin && !isValidAsin(asin)}
              />
              {!!asin && !isValidAsin(asin) && (
                <p className="text-xs text-destructive mt-1">{isL ? "Debe tener 10 letras o números." : "Must be 10 letters or digits."}</p>
              )}
              {isValidAsin(asin.trim()) && !websiteUrl.trim() && (
                <div className="mt-2 space-y-1" role="radiogroup" aria-label={isL ? "¿Qué Amazon? Reino Unido o EE. UU." : "Which Amazon? UK or US"}>
                  <p className="text-sm font-medium">{isL ? "¿Qué Amazon? Reino Unido o EE. UU." : "Which Amazon? UK or US"}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["uk", "us"] as const).map((k) => (
                      <Button key={k} type="button" role="radio" aria-checked={site === k} variant="outline" className={`min-h-11 h-auto whitespace-normal ${site === k ? "border-gold bg-gold/10" : ""}`} onClick={() => setSite(k)}>
                        {k === "uk" ? (isL ? "Reino Unido (amazon.co.uk)" : "UK (amazon.co.uk)") : (isL ? "EE. UU. (amazon.com)" : "US (amazon.com)")}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            </>}
            {showUkSection && <div className="space-y-3">
            {!notAvailableInUk && <>
            <div>
              <Label className="text-xs" htmlFor="library-uk-link">{isL ? "Enlace Reino Unido" : "UK link"}</Label>
              <Input
                id="library-uk-link"
                type="url"
                value={ukWebsiteUrl}
                onChange={(e) => {
                  setUkWebsiteUrl(e.target.value);
                  const parsed = parseAmazonUrl(e.target.value);
                  if (parsed) setUkAsin(parsed.asin);
                }}
                placeholder={isL ? "Opcional, https://…" : "Optional, https://…"}
              />
            </div>

            <div>
              <Label className="text-xs" htmlFor="library-uk-asin">{isL ? "Código de Amazon Reino Unido (ASIN)" : "UK Amazon code (ASIN)"}</Label>
              <Input
                id="library-uk-asin"
                value={ukAsin}
                onChange={(e) => setUkAsin(e.target.value.toUpperCase().replace(/\s/g, ""))}
                placeholder={isL ? "Opcional, p. ej. B07XJ8C8F5" : "Optional, e.g. B07XJ8C8F5"}
                maxLength={10}
                aria-invalid={!!ukAsin && !isValidAsin(ukAsin)}
              />
              {!!ukAsin && !isValidAsin(ukAsin) && (
                <p className="text-xs text-destructive mt-1">{isL ? "Debe tener 10 letras o números." : "Must be 10 letters or digits."}</p>
              )}
            </div>

            </>}
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="library-unavailable" className="text-sm">{isL ? "No disponible en Reino Unido" : "Not available in UK"}</Label>
              <Switch id="library-unavailable" checked={notAvailableInUk} onCheckedChange={changeAvailability} />
            </div>
            {notAvailableInUk && <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="library-plane" className="text-sm">{isL ? "Enviar en el avión de la familia" : "Send on family plane"}</Label>
                <Switch id="library-plane" checked={sendOnPlane} onCheckedChange={changePlane} />
              </div>
              <p className="text-xs text-muted-foreground">{isL ? "Solo para preferencias importantes por las que hacemos el esfuerzo de enviar internacionalmente." : "Only for important preferences we go to the effort of sending internationally."}</p>
              {restricted && <p className="text-xs text-muted-foreground">{isL ? "Oculto en las casas de Londres" : "Hidden from London houses"}</p>}
            </div>}
            {!notAvailableInUk && !ukWebsiteUrl.trim() && <p className="text-xs text-muted-foreground">{isL ? "Aún no hay enlace del Reino Unido" : "No UK link yet"}</p>}
            </div>}

            <div>
              <Label className="text-xs">{isL ? "Notas" : "Notes"}</Label>
              <Textarea className="desktop-entry-textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
              />
            </div>

            <div>
              <Label className="text-xs">
                {isL ? "Alias (separados por coma)" : "Aliases (comma separated)"}
              </Label>
              <Input
                value={aliases}
                onChange={(e) => setAliases(e.target.value)}
                placeholder={isL ? "p. ej. TP, papel higiénico" : "e.g. TP, toilet paper"}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">
                  {isL ? "Permitir sustituciones" : "Allow substitutions"}
                </p>
                <p className="text-[0.6875rem] text-muted-foreground">
                  {isL
                    ? "Si una marca no está disponible, se puede sustituir."
                    : "If brand is unavailable, a substitute may be used."}
                </p>
              </div>
              <Switch checked={subAllowed} onCheckedChange={setSubAllowed} />
            </div>


          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between sm:gap-2 pt-3 border-t shrink-0">
            {item && !duplicating ? (
              <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 size={14} className="mr-1.5" />
                {isL ? "Eliminar" : "Delete"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saving || uploading}
                onClick={() => {
                  setDuplicating(true);
                  setConfirmDelete(false);
                  setName((current) => `${current} (${isL ? "copia" : "copy"})`);
                }}
              >
                <Copy className="mr-1.5 h-4 w-4" />
                {isL ? "Duplicar" : "Duplicate"}
              </Button>
              </div>
            ) : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
                {isL ? "Cancelar" : "Cancel"}
              </Button>
              <Button onClick={handleSave} disabled={saving || uploading || !name.trim() || (usInScope && !!asin.trim() && !isValidAsin(asin.trim())) || (ukInScope && !notAvailableInUk && !!ukAsin.trim() && !isValidAsin(ukAsin.trim())) || (restricted && propertyIds.length === 0) || needSite}>
                {saving && <Loader2 size={14} className="mr-1.5 animate-spin" />}
                {isL ? "Guardar" : "Save"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isL ? "¿Eliminar artículo?" : "Delete this item?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isL
                ? "Esta acción no se puede deshacer."
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{isL ? "Cancelar" : "Cancel"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isL ? "Eliminar" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
