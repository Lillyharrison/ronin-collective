import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { localDateKey } from "@/lib/calendarTime";
import type { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { classifyPlanned, defaultRange, defaultReportHouseIds, trimHouse, type ReportHouse, type ReportRange, type RepairVisit } from "./plannedReport";
import { exportPlannedReportPDF } from "./plannedReportPDF";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: PlannedMaintenanceEntry[];
  properties: { id: string; name: string; status?: string | null }[];
}

export function PlannedReportDialog({ open, onOpenChange, entries, properties }: Props) {
  const { language } = useLanguage();
  const isL = language === "es";
  const houses = useMemo(() => {
    const list: ReportHouse[] = properties.map(p => ({ id: p.id, name: trimHouse(p.name), status: p.status }));
    if (entries.some(e => !e.property_id)) list.push({ id: null, name: isL ? "Todas las casas" : "All houses" });
    return list;
  }, [properties, entries, isL]);
  const [range, setRange] = useState<ReportRange>(defaultRange());
  const [houseIds, setHouseIds] = useState<Set<string | null>>(new Set());
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [showRepairVisits, setShowRepairVisits] = useState(true);

  useEffect(() => {
    if (!open) return;
    setRange(defaultRange());
    setHouseIds(defaultReportHouseIds(houses));
    setShowRepairVisits(true);
    setExcluded(new Set());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const validRange = !!range.from && !!range.to && range.from <= range.to;
  const inHouses = useMemo(() => entries.filter(e => houseIds.has(e.property_id ?? null)), [entries, houseIds]);
  const candidates = useMemo(() => {
    if (!validRange) return [];
    const r = classifyPlanned(inHouses, range, localDateKey(new Date()));
    const seen = new Map<string, PlannedMaintenanceEntry>();
    [...r.rows.map(x => x.entry), ...r.regular].forEach(e => seen.set(e.id, e));
    return [...seen.values()];
  }, [inHouses, range, validRange]);
  const included = candidates.filter(e => !excluded.has(e.id));

  const ticked = houses.filter(h => houseIds.has(h.id));
  const realIds = ticked.map(h => h.id).filter((id): id is string => !!id);
  const repairs = useQuery({
    queryKey: ["planned-report-repairs", range.from, range.to, realIds.join(",")],
    enabled: open && showRepairVisits && validRange && realIds.length > 0,
    queryFn: async (): Promise<RepairVisit[]> => {
      const { data, error } = await supabase.from("maintenance_issues")
        .select("id, title, property_id, scheduled_date, status, is_archived")
        .gte("scheduled_date", range.from).lte("scheduled_date", range.to)
        .in("property_id", realIds).neq("status", "resolved").eq("is_archived", false)
        .limit(200);
      if (error) throw error;
      return (data ?? []) as RepairVisit[];
    },
  });

  const toggle = <T,>(set: Set<T>, v: T, on: boolean) => { const n = new Set(set); if (on) n.add(v); else n.delete(v); return n; };

  async function download() {
    setBusy(true);
    try {
      await exportPlannedReportPDF({ entries: included, repairs: repairs.data ?? [], range, houses: ticked, colorHouses: houses, showRepairVisits, language: isL ? "es" : "en" });
      onOpenChange(false);
    } catch { toast.error(isL ? "No se pudo descargar el informe" : "Could not download report"); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!busy) onOpenChange(v); }}>
      <DialogContent className="desktop-entry-dialog sm:max-w-md h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col min-w-0">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle>{isL ? "Descargar informe de mantenimiento planificado" : "Download planned maintenance report"}</DialogTitle>
          <DialogDescription className="break-words">{isL ? "Elige el periodo, las casas y las entradas." : "Choose the dates, houses and entries."}</DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-4">
          <div className="grid grid-cols-2 gap-2 min-w-0">
            <label className="min-w-0 text-sm font-medium space-y-1">
              <span className="block">{isL ? "Desde" : "From"}</span>
              <input type="date" value={range.from} onChange={e => setRange(r => ({ ...r, from: e.target.value }))}
                className="w-full min-w-0 min-h-11 px-2 rounded-md border border-border bg-background text-sm" />
            </label>
            <label className="min-w-0 text-sm font-medium space-y-1">
              <span className="block">{isL ? "Hasta" : "To"}</span>
              <input type="date" value={range.to} onChange={e => setRange(r => ({ ...r, to: e.target.value }))}
                className="w-full min-w-0 min-h-11 px-2 rounded-md border border-border bg-background text-sm" />
            </label>
          </div>
          {!validRange && <p className="text-sm text-destructive">{isL ? "La fecha de inicio debe ser anterior a la final." : "The start date must be before the end date."}</p>}
          <label className="flex items-center gap-3 min-h-11 min-w-0 cursor-pointer">
            <Switch checked={showRepairVisits} disabled={busy} onCheckedChange={setShowRepairVisits} />
            <span className="min-w-0 text-sm break-words">{isL ? "Mostrar visitas de reparación programadas en la portada" : "Show scheduled repair visits on the cover"}</span>
          </label>
          <section className="min-w-0 space-y-1">
            <h3 className="text-sm font-semibold">{isL ? "Casas" : "Houses"}</h3>
            <p className="text-sm text-muted-foreground">{isL ? "Las casas en construcción no se seleccionan por defecto." : "Under construction houses are off by default."}</p>
            {houses.map(h => <label key={h.id ?? "all"} className="flex items-center gap-3 min-h-11 py-2 cursor-pointer min-w-0">
              <Checkbox checked={houseIds.has(h.id)} disabled={busy} onCheckedChange={c => setHouseIds(s => toggle(s, h.id, c === true))} />
              <span className="min-w-0 text-sm break-words [overflow-wrap:anywhere]">{h.name}</span>
            </label>)}
          </section>
          <section className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold">{isL ? `Elegir entradas (${included.length} de ${candidates.length} incluidas)` : `Choose entries (${included.length} of ${candidates.length} included)`}</h3>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={() => setExcluded(new Set())}>{isL ? "Seleccionar todas" : "Select all"}</Button>
              <Button variant="outline" disabled={busy} onClick={() => setExcluded(new Set(candidates.map(e => e.id)))}>{isL ? "No seleccionar ninguna" : "Select none"}</Button>
            </div>
            {ticked.map(h => {
              const list = candidates.filter(e => (e.property_id ?? null) === h.id);
              if (!list.length) return null;
              return <div key={h.id ?? "all"} className="min-w-0">
                <h4 className="text-sm font-medium text-muted-foreground pt-2">{h.name}</h4>
                {list.map(e => <label key={e.id} className="flex items-center gap-3 min-h-11 py-2 cursor-pointer min-w-0">
                  <Checkbox checked={!excluded.has(e.id)} disabled={busy} onCheckedChange={c => setExcluded(s => toggle(s, e.id, c !== true))} />
                  <span className="min-w-0 text-sm whitespace-normal break-words [overflow-wrap:anywhere]">{e.title}</span>
                </label>)}
              </div>;
            })}
            {validRange && candidates.length === 0 && <p className="text-sm text-muted-foreground">{isL ? "No hay entradas en este periodo." : "No entries in this range."}</p>}
          </section>
        </div>
        <DialogFooter className="shrink-0 gap-2">
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{isL ? "Cancelar" : "Cancel"}</Button>
          <Button disabled={busy || !validRange || included.length === 0 || (showRepairVisits && repairs.isFetching)} onClick={download}>
            {busy ? (isL ? "Preparando PDF…" : "Preparing PDF…") : (isL ? "Descargar PDF" : "Download PDF")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
