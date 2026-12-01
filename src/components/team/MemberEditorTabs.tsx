import { useState, type Dispatch, type SetStateAction } from "react";
import { Check, Search, ChevronDown, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { CHILD_SECTIONS } from "@/lib/accessLevels";
import { ALL_QUICK_ACTIONS, type Property, type SectionPermissions } from "./teamConstants";
import { accessGroups, groupOnCount, setGroup, sectionInfo, levelsForSection, accessLevelOf, setSectionLevel, togglePermission, allowedQuickActions, missingRate, type AccessLevel, type PermField, type PayEdit } from "./memberAccess";
const switchCls = "scale-90 data-[state=checked]:bg-gold data-[state=unchecked]:bg-charcoal-light border-cream/20";
const inputCls = "h-10 bg-charcoal-light border-charcoal-light text-cream text-base disabled:opacity-50";
/** Alerts and roster extras retain their shared column alignment. */
const ACCESS_COL = "w-[4.75rem] shrink-0";
const LEVEL_COL = "w-28 shrink-0";
const LEVEL_LABELS: Record<AccessLevel, [string, string]> = {
  off: ["Off", "Desactivado"], view: ["View", "Ver"], add: ["Add", "Añadir"], manage: ["Manage", "Gestionar"],
};
const LEVEL_DESCRIPTIONS: Record<AccessLevel, [string, string]> = {
  off: ["No access", "Sin acceso"], view: ["See entries", "Ver entradas"],
  add: ["View and report new ones", "Ver y registrar nuevas entradas"],
  manage: ["Everything, including edit, assign and schedule", "Todo, incluso editar, asignar y programar"],
};
function AccessLevelControl({ section, name, value, isEN, disabled, onChange }: {
  section: string; name: string; value: AccessLevel; isEN: boolean; disabled: boolean; onChange: (v: AccessLevel) => void;
}) {
  const options = levelsForSection(section);
  const viewOnly = options.length === 2;
  const label = (v: AccessLevel) => v === "view" && viewOnly ? (isEN ? "View only" : "Solo ver") : LEVEL_LABELS[v][isEN ? 0 : 1];
  return <DropdownMenu><DropdownMenuTrigger asChild>
    <Button variant="outline" disabled={disabled} aria-label={`${name} ${isEN ? "access level" : "nivel de acceso"}`}
      className="w-full min-h-11 h-auto px-2 py-1 gap-1 whitespace-normal text-sm bg-charcoal-light border-cream/20 text-cream">
      <span className="min-w-0 break-words">{label(value)}</span><ChevronDown size={14} className="shrink-0" />
    </Button>
  </DropdownMenuTrigger><DropdownMenuContent align="end" className="z-[90] w-80 max-w-[calc(100vw-2rem)]">
    {options.map(v => <DropdownMenuItem key={v} onSelect={() => onChange(v)} className="min-h-11 flex-col items-start whitespace-normal">
      <span className="font-semibold">{label(v)}</span><span className="text-xs text-muted-foreground break-words">{LEVEL_DESCRIPTIONS[v][isEN ? 0 : 1]}</span>
    </DropdownMenuItem>)}
  </DropdownMenuContent></DropdownMenu>;
}

export function MemberAccessTab({ isEN, canEdit, perms, setPerms, groups = accessGroups(perms), openGroup, setOpenGroup, isAdminRole = false, isSchedulable = false, setIsSchedulable, showClock = false, clockOn = false, setClockOn, pay, clockAfterAdding = false }: {
  isEN: boolean; canEdit: boolean; perms: SectionPermissions; setPerms: Dispatch<SetStateAction<SectionPermissions>>;
  openGroup: string | null; setOpenGroup: Dispatch<SetStateAction<string | null>>; groups?: ReturnType<typeof accessGroups>; isAdminRole?: boolean; isSchedulable?: boolean; setIsSchedulable?: (on: boolean) => void;
  showClock?: boolean; clockOn?: boolean; setClockOn?: (on: boolean) => void; pay?: PayEdit; clockAfterAdding?: boolean;
}) {
  const draftWeeksOn = isAdminRole || (!!perms["staff-schedule"]?.view && !!perms["staff-schedule"]?.see_drafts);
  function toggle(section: string, field: PermField, value: boolean) { setPerms(prev => ({ ...prev, [section]: togglePermission(prev[section], field, value) })); }
  function setScope(section: string, scope: "own" | "department" | "all") { setPerms(prev => ({ ...prev, [section]: { ...prev[section], scope } })); }
            const visible = groups.filter(g => g.sections.length > 0);
            const current = visible.find(g => g.key === openGroup) ?? null;
            return (
            <div className="px-3 sm:px-4 py-2 space-y-2">
              {/* Group headers: one group open at a time */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {visible.map(g => {
                  const on = groupOnCount(perms, g.sections);
                  const total = g.sections.length;
                  const open = openGroup === g.key;
                  return (
                    <div key={g.key} className={cn("flex items-center gap-1 rounded-lg border pr-1.5 min-w-0",
                      open ? "border-gold/60 bg-gold/10" : "border-charcoal-light bg-charcoal-light/50")}>
                      <button aria-expanded={open} onClick={() => setOpenGroup(open ? null : g.key)}
                        className="flex-1 min-w-0 min-h-11 flex flex-col justify-center pl-2.5 text-left">
                        <span className={cn("text-sm font-semibold truncate", open ? "text-gold" : "text-cream")}>{isEN ? g.label : g.labelEs}</span>
                        <span className="text-[0.6875rem] text-muted-foreground truncate">{isEN ? `${on} of ${total} on` : `${on} de ${total}`}</span>
                      </button>
                      <Switch checked={on > 0} disabled={!canEdit} aria-label={isEN ? `All of ${g.label}` : `Todo ${g.labelEs}`}
                        className={switchCls} onCheckedChange={v => setPerms(prev => setGroup(prev, g.sections, v))} />
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-x-1 px-2 border-x border-transparent text-[0.8125rem] leading-tight uppercase tracking-normal text-muted-foreground">
                <span className="flex-1 min-w-0 normal-case tracking-normal text-xs">{isEN ? "Home and Profile: always on" : "Inicio y Perfil: siempre activo"}</span>
                {current && <><span className={cn(LEVEL_COL, "text-center break-words")}>{isEN ? "Level" : "Nivel"}</span><span className={cn(ACCESS_COL, "text-center break-words")}>{isEN ? "Alerts" : "Alertas"}</span></>}
              </div>
              {current ? (
                <div className="rounded-lg border border-charcoal-light px-2">
                  {current.sections.map(key => {
                    const info = sectionInfo(key);
                    const parent = CHILD_SECTIONS[key];
                    const parentOff = !!parent && !perms[parent]?.view;
                    const sp = parentOff ? undefined : perms[key];
                    const name = isEN ? info.label : info.labelEs;
                    return (
                      <div key={key}>
                        <div className="flex items-center gap-x-1 min-h-11 py-1">
                          <span className={cn("flex-1 min-w-0 break-words text-sm", parent && "pl-3", sp?.view ? "text-cream" : "text-cream/60")}>{name}</span>
                          <span className={cn(LEVEL_COL, "flex justify-center")}>
                            {parent ? <Switch checked={!!sp?.view} disabled={!canEdit || parentOff} aria-label={`${name} ${isEN ? "see" : "ver"}`} className={switchCls} onCheckedChange={v => toggle(key, "view", v)} />
                              : <AccessLevelControl section={key} name={name} value={levelsForSection(key).includes(accessLevelOf(sp)) ? accessLevelOf(sp) : sp?.view ? "view" : "off"} isEN={isEN} disabled={!canEdit} onChange={v => setPerms(prev => setSectionLevel(prev, key, v))} />}
                          </span>
                          <span className={cn(ACCESS_COL, "flex justify-center")}>
                            <Switch checked={!!sp?.notifications} disabled={!canEdit || parentOff} aria-label={`${name} ${isEN ? "alerts" : "alertas"}`} className={switchCls} onCheckedChange={v => toggle(key, "notifications", v)} />
                          </span>
                        </div>
                        {key === "staff-schedule" && (sp?.view || isAdminRole) && (
                          <div className="border-t border-charcoal-light py-1.5">
                            <div className="flex items-center gap-x-1 min-h-10 sm:min-h-8">
                              <span className="flex-1 min-w-0 text-sm text-cream">{isEN ? "Can see draft weeks" : "Puede ver semanas en borrador"}</span>
                              <span className={cn(ACCESS_COL, "flex justify-center")}>
                                <Switch checked={draftWeeksOn} disabled={!canEdit || isAdminRole} aria-label={isEN ? "Can see draft weeks" : "Puede ver semanas en borrador"} className={switchCls} onCheckedChange={v => toggle(key, "see_drafts", v)} />
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">{isEN ? "Weeks not yet published. They only see the people allowed by Shows." : "Semanas aún no publicadas. Solo ve a las personas permitidas por Muestra."}</p>
                          </div>
                        )}
                        {info.hasScope && sp?.view && (
                          <div className="flex items-center gap-2 pb-1 pl-2">
                            <span className="text-xs text-muted-foreground">{isEN ? "Shows" : "Muestra"}</span>
                            <select value={sp.scope ?? "own"} disabled={!canEdit} onChange={e => setScope(key, e.target.value as "own" | "department" | "all")}
                              className="h-8 text-sm bg-charcoal border border-charcoal-light rounded px-1.5 text-cream">
                              <option value="own">{isEN ? "Own only" : "Solo propio"}</option>
                              <option value="department">{isEN ? "Their department" : "Su departamento"}</option>
                              <option value="all">{isEN ? "All staff" : "Todo el personal"}</option>
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {current.key === "schedule" && setIsSchedulable && (
                    <div className="border-t border-charcoal-light py-1.5">
                      <div className="flex items-center gap-x-1 min-h-10 sm:min-h-8">
                        <span className="flex-1 min-w-0 text-sm text-cream">{isEN ? "Appears on the roster" : "Aparece en el horario"}</span>
                        <span className={cn(ACCESS_COL, "flex justify-center")}>
                          <Switch checked={isSchedulable} disabled={!canEdit} aria-label={isEN ? "Appears on the roster" : "Aparece en el horario"} className={switchCls} onCheckedChange={setIsSchedulable} />
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{isEN ? "They can be given shifts and show on the roster in weeks where they have one" : "Puede recibir turnos y aparecer en el horario en las semanas en que tenga uno"}</p>
                    </div>
                  )}
                  {current.key === "schedule" && clockAfterAdding && <p className="border-t border-charcoal-light py-1.5 text-xs text-muted-foreground">{isEN ? "Set pay and the clock in the Contract tab after adding them" : "Configura el pago y el fichaje en la pestaña Contrato después de añadir a la persona"}</p>}
                  {current.key === "schedule" && showClock && (
                    <div data-testid="clock-row" className="border-t border-charcoal-light py-1.5">
                      <div className="flex items-center gap-x-1 min-h-10 sm:min-h-8">
                        <span className={cn("flex-1 min-w-0 truncate text-sm", clockOn ? "text-cream" : "text-cream/60")}>{isEN ? "Clock in and out on site" : "Fichar entrada y salida en la casa"}</span>
                        <span className={cn(ACCESS_COL, "flex justify-center")}>
                          <Switch checked={clockOn} disabled={!canEdit} aria-label={isEN ? "Clock in and out on site" : "Fichar entrada y salida en la casa"}
                            className={switchCls} onCheckedChange={setClockOn} />
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground pr-14">{isEN ? "Lets them sign in and out at the house on their phone. Turn off if their hours are recorded in TriNet." : "Les permite fichar en la casa desde su teléfono. Desactívalo si sus horas se registran en TriNet."}</p>
                      {clockOn && pay && missingRate(pay) && (
                        <p data-testid="clock-no-rate" className="mt-1 text-xs text-amber-400">{isEN ? "No rate yet. Add it in the Contract tab before issuing their timesheet." : "Aún no hay tarifa. Añádela en la pestaña Contrato antes de emitir su hoja de horas."}</p>
                      )}
                    </div>
                  )}
                </div>
              ) : <p className="px-1 text-sm text-muted-foreground">{isEN ? "Choose a group to see its switches." : "Elige un grupo para ver sus opciones."}</p>}
            </div>
            );

}
export function MemberHomeTab({ isEN, canEdit, perms, isAdminRole = false, quickActions, setQuickActions, showClock = false, clockOn = false, choosingShortcut, setChoosingShortcut }: {
 choosingShortcut: boolean; setChoosingShortcut: Dispatch<SetStateAction<boolean>>; isEN: boolean; canEdit: boolean; perms: SectionPermissions; isAdminRole?: boolean; quickActions: string[]; setQuickActions: Dispatch<SetStateAction<string[]>>; showClock?: boolean; clockOn?: boolean;
}) {
 const addable = allowedQuickActions(perms, isAdminRole).filter(a => !quickActions.includes(a.key));
 return (
            <div className="px-4 py-3 space-y-3">
              {choosingShortcut ? (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-cream">{isEN ? "Add a shortcut" : "Añadir acceso directo"}</p>
                    <button className="min-h-11 px-2 text-sm text-gold" onClick={() => setChoosingShortcut(false)}>{isEN ? "Done" : "Listo"}</button>
                  </div>
                  {addable.length === 0
                    ? <p className="text-sm text-muted-foreground">{isEN ? "Nothing else their access allows. Switch on more in Access." : "No hay más opciones con su acceso actual."}</p>
                    : <div className="flex flex-wrap gap-2">
                        {addable.map(a => (
                          <button key={a.key} onClick={() => setQuickActions(q => [...q, a.key])}
                            className="min-h-10 px-3 rounded-full border border-charcoal-light bg-charcoal-light text-sm text-cream flex items-center gap-1.5 hover:border-gold/50">
                            <span aria-hidden>{a.icon}</span>{isEN ? a.label : a.labelEs}
                          </button>
                        ))}
                      </div>}
                </>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">{isEN ? "Shortcuts on their home screen." : "Accesos directos en su pantalla de inicio."}</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {showClock && clockOn && (
                      <div data-testid="locked-clock-tile" className="relative rounded-xl border border-gold/40 bg-charcoal-light px-2 py-3 flex flex-col items-center gap-1 min-h-[76px]">
                        <span className="text-xl" aria-hidden>⏱️</span>
                        <span className="text-xs text-cream text-center leading-tight">{isEN ? "Clock in/out (added by the clock switch)" : "Fichar (añadido por el interruptor de fichaje)"}</span>
                      </div>
                    )}
                    {quickActions.map(k => {
                      const a = ALL_QUICK_ACTIONS.find(x => x.key === k);
                      if (!a) return null;
                      return (
                        <div key={k} className="relative rounded-xl border border-charcoal-light bg-charcoal-light px-2 py-3 flex flex-col items-center gap-1 min-h-[76px]">
                          <span className="text-xl" aria-hidden>{a.icon}</span>
                          <span className="text-xs text-cream text-center leading-tight">{isEN ? a.label : a.labelEs}</span>
                          {canEdit && (
                            <button aria-label={isEN ? `Remove ${a.label}` : `Quitar ${a.labelEs}`} onClick={() => setQuickActions(q => q.filter(x => x !== k))}
                              className="absolute -top-1 -right-1 w-8 h-8 flex items-center justify-center text-cream/60 hover:text-cream"><X size={14} /></button>
                          )}
                        </div>
                      );
                    })}
                    {canEdit && (
                      <button onClick={() => setChoosingShortcut(true)}
                        className="rounded-xl border border-dashed border-gold/50 text-gold px-2 py-3 flex flex-col items-center justify-center gap-1 min-h-[76px] hover:bg-gold/5">
                        <Plus size={20} /><span className="text-xs">{isEN ? "Add shortcut" : "Añadir"}</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

 );
}
export function MemberHousesTab({ isEN, canEdit, properties, assignedProps, setAssignedProps, houseSearch, setHouseSearch }: {
 houseSearch: string; setHouseSearch: Dispatch<SetStateAction<string>>; isEN: boolean; canEdit: boolean; properties: Property[]; assignedProps: string[]; setAssignedProps: Dispatch<SetStateAction<string[]>>;
}) {
 const filteredHouses = properties.filter(p => !houseSearch.trim() || p.name.toLowerCase().includes(houseSearch.trim().toLowerCase()));
 return (
            <div className="px-4 py-3 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-cream">{isEN ? `${assignedProps.length} of ${properties.length} selected` : `${assignedProps.length} de ${properties.length} seleccionadas`}</p>
                {canEdit && (
                  <div className="flex items-center gap-1 text-sm">
                    <button className="min-h-11 px-2 text-gold hover:underline" onClick={() => setAssignedProps(properties.map(p => p.id))}>{isEN ? "Select all" : "Todas"}</button>
                    <button className="min-h-11 px-2 text-gold hover:underline" onClick={() => setAssignedProps([])}>{isEN ? "None" : "Ninguna"}</button>
                  </div>
                )}
              </div>
              {properties.length > 15 && (
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input value={houseSearch} onChange={e => setHouseSearch(e.target.value)} placeholder={isEN ? "Search houses" : "Buscar casas"} className={cn(inputCls, "pl-9")} />
                </div>
              )}
              {properties.length === 0 ? <p className="text-sm text-muted-foreground">{isEN ? "No houses yet" : "Aún no hay casas"}</p> : (
                <div className="flex flex-wrap gap-2">
                  {filteredHouses.map(p => {
                    const on = assignedProps.includes(p.id);
                    return (
                      <button key={p.id} disabled={!canEdit} aria-pressed={on}
                        onClick={() => setAssignedProps(on ? assignedProps.filter(id => id !== p.id) : [...assignedProps, p.id])}
                        className={cn("max-w-full min-h-10 px-3 rounded-full border text-sm font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50",
                          on ? "bg-gold/15 border-gold/60 text-gold" : "bg-charcoal-light border-charcoal-light text-cream/60 hover:text-cream")}>
                        {on && <Check size={14} className="shrink-0" />}<span className="truncate">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

 );
}
export function memberStatusText(isEN: boolean, houses: number, switches: number) {
 return switches === 0
 ? (isEN ? "Nothing switched on yet. They can sign in but will see only their home screen." : "Nada activado todavía. Pueden iniciar sesión pero solo verán su pantalla de inicio.")
 : (isEN ? `${houses} ${houses === 1 ? "house" : "houses"}, ${switches} ${switches === 1 ? "switch" : "switches"} on` : `${houses} ${houses === 1 ? "casa" : "casas"}, ${switches} ${switches === 1 ? "opción activada" : "opciones activadas"}`);
}
