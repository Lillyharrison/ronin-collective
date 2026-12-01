// Contact shortcuts in a team member's profile: email, call and WhatsApp open the device's own apps.
import { useEffect, useState } from "react";
import { Mail, Phone, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export function telHref(phone: string | null | undefined): string | null {
  const p = (phone || "").replace(/[^\d+]/g, "");
  return p.replace(/\+/g, "").length >= 5 ? `tel:${p}` : null;
}
export function whatsappHref(phone: string | null | undefined): string | null {
  const d = (phone || "").replace(/\D/g, "");
  return d.length >= 7 ? `https://wa.me/${d}` : null;
}

export function MemberContactBar({ memberId, phone, isEN }: { memberId: string; phone: string | null; isEN: boolean }) {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setEmail(null);
    supabase.rpc("team_contact_emails", { _ids: [memberId] }).then(({ data }) => {
      if (live) setEmail((data as Array<{ email: string | null }> | null)?.[0]?.email ?? null);
    });
    return () => { live = false; };
  }, [memberId]);
  const tel = telHref(phone);
  const wa = whatsappHref(phone);
  if (!email && !tel) return null;
  const cls = "flex-1 min-w-0 min-h-11 flex items-center justify-center gap-1.5 rounded-lg border border-gold/30 text-gold text-sm hover:bg-gold/10";
  return (
    <div className="flex gap-2 px-4 py-2 border-b border-charcoal-light shrink-0">
      {email && <a href={`mailto:${email}`} className={cls} aria-label={`${isEN ? "Email" : "Correo"} ${email}`}><Mail size={16} className="shrink-0" /><span className="truncate">{isEN ? "Email" : "Correo"}</span></a>}
      {tel && <a href={tel} className={cls}><Phone size={16} className="shrink-0" /><span className="truncate">{isEN ? "Call" : "Llamar"}</span></a>}
      {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={cls}><MessageCircle size={16} className="shrink-0" /><span className="truncate">WhatsApp</span></a>}
    </div>
  );
}
