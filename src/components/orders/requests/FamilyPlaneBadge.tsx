import { Plane } from 'lucide-react';
import { needsFamilyPlane } from './logic';

export function FamilyPlaneBadge({ item, country, es }: {
  item?: { send_on_plane?: boolean } | null;
  country?: string | null;
  es: boolean;
}) {
  if (!needsFamilyPlane(item, country)) return null;
  return <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-sm text-gold">
    <Plane size={14} className="shrink-0" aria-hidden="true" />
    <span className="min-w-0 break-words">{es ? 'Enviar con la familia' : 'Send with family'}</span>
  </span>;
}