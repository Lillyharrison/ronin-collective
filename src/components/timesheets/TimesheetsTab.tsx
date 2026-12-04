import "./timesheets.css";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Settings, ArrowLeft, ChevronDown, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription } from "@/components/ui/alert-dialog";
import { localDateKey } from "@/lib/calendarTime";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useNavigation } from "@/contexts/NavigationContext";
import { db, result } from "./api";
import { previousPeriod, monthShift, monthName, type Overview } from "./logic";
import { TimesheetDetail } from "./TimesheetDetail";
import { TimesheetSettings } from "./Settings";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatusChip } from "./StatusChip";
import { orderOverview, overviewStatus } from "./presentation";
export function TimesheetsTab() {
  const { language } = useLanguage();
  const es = language === "es";
  const { userId, isAdmin, isMasterAdmin } = usePermissions();
  const {
    pendingTimesheetStaffId,
    setPendingTimesheetStaffId,
    registerBackHandler,
  } = useNavigation();
  const [period, setPeriod] = useState(previousPeriod);
  const [staff, setStaff] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const qc = useQueryClient();
  const [payRow, setPayRow] = useState<Overview | null>(null);
  const [paidDate, setPaidDate] = useState(() => localDateKey(new Date()));
  const [payBusy, setPayBusy] = useState(false);
  const t = (a: string, b: string) => (es ? b : a);
  const allowed = isAdmin || isMasterAdmin;
  const target = useQuery({
    queryKey: ["timesheet-target", userId, pendingTimesheetStaffId],
    enabled: allowed && !!pendingTimesheetStaffId,
    queryFn: async () => {
      const id = pendingTimesheetStaffId;
      const entries = await result<{ visit_date: string }[]>(
        db
          .from("time_entries")
          .select("visit_date")
          .eq("staff_id", id)
          .is("timesheet_id", null)
          .order("visit_date", { ascending: false })
          .limit(1),
      );
      const adjustments = await result<{ period_start: string }[]>(
        db
          .from("timesheet_adjustments")
          .select("period_start")
          .eq("staff_id", id)
          .is("timesheet_id", null)
          .order("period_start", { ascending: false })
          .limit(1),
      );
      return (
        [
          entries[0]?.visit_date?.slice(0, 7) + "-01",
          adjustments[0]?.period_start,
        ]
          .filter((x) => x && !x.startsWith("undefined"))
          .sort()
          .reverse()[0] || previousPeriod()
      );
    },
  });
  useEffect(() => {
    if (pendingTimesheetStaffId && target.data) {
      setStaff(pendingTimesheetStaffId);
      setPeriod(target.data);
      setSettings(false);
      setPendingTimesheetStaffId(null);
    }
  }, [pendingTimesheetStaffId, target.data, setPendingTimesheetStaffId]);
  useEffect(() => {
    registerBackHandler(() => {
      if (payRow) {
        if (!payBusy) setPayRow(null);
        return true;
      }
      if (staff) {
        setStaff(null);
        return true;
      }
      if (settings) {
        setSettings(false);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [staff, settings, payRow, payBusy, registerBackHandler]);
  const overview = useQuery({
    queryKey: ["timesheet-overview", userId, period],
    enabled: allowed,
    queryFn: () =>
      result<Overview[]>(
        db.rpc("timesheet_overview", { _period_start: period }),
      ),
  });
  const ids = (overview.data || []).map(r => r.staff_id);
  const bases = useQuery({
    queryKey: ["timesheet-pay-basis", userId, ids],
    enabled: allowed && ids.length > 0,
    queryFn: async () => Object.fromEntries((await result<{ staff_id: string; pay_basis: string }[]>(db.from("staff_time_settings").select("staff_id,pay_basis").in("staff_id", ids).limit(ids.length))).map(r => [r.staff_id, r.pay_basis])) as Record<string, string>,
  });
  if (!allowed) return null;
  return (
    <div className="timesheets-surface space-y-5 min-w-0 mx-auto w-full max-w-2xl">
      <div className="flex items-center justify-between gap-2">
        {(staff || settings) ? (
          <Button variant="ghost" className="min-h-11 px-0 gap-1 font-medium" onClick={() => { setStaff(null); setSettings(false); }}>
            <ArrowLeft size={16} />{t("Timesheets", "Hojas de horas")}
          </Button>
        ) : <h2 className="text-2xl font-medium">{t("Timesheets", "Hojas de horas")}</h2>}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="timesheet-month gap-2 font-medium">{monthName(period, es)}<ChevronDown size={16} /></Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72">
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={t("Previous month", "Mes anterior")} onClick={() => setPeriod(monthShift(period, -1))}><ChevronLeft /></Button>
              <Input aria-label={t("Month", "Mes")} className="min-w-0" type="month" value={period.slice(0, 7)} onChange={e => e.target.value && setPeriod(e.target.value + "-01")} />
              <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={t("Next month", "Mes siguiente")} onClick={() => setPeriod(monthShift(period, 1))}><ChevronRight /></Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {target.isError && <p role="alert">{target.error.message}</p>}
      {settings ? (
        <TimesheetSettings es={es} userId={userId} />
      ) : staff ? (
        <TimesheetDetail
          key={staff + period}
          staff={staff}
          period={period}
          es={es}
          userId={userId}
          onPeriodChange={setPeriod}
        />
      ) : (
        <>
          {overview.isPending && <p>{t("Loading…", "Cargando…")}</p>}
          {overview.isError && (
            <p role="alert">
              {overview.error.message}
              <Button onClick={() => overview.refetch()}>
                {t("Retry", "Reintentar")}
              </Button>
            </p>
          )}
          <div className="space-y-2">
            {(ids.length === 0 || bases.isSuccess ? orderOverview(overview.data || [], bases.data) : []).map(row => (
              <div key={row.staff_id} className="timesheet-person-container">
              <Button variant="ghost" className="timesheet-person timesheet-person-link" onClick={() => setStaff(row.staff_id)}>
                <span className="min-w-0 flex-1 text-left break-words font-medium">{row.full_name}</span>
                <span className="tabular-nums text-muted-foreground shrink-0">{Number(row.total_hours).toFixed(2)} h</span>
                <StatusChip status={overviewStatus(row, bases.data?.[row.staff_id])} count={Math.max(row.attention_count, row.pending_count)} es={es} />
              </Button>
              {row.timesheet_status === "issued" && row.timesheet_id && <Button variant="outline" className="min-h-11 gap-2 mx-3 mb-3 sm:my-0 sm:ml-0" onClick={() => { setPaidDate(localDateKey(new Date())); setPayRow(row); }}>
                <Check size={16} className="shrink-0" />{t("Mark as paid", "Marcar pagado")}
              </Button>}
              </div>
            ))}
          </div>
          <Button variant="ghost" className="min-h-11 text-muted-foreground gap-2" onClick={() => { setSettings(true); setStaff(null); }}><Settings size={18} />{t("Settings", "Ajustes")}</Button>
          {overview.data?.length === 0 && (
            <p>
              {t("No timesheets for this month", "Sin hojas de horas este mes")}
            </p>
          )}
        </>
      )}
      <AlertDialog open={!!payRow} onOpenChange={open => !open && !payBusy && setPayRow(null)}>
        <AlertDialogContent className="desktop-entry-dialog h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col">
          <AlertDialogTitle>{t("Mark as paid", "Marcar pagado")}</AlertDialogTitle>
          <AlertDialogDescription className="break-words">{payRow?.full_name} · {t("Choose the payment date.", "Elige la fecha de pago.")}</AlertDialogDescription>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            <Input type="date" aria-label={t("Paid date", "Fecha de pago")} value={paidDate} disabled={payBusy} onChange={e => setPaidDate(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 shrink-0">
            <Button variant="outline" disabled={payBusy} onClick={() => setPayRow(null)}>{t("Cancel", "Cancelar")}</Button>
            <Button disabled={payBusy || !paidDate} onClick={async () => {
              const id = payRow?.timesheet_id;
              if (!id || payBusy || !paidDate) return;
              setPayBusy(true);
              try {
                await result(db.rpc("mark_timesheet_paid", { _timesheet_id: id, _paid_on: paidDate }));
                await Promise.all(["timesheet-overview", "timesheet-detail", "timesheet-history", "timesheet-audit"].map(key => qc.invalidateQueries({ queryKey: [key] })));
                setPayRow(null);
                toast.success(t("Marked as paid", "Marcado pagado"));
              } catch (error) {
                toast.error(error instanceof Error ? error.message : t("Could not save payment", "No se pudo guardar el pago"));
              } finally { setPayBusy(false); }
            }}>{payBusy ? <Loader2 size={16} className="animate-spin" /> : t("Confirm", "Confirmar")}</Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
