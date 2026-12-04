import { useQuery } from "@tanstack/react-query";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { db, result, sheetById } from "./api";
import { paymentRequestNumber, type PaymentDetails } from "./paymentRequest";
import { buildPaymentRequestPDF, deliverPaymentRequest, paymentRequestFileName } from "./paymentRequestPDF";
import type { Timesheet } from "./logic";

export function PaymentRequestDialog({ sheet, fullName, es, userId, onClose }: { sheet: Timesheet; fullName: string; es: boolean; userId: string | null; onClose: () => void }) {
  const t = (en: string, spanish: string) => es ? spanish : en;
  const q = useQuery({
    queryKey: ["payment-request-pdf", userId, sheet.id, es],
    // The PDF contains sensitive identity. Never persist it or retain it after this dialog closes.
    gcTime: 0, staleTime: 0, retry: false,
    queryFn: async () => {
      const [snapshot, details, profile] = await Promise.all([
        Array.isArray(sheet.lines) ? Promise.resolve(sheet) : sheetById(sheet.id),
        result<PaymentDetails | null>(db.from("staff_time_settings").select("address,social_security_number").eq("staff_id", sheet.staff_id).maybeSingle()),
        result<{ full_name: string | null }>(db.from("profiles").select("full_name").eq("id", sheet.staff_id).single()),
      ]);
      const name = profile.full_name || fullName;
      const blob = await buildPaymentRequestPDF(snapshot, name, details ?? { address: null, social_security_number: null }, es, true);
      return { blob, filename: paymentRequestFileName(snapshot, name), number: paymentRequestNumber(snapshot.period_start, name) };
    },
  });
  return <Dialog open onOpenChange={open => !open && onClose()}>
    <DialogContent className="desktop-entry-dialog h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col">
      <DialogHeader>
        <DialogTitle>{t("Payment request", "Solicitud de pago")}</DialogTitle>
        <DialogDescription className="break-words">{q.data?.number || paymentRequestNumber(sheet.period_start, fullName)} · {sheet.payee_name || fullName}</DialogDescription>
      </DialogHeader>
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3">
        <p className="text-sm text-muted-foreground">{t("Confidential: includes the address and full Social Security number when saved.", "Confidencial: incluye la dirección y el número completo de Seguridad Social si están guardados.")}</p>
        {q.isPending && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 size={18} className="animate-spin shrink-0" />{t("Preparing PDF…", "Preparando PDF…")}</p>}
        {q.isError && <p role="alert" className="text-sm text-destructive break-words">{q.error.message}</p>}
      </div>
      <div className="flex flex-wrap gap-2 shrink-0 pt-3 border-t">
        <Button variant="outline" className="min-h-11 flex-1" onClick={onClose}>{t("Cancel", "Cancelar")}</Button>
        {q.isError ? <Button className="min-h-11 flex-1" onClick={() => void q.refetch()}>{t("Retry", "Reintentar")}</Button> : <Button className="min-h-11 flex-1 gap-2" disabled={!q.data} onClick={() => {
          if (!q.data) return;
          void deliverPaymentRequest(q.data.blob, q.data.filename).catch(() => toast.error(t("Could not download PDF", "No se pudo descargar el PDF")));
        }}><Download size={18} className="shrink-0" />{t("Download PDF", "Descargar PDF")}</Button>}
      </div>
    </DialogContent>
  </Dialog>;
}