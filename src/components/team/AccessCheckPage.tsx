import { useEffect, useState } from "react";
import { ArrowLeft, ShieldCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/usePermissions";
import { useLanguage } from "@/contexts/LanguageContext";
import { useNavigation } from "@/contexts/NavigationContext";
import { useAccessCheck } from "./useAccessCheck";
import { TheirView } from "./TheirView";
import { ACCESS_COPY, findingSentence } from "./accessCheckLogic";

export function AccessCheckPage({ onClose, suspended = false }: { onClose: () => void; suspended?: boolean }) {
  const { isMasterAdmin, userId } = usePermissions();
  const { language } = useLanguage();
  const { registerBackHandler } = useNavigation();
  const en = language === "en", c = ACCESS_COPY[en ? "en" : "es"];
  const [target, setTarget] = useState<string | null>(null);
  const { people, findings, dismiss } = useAccessCheck(userId, isMasterAdmin);
  useEffect(() => { if (suspended) return; registerBackHandler(() => { if (target) setTarget(null); else onClose(); return true; }); return () => registerBackHandler(null); }, [target, onClose, suspended, registerBackHandler]);
  if (!isMasterAdmin) return null;
  const failure = (retry: () => void) => <div role="alert" className="py-3 text-destructive"><p>{c.error}</p><Button variant="outline" onClick={retry}>{c.retry}</Button></div>;
  const open = findings.data ?? [];
  const row = people.data?.find(r => r.person.id === target);
  return <div className="min-w-0 space-y-6 px-4 py-4 pb-24 break-words">
    <div className="flex flex-wrap items-center gap-2"><Button variant="ghost" size="icon" aria-label={c.back} onClick={() => target ? setTarget(null) : onClose()}><ArrowLeft /></Button><ShieldCheck className="shrink-0 text-gold"/><h1 className="font-display text-2xl">{c.title}</h1></div>
    {!target ? <>
      {open.length > 0 && <section className="space-y-3"><h2 className="font-display text-xl">{c.attention}</h2>
        {open.map(f => <div key={f.id} className="border-b border-border py-3 space-y-2"><p>{findingSentence(f, en)}</p><Button variant="outline" disabled={dismiss.isPending} onClick={() => dismiss.mutate(f.id)}>{c.dismiss}</Button></div>)}
        {dismiss.isError && failure(() => { if (dismiss.variables) dismiss.mutate(dismiss.variables); })}
      </section>}
      <section className="divide-y divide-border">
        {people.isPending ? <p role="status">{en ? "Loading…" : "Cargando…"}</p> : people.isError ? failure(() => { void people.refetch(); }) : !people.data?.length ? <p className="text-muted-foreground">{c.noPeople}</p> : people.data.map(r => <Button key={r.person.id} variant="ghost" className="w-full h-auto min-h-16 justify-start whitespace-normal py-3 px-0 text-left" onClick={() => setTarget(r.person.id)}>
          <span className="size-11 shrink-0 rounded-full bg-muted flex items-center justify-center font-display">{(r.person.name || "?").slice(0, 1)}</span>
          <span className="flex-1 min-w-0"><span className="block font-semibold">{r.person.name}</span><span className="block text-sm text-muted-foreground">{levelLabel(r.person.role === "master_admin" || r.person.role === "admin" ? r.person.role : r.person.level, en)}</span></span><ChevronRight className="shrink-0"/>
        </Button>)}
      </section>
    </> : <>
      <h2 className="font-display text-2xl">{row?.person.name}</h2>
      <p className="text-sm text-muted-foreground">{c.note}</p>
      {row?.is_admin_level && <p className="text-muted-foreground">{c.design}</p>}
      <div className="flex flex-wrap gap-2">{row?.person.houses?.length ? row.person.houses.map(h => <span key={h} className="border border-border rounded px-2 py-1 text-sm">{h}</span>) : <span className="text-sm text-muted-foreground">{c.none}</span>}</div>
      <TheirView key={target} target={target} name={row?.person.name ?? ""} en={en}/>
    </>}
  </div>;
}
function levelLabel(level: string | null, en: boolean) { const labels: Record<string, [string, string]> = { master_admin: ["Master admin", "Administradora principal"], admin: ["Admin", "Administrador"], manager: ["Manager", "Gerente"], staff: ["Staff", "Personal"], principal: ["Family", "Familia"], extended_family: ["Extended family", "Familia extendida"] }; return labels[level ?? ""]?.[en ? 0 : 1] ?? level ?? "—"; }
