export interface AccessPerson { id: string; name: string; level: string | null; role: string | null; houses: string[]; }
export interface AccessOverview { person: AccessPerson; is_admin_level: boolean; }
export interface AccessFinding { id: string; person_id: string; person_name: string | null; rule: string; detail: unknown; status: string; }
export const ACCESS_COPY = {
  en: { title: "Access check", design: "Sees everything by design", attention: "Needs attention", dismiss: "Dismiss", note: "This shows what the app’s rules allow this person to see, read only. Nothing is changed and nobody is signed in.", error: "This could not be loaded. Please try again.", retry: "Retry", back: "Back", noPeople: "No people to show", none: "None" },
  es: { title: "Comprobar acceso", design: "Ve todo por diseño", attention: "Requiere atención", dismiss: "Descartar", note: "Esto muestra lo que las reglas de la aplicación permiten ver a esta persona, solo lectura. No se cambia nada ni se inicia sesión como nadie.", error: "No se pudo cargar. Inténtalo de nuevo.", retry: "Reintentar", back: "Volver", noPeople: "No hay personas que mostrar", none: "Ninguna" },
} as const;
export function accessNotificationPath(type: string | null | undefined, master: boolean): string | null { return type === "access_check" && master ? "/meet-team?view=access-check" : null; }
/** One plain sentence built only from the finding's stored detail (rule, what, count). */
export function findingSentence(f: AccessFinding, en: boolean): string {
  const d = (f.detail && typeof f.detail === "object" && !Array.isArray(f.detail) ? f.detail : {}) as { rule?: unknown; what?: unknown; count?: unknown };
  const name = f.person_name || (en ? "Someone" : "Alguien");
  const what = typeof d.what === "string" && d.what.trim() ? d.what.trim() : String(d.rule ?? f.rule).replace(/_/g, " ");
  const count = typeof d.count === "number" || typeof d.count === "string" ? ` (${d.count})` : "";
  return `${name}: ${what}${count}`;
}
export function accessTime(value: string | null | undefined, en: boolean): string { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(en ? "en-US" : "es", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(date); }
export type RowWhy = "assigned" | "sent" | "house" | "everyone" | "other";
export function reasonChip(why: string | null | undefined, house: string | null | undefined, en: boolean): { text: string; red: boolean } | null {
  const h = house || (en ? "unknown" : "desconocida");
  switch (why) {
    case "assigned": return { text: en ? "Assigned to them" : "Asignado a esta persona", red: false };
    case "sent": return { text: en ? "Sent by them" : "Enviado por esta persona", red: false };
    case "house": return { text: `${en ? "At their house" : "En su casa"}: ${h}`, red: false };
    case "everyone": return { text: en ? "For everyone" : "Para todos", red: false };
    case "other": return { text: `${en ? "Not their house" : "No es su casa"}: ${h}`, red: true };
    default: return null;
  }
}
