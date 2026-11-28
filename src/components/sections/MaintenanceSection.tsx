import { Button } from "@/components/ui/button";
import { useRepairsReportBaseline } from "@/hooks/useRepairsReportBaseline";
import { includedRepairs } from "@/components/maintenance/repairsReport";
import { es } from "date-fns/locale";
import { EntryAcknowledgement } from "@/components/EntryAcknowledgement";
import { dateInputToPlainDate, localDateKey } from "@/lib/calendarTime";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import {
  Plus, Search, Filter, SortAsc, Wrench, ChevronDown, ChevronUp,
  LayoutGrid, Table2, RefreshCw, MapPin, User, Calendar,
  Flag, Tag, Clock, CheckCircle2, CalendarClock, Download,
} from "lucide-react";
import { exportRepairsPDF } from "@/components/maintenance/repairsExportPDF";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { usePermissions } from "@/hooks/usePermissions";
import { useMaintenanceIssues, MaintenanceIssue, IssueStatus, MaintenanceFilters } from "@/hooks/useMaintenanceIssues";
import { usePlannedMaintenance, PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { PlannedMaintenanceModal } from "@/components/maintenance/PlannedMaintenanceModal";
import { PlannedMaintenanceList } from "@/components/maintenance/PlannedMaintenanceList";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { IssueCard } from "@/components/maintenance/IssueCard";
import { IssueModal } from "@/components/maintenance/IssueModal";
import { IssueStatusBadge, IssuePriorityBadge } from "@/components/maintenance/IssueStatusBadge";
import { IssueDetailDrawer } from "@/components/maintenance/IssueDetailDrawer";
import { fetchIssueForDetail } from "@/lib/fetchIssueForDetail";
import { cn } from "@/lib/utils";
import { notifySection, notifyUsers } from "@/lib/notifySection";
import { notifyRepairCreated, repairNoticeBody } from "@/lib/maintenanceNotifications";
import { useNavigation } from "@/contexts/NavigationContext";
import { format, parseISO } from "date-fns";
import { useBatchTranslation } from "@/hooks/useEntryTranslation";
import { sortProperties } from "@/hooks/useScopedProperties";
import { filterAssignableStaff } from "@/lib/assignableStaff";
import { toast } from "sonner";

const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
type ViewMode = "board" | "list" | "table";
type MaintenanceTab = "repairs" | "planned";
type StaffProfileRow = { id: string; full_name: string | null; avatar_url: string | null; level?: string | null };
const PLANNED_FULL_COLS = "id, title, description, vendor_id, property_id, assigned_to, date_type, scheduled_date, scheduled_time, scheduled_month, scheduled_year, reminder_days, recurrence_months, status, last_service_date, calendar_event_id, created_by, created_at, updated_at";

export function MaintenanceSection() {
  const { isAdmin, isManager, isMasterAdmin, isFamily, userId, assignedPropertyIds, canEdit, canAdd } = usePermissions();
  const { t, language } = useLanguage();
  const canManage = canEdit("maintenance");
  const canReport = canAdd("maintenance");
  const [activeTab, setActiveTab] = useLocalStorage<MaintenanceTab>("maintenance_tab", "repairs");
  // Pass scoped property IDs to the hook so non-admins only fetch their properties server-side
  const scopedPropertyIds = isMasterAdmin ? undefined : assignedPropertyIds;

  // Debounce search to avoid a DB query on every keystroke
  const [search,      setSearch]      = useState("");
  const [filterProp,  setFilterProp]  = useState("");
  const [filterCat,   setFilterCat]   = useState("");
  const [filterPri,   setFilterPri]   = useState("");
  const [sortBy,      setSortBy]      = useState<"newest"|"oldest"|"priority"|"status">("newest");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const dbFilters = useMemo<MaintenanceFilters>(() => ({
    search: debouncedSearch || undefined,
    category: filterCat || undefined,
    priority: filterPri || undefined,
    property: filterProp || undefined,
  }), [debouncedSearch, filterCat, filterPri, filterProp]);

  const { issues, categories, loading, hasMore, loadMore, fetchIssues, createIssue, updateIssue, deleteIssue, addCategory } = useMaintenanceIssues(scopedPropertyIds, dbFilters);
  const {
    pendingMaintenanceIssueId,
    setPendingMaintenanceIssueId,
    pendingMaintenanceIssueIdRef,
    pendingPlannedMaintenanceEntryId,
    setPendingPlannedMaintenanceEntryId,
    pendingPlannedMaintenanceEntryIdRef,
    activePropertyId,
    setActivePropertyId,
    maintenanceReturnSection,
    setMaintenanceReturnSection,
    setActiveSection,
  } = useNavigation();

  // Planned maintenance
  const { entries: plannedEntries, loading: plannedLoading, refetch: refetchPlanned, createEntry, updateEntry, deleteEntry } = usePlannedMaintenance(scopedPropertyIds);
  const [plannedModalOpen, setPlannedModalOpen] = useState(false);
  const [editPlanned, setEditPlanned] = useState<PlannedMaintenanceEntry | null>(null);
  const [vendors, setVendors] = useState<{ id: string; name: string; company: string | null; property_ids: string[] }[]>([]);

  // Guard against double-firing notifications on rapid re-renders / StrictMode
  const notifyingRef = useRef<Set<string>>(new Set());

  // filterProp stays client-side (property picker in the UI — no DB round-trip needed)
  const [viewMode,    setViewMode]    = useLocalStorage<ViewMode>("maintenance_view_mode", "board");
  const [includeNotes, setIncludeNotes] = useLocalStorage<boolean>("maintenance_pdf_include_notes", false);
  const baseline = useRepairsReportBaseline(userId);
  const lastFamilyReportAt = baseline.data?.baseline_at ?? null;
  const [selectedExportIds, setSelectedExportIds] = useState<Set<string>>(new Set());
  const [exportBusy, setExportBusy] = useState(false);
  const exportLock = useRef(false);
  const [baselineBusy, setBaselineBusy] = useState(false);
  const saveReportBaseline = async (at?: string) => {
    setBaselineBusy(true);
    try { await baseline.setBaseline(at); return true; }
    catch { toast.error(language === "es" ? "No se pudo guardar la fecha del informe" : "Could not save report baseline"); return false; }
    finally { setBaselineBusy(false); }
  };
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportMarkAsFamily, setExportMarkAsFamily] = useState(true);
  const [backdateValue, setBackdateValue] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [modalOpen,   setModalOpen]   = useState(false);
  const [editIssue,   setEditIssue]   = useState<MaintenanceIssue | null>(null);
  const [detailIssue, setDetailIssue] = useState<MaintenanceIssue | null>(null);
  const [allProperties, setAllProperties] = useState<{ id: string; name: string; is_primary?: boolean; status?: string | null }[]>([]);
  const [profiles, setProfiles] = useState<{ id: string; name: string; avatar: string | null }[]>([]);
  const [defaultPropApplied, setDefaultPropApplied] = useState(false);

  const properties = isMasterAdmin
    ? allProperties
    : allProperties.filter(p => assignedPropertyIds.includes(p.id));
  const issueById = useMemo(() => new Map(issues.map(issue => [issue.id, issue])), [issues]);
  const getCanonicalIssue = useCallback((issue: MaintenanceIssue) => issueById.get(issue.id) ?? issue, [issueById]);
  const openIssueDetail = useCallback((issue: MaintenanceIssue) => {
    setDetailIssue(getCanonicalIssue(issue));
  }, [getCanonicalIssue]);
  const openIssueEditor = useCallback((issue: MaintenanceIssue) => {
    setEditIssue(getCanonicalIssue(issue));
    setModalOpen(true);
    setDetailIssue(null);
  }, [getCanonicalIssue]);

  useEffect(() => {
    // Properties + vendors are tiny lookups (≤ a few dozen rows) — no limit needed.
    // Profiles can grow; cap at 500 staff which is well above any realistic team size.
    supabase.from("properties").select("id, name, is_primary, status").limit(200)
      .then(({ data }) => setAllProperties(sortProperties((data ?? []) as { id: string; name: string; is_primary?: boolean; status?: string | null }[])));
    // Family members (principal / extended_family) are never assigned maintenance work — exclude from picker.
    supabase.from("profiles").select("id, full_name, avatar_url, level, is_archived").order("full_name").limit(500)
      .then(({ data }) => setProfiles(filterAssignableStaff((data ?? []) as StaffProfileRow[]).map((p) => ({
        id: p.id, name: p.full_name ?? "Unknown", avatar: p.avatar_url,
      }))));
    supabase.from("vendors").select("id, name, company, property_ids").eq("is_active", true).order("name").limit(200)
      .then(({ data }) => setVendors(data ?? []));
  }, []);

  // Default managers/admins to the primary property — but only on the Planned
  // tab. Repairs should default to "All properties" so nothing is hidden.
  // View-only users always start on All assigned properties.
  useEffect(() => {
    if (defaultPropApplied || properties.length === 0) return;
    if (!canManage) { setDefaultPropApplied(true); return; }
    // Don't override if a deep-link already set the filter
    if (filterProp) { setDefaultPropApplied(true); return; }
    if (activeTab === "planned") {
      const primary = properties.find(p => p.is_primary);
      if (primary) setFilterProp(primary.id);
    }
    setDefaultPropApplied(true);
  }, [properties, defaultPropApplied, filterProp, canManage, activeTab]);

  // If permissions change (including preview mode), discard any stale property
  // filter that the effective user is not allowed to see.
  useEffect(() => {
    if (!filterProp || properties.length === 0) return;
    if (!properties.some(p => p.id === filterProp)) setFilterProp("");
  }, [filterProp, properties]);

  // Pre-filter by property when arriving from Property section deep-link
  useEffect(() => {
    if (activePropertyId) {
      setFilterProp(activePropertyId);
      setActivePropertyId(null);
    }
  }, [activePropertyId]); // eslint-disable-line react-hooks/exhaustive-deps


  // Deep-link: open specific issue when arriving from a notification click.
  // Reads from the ref (always current) so we don't miss the value when
  // the section first mounts in the same render cycle as navigation.
  useEffect(() => {
    let cancelled = false;
    const pendingId = pendingMaintenanceIssueIdRef.current;
    if (!pendingId) return;
    if (loading) return;
    const issue = issues.find(i => i.id === pendingId);
    if (issue) {
      openIssueDetail(issue);
      setActiveTab("repairs");
      setPendingMaintenanceIssueId(null);
      return;
    }

    (async () => {
      const data = await fetchIssueForDetail(pendingId);
      if (cancelled) return;
      if (!data) { setPendingMaintenanceIssueId(null); return; }
      setDetailIssue(data);
      setActiveTab("repairs");
      setPendingMaintenanceIssueId(null);
    })();

    return () => { cancelled = true; };
  }, [pendingMaintenanceIssueIdRef, pendingMaintenanceIssueId, issues, loading, setPendingMaintenanceIssueId, setActiveTab, openIssueDetail]);

  // Deep-link: open a planned maintenance entry when arriving from the calendar.
  useEffect(() => {
    let cancelled = false;
    const pendingId = pendingPlannedMaintenanceEntryIdRef.current;
    if (!pendingId) return;
    if (plannedLoading) return;
    const entry = plannedEntries.find(e => e.id === pendingId);
    if (entry) {
      setActiveTab("planned");
      setEditPlanned(entry);
      setPlannedModalOpen(true);
      setPendingPlannedMaintenanceEntryId(null);
      return;
    }

    (async () => {
      const { data } = await supabase
        .from("planned_maintenance")
        .select(PLANNED_FULL_COLS)
        .eq("id", pendingId)
        .maybeSingle();
      if (cancelled) return;
      if (!data) { setPendingPlannedMaintenanceEntryId(null); setMaintenanceReturnSection(null); return; }
      setActiveTab("planned");
      setEditPlanned(data as PlannedMaintenanceEntry);
      setPlannedModalOpen(true);
      setPendingPlannedMaintenanceEntryId(null);
    })();

    return () => { cancelled = true; };
  }, [pendingPlannedMaintenanceEntryIdRef, pendingPlannedMaintenanceEntryId, plannedEntries, plannedLoading, setPendingPlannedMaintenanceEntryId, setActiveTab]);

  const STATUS_COLUMNS: { key: IssueStatus; label: string; labelEs: string }[] = [
    { key: "reported",            label: "Reported",              labelEs: "Reportado" },
    { key: "under_investigation", label: "Under Investigation",   labelEs: "En Investigación" },
    { key: "approved",            label: "On hold",               labelEs: "En espera" },
    { key: "scheduled",           label: "Scheduled/In Progress", labelEs: "Programado/En Progreso" },
  ];

  // Toggle between the active kanban and the resolved-only archive view
  const [showResolved, setShowResolved] = useState(false);
  // When in the resolved view, optionally include archived items (default: hidden, excluded from PDF)
  const [showArchived, setShowArchived] = useState(false);
  const [dragOverCol, setDragOverCol] = useState<IssueStatus | null>(null);

  // Sortable column headers in the table view
  type TableSortKey = "title" | "status" | "priority" | "category" | "property" | "assignee" | "date";
  const [tableSort, setTableSort] = useState<{ key: TableSortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const toggleTableSort = (key: TableSortKey) => {
    setTableSort(prev => prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" });
  };
  const STATUS_ORDER: Record<string, number> = { reported: 0, under_investigation: 1, approved: 2, scheduled: 3, in_progress: 3, resolved: 4, archived: 5 };
  const sortForTable = (list: MaintenanceIssue[]): MaintenanceIssue[] => {
    const { key, dir } = tableSort;
    const mul = dir === "asc" ? 1 : -1;
    const cmp = (a: MaintenanceIssue, b: MaintenanceIssue): number => {
      switch (key) {
        case "title":    return (a.title ?? "").localeCompare(b.title ?? "") * mul;
        case "status":   return ((STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)) * mul;
        case "priority": return ((PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9)) * mul;
        case "category": return (a.category ?? "").localeCompare(b.category ?? "") * mul;
        case "property": return (a.property_name ?? "").localeCompare(b.property_name ?? "") * mul;
        case "assignee": return (a.assignee_name ?? "").localeCompare(b.assignee_name ?? "") * mul;
        case "date":     return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * mul;
      }
    };
    return [...list].sort(cmp);
  };

  // Only sort remains client-side; search/cat/priority/property all go to DB
  const filtered = useCallback(() => {
    let list = [...issues];
    // Archived items are hidden by default. Only surface them when the user
    // is in the resolved-only view AND has explicitly opted in.
    if (!(showResolved && showArchived)) {
      list = list.filter(i => !i.is_archived);
    }
    list.sort((a, b) => {
      if (sortBy === "newest")   return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortBy === "oldest")   return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sortBy === "priority") return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
      if (sortBy === "status")   return (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      return 0;
    });
    return list;
  }, [issues, sortBy, showResolved, showArchived]);

  const rawIssues = filtered();

  // Translate issue titles + descriptions when language is Spanish
  const { items: displayIssues } = useBatchTranslation(
    language,
    rawIssues,
    ["title", "description"],
  );

  const openCount = displayIssues.filter(i => i.status !== "resolved" && i.status !== "archived").length;
  const reportedCount = displayIssues.filter(i => i.status === "reported").length;

  const handleCreate = async (payload: Partial<MaintenanceIssue>) => {
    if (!userId) return false;
    const { data: newIssue, error: createError } = await createIssue({ ...payload, reported_by: userId } as Parameters<typeof createIssue>[0]);
    if (createError) toast.error(createError.message);
    if (newIssue) {
      const key = `create-${newIssue.id}`;
      if (notifyingRef.current.has(key)) return;
      notifyingRef.current.add(key);
      await notifyRepairCreated({ ...newIssue, title: newIssue.title ?? "Maintenance issue" }, userId, language);
      setTimeout(() => notifyingRef.current.delete(key), 5000);
    }
    return Boolean(newIssue);
  };

  const viewSimilarIssue = async (id: string) => {
    const found = issues.find(i => i.id === id) ?? await fetchIssueForDetail(id);
    if (!found) { toast.error(language === "es" ? "No tienes acceso a esa reparación" : "You can't open that repair"); return; }
    setModalOpen(false); setEditIssue(null);
    setActiveTab("repairs");
    setDetailIssue(found);
  };

  const handleEdit = async (patch: Partial<MaintenanceIssue>) => {
    if (!editIssue) return false;
    // Keep the archived flag in step when the status is changed from the edit form
    if (patch.status === "archived") patch.is_archived = true;
    else if (editIssue.status === "archived" && patch.status) patch.is_archived = false;
    const { error } = await updateIssue(editIssue.id, patch);
    if (!error) {
      setEditIssue(null);
      // Direct assignment notification when the assignee changed.
      if (
        userId &&
        patch.assigned_to &&
        patch.assigned_to !== editIssue.assigned_to &&
        patch.assigned_to !== userId
      ) {
        const assignKey = `assign-edit-${editIssue.id}`;
        if (!notifyingRef.current.has(assignKey)) {
          notifyingRef.current.add(assignKey);
          await notifyUsers([patch.assigned_to], {
            title: `🔧 You've been assigned a repair: ${editIssue.title}`,
            body: await repairNoticeBody(editIssue, language),
            type: "info",
            action_url: "maintenance",
            entity_id: editIssue.id,
            entity_type: "maintenance_issue",
            property_id: editIssue.property_id ?? undefined,
          }, userId);
          setTimeout(() => notifyingRef.current.delete(assignKey), 5000);
        }
      }
    }
    return !error;
  };

  const handleStatusChange = async (issue: MaintenanceIssue, newStatus: IssueStatus, scheduledDate?: string) => {
    if (!canManage) return;
    if (issue.status === "reported" && newStatus === "approved" && !isAdmin && !isMasterAdmin) return;
    const patch: Partial<MaintenanceIssue> = { status: newStatus };
    if (newStatus === "resolved") patch.resolved_at = new Date().toISOString();
    // Archiving (e.g. a cancelled repair) hides it from the active board and the
    // PDF without marking it resolved; moving it back to any other status restores it.
    if (newStatus === "archived") patch.is_archived = true;
    else if (issue.status === "archived") patch.is_archived = false;
    if (newStatus === "scheduled" && scheduledDate) {
      patch.scheduled_date = dateInputToPlainDate(scheduledDate);
    } else if (newStatus !== "scheduled") {
      patch.scheduled_date = null;
    }
    await updateIssue(issue.id, patch);
    // Sync the detail drawer so the dropdown doesn't revert to the old status
    setDetailIssue(prev => prev?.id === issue.id ? { ...prev, ...patch } : prev);
    if (newStatus === "approved" && userId) {
      const key = `approve-${issue.id}`;
      if (notifyingRef.current.has(key)) return;
      notifyingRef.current.add(key);
      const approverProfile = profiles.find(p => p.id === userId);
      const approverName = approverProfile?.name ?? "Admin";
      await notifySection("maintenance-repairs", {
        title: `Issue marked for On hold: ${issue.title}`,
        body: `${approverName} marked a maintenance issue for On hold on ${issue.property_name ?? "a property"}.`,
        type: "success",
        action_url: "maintenance",
        entity_id: issue.id,
        entity_type: "maintenance_issue",
        property_id: issue.property_id ?? undefined,
      }, userId);
      setTimeout(() => notifyingRef.current.delete(key), 5000);
    }
  };

  const handleApprove = (issue: MaintenanceIssue) => handleStatusChange(issue, "approved");

  // Archive / unarchive a resolved issue. Archived items are hidden from the
  // default views and excluded from PDF downloads so the resolved list does
  // not grow unbounded over time.
  const handleArchiveToggle = async (issue: MaintenanceIssue, archived: boolean) => {
    await updateIssue(issue.id, { is_archived: archived });
    setDetailIssue(prev => prev?.id === issue.id ? { ...prev, is_archived: archived } : prev);
  };

  // Planned-maintenance calendar entries are written only by the database trigger
  // (sync_planned_maintenance_booking): house-local time, all-day when no time.
  // The calendar hides linked entries that are not booked, so the app never
  // writes, moves or deletes those calendar rows itself.


  // ─── Planned maintenance ──────────────────────────────────────────────────────
  const handleCreatePlanned = async (payload: Parameters<typeof createEntry>[0]) => {
    const entry = await createEntry(payload);
    if (!entry) return;



    refetchPlanned();
  };

  const handleCopyPlanned = async (entry: PlannedMaintenanceEntry, targetPropertyId: string) => {
    const targetName = properties.find(p => p.id === targetPropertyId)?.name;
    await handleCreatePlanned({
      title: entry.title,
      description: entry.description,
      vendor_id: entry.vendor_id,
      property_id: targetPropertyId,
      assigned_to: entry.assigned_to,
      date_type: entry.date_type,
      scheduled_date: entry.scheduled_date,
      scheduled_end_date: entry.scheduled_end_date,
      scheduled_time: entry.scheduled_time,
      scheduled_month: entry.scheduled_month,
      scheduled_year: entry.scheduled_year,
      reminder_days: entry.reminder_days,
      recurrence_months: entry.recurrence_months,
      status: entry.status,
      last_service_date: entry.last_service_date,
      calendar_event_id: null,
      created_by: userId ?? null,
    });
    if (targetName) toast.success(`Copied "${entry.title}" to ${targetName}`);
  };


  const handleUpdatePlanned = async (payload: Parameters<typeof updateEntry>[1]) => {
    if (!editPlanned) return;
    const saved = await updateEntry(editPlanned.id, payload);
    if (!saved) return;


    refetchPlanned();
    setEditPlanned(null);
  };

  const isL = language === "es";

  const openReport = () => {
    setSelectedExportIds(new Set(displayIssues.map(issue => issue.id)));
    setBackdateValue("");
    void baseline.refetch();
    setExportMarkAsFamily(!lastFamilyReportAt || (Date.now() - new Date(lastFamilyReportAt).getTime()) / 86400000 >= 5);
    setExportDialogOpen(true);
  };
  const reportDialog = (
      <Dialog open={exportDialogOpen} onOpenChange={open => { if (!exportBusy && !baselineBusy) setExportDialogOpen(open); }}>
        <DialogContent className="desktop-entry-dialog sm:max-w-md h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col min-w-0">
          <DialogHeader className="shrink-0 pr-6">
            <DialogTitle>{isL ? "Descargar informe de reparaciones" : "Download repairs report"}</DialogTitle>
            <DialogDescription className="break-words">
              {baseline.isError ? (isL ? "No se pudo cargar la fecha del informe" : "Could not load report baseline") : lastFamilyReportAt ?
                `${isL ? "Último informe familiar" : "Last family report"}: ${format(parseISO(lastFamilyReportAt), "dd MMM yyyy, HH:mm", { locale: isL ? es : undefined })}, ${isL ? "establecido por" : "set by"} ${baseline.data?.set_by_name ?? (isL ? "Desconocido" : "Unknown")}` :
                (isL ? "Aún no se ha establecido una fecha para el informe familiar" : "No family report baseline set yet")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-4">
            {canManage && <>
              <label className="flex items-start gap-3 min-h-11 p-3 cursor-pointer">
                <Checkbox checked={exportMarkAsFamily} onCheckedChange={v => setExportMarkAsFamily(v === true)} disabled={exportBusy} />
                <span className="text-sm leading-snug min-w-0">{isL ? "Este es el informe familiar semanal" : "This is the weekly family report"}</span>
              </label>
              <div className="space-y-2">
                <p className="text-sm font-medium">{isL ? "Fecha de referencia anterior (opcional)" : "Backdate baseline (optional)"}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="date" value={backdateValue} max={localDateKey(new Date())} onChange={e => setBackdateValue(e.target.value)}
                    aria-label={isL ? "Fecha del informe anterior" : "Previous report date"}
                    className="flex-1 min-w-0 min-h-11 px-2 rounded-md border border-border bg-background text-sm" />
                  <Button variant="outline" disabled={!backdateValue || baselineBusy || exportBusy}
                    onClick={() => { if (backdateValue) void saveReportBaseline(new Date(`${backdateValue}T00:00:00`).toISOString()); }}>
                    {isL ? "Aplicar" : "Apply"}
                  </Button>
                </div>
              </div>
            </>}
            <section className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold">{isL ? `Elegir entradas (${includedRepairs(displayIssues, selectedExportIds).length} de ${displayIssues.length} incluidas)` : `Choose entries (${includedRepairs(displayIssues, selectedExportIds).length} of ${displayIssues.length} included)`}</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={exportBusy} onClick={() => setSelectedExportIds(new Set(displayIssues.map(issue => issue.id)))}>{isL ? "Seleccionar todas" : "Select all"}</Button>
                <Button variant="outline" disabled={exportBusy} onClick={() => setSelectedExportIds(new Set())}>{isL ? "No seleccionar ninguna" : "Select none"}</Button>
              </div>
              {[
                ["reported", "Reported", "Reportado"], ["under_investigation", "Under Investigation", "En investigación"],
                ["approved", "On hold", "En espera"], ["scheduled", "Scheduled/In Progress", "Programado/En progreso"],
                ["resolved", "Resolved", "Resuelto"], ["archived", "Archived", "Archivado"],
              ].map(([status, en, spanish]) => {
                const entries = displayIssues.filter(issue => issue.status === status || (status === "scheduled" && issue.status === "in_progress"));
                if (!entries.length) return null;
                return <div key={status} className="min-w-0">
                  <h4 className="text-sm font-medium text-muted-foreground pt-2">{isL ? spanish : en}</h4>
                  {entries.map(issue => <label key={issue.id} className="flex items-center gap-3 min-h-11 py-2 cursor-pointer min-w-0">
                    <Checkbox checked={selectedExportIds.has(issue.id)} disabled={exportBusy} onCheckedChange={checked => setSelectedExportIds(previous => {
                      const next = new Set(previous); if (checked === true) next.add(issue.id); else next.delete(issue.id); return next;
                    })} />
                    <span className="min-w-0 text-sm whitespace-normal break-words [overflow-wrap:anywhere]">
                      {issue.title}<span className="block text-xs text-muted-foreground">{issue.property_name ?? (isL ? "Casa desconocida" : "Unknown house")}</span>
                    </span>
                  </label>)}
                </div>;
              })}
            </section>
          </div>
          <DialogFooter className="shrink-0 gap-2">
            <Button variant="outline" disabled={exportBusy || baselineBusy} onClick={() => setExportDialogOpen(false)}>{isL ? "Cancelar" : "Cancel"}</Button>
            <Button disabled={includedRepairs(displayIssues, selectedExportIds).length === 0 || exportBusy || baselineBusy || baseline.isPending || baseline.isError}
              onClick={async () => {
                if (exportLock.current) return;
                exportLock.current = true; setExportBusy(true);
                try {
                const sortedForExport =
                  viewMode === "table"
                    ? sortForTable(includedRepairs(displayIssues, selectedExportIds))
                    : viewMode === "board"
                      ? includedRepairs(displayIssues, selectedExportIds).sort(
                          (a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9),
                        )
                      : includedRepairs(displayIssues, selectedExportIds);

                let issuesForExport = sortedForExport;
                if (includeNotes && sortedForExport.length > 0) {
                  const ids = sortedForExport.map(i => i.id);
                  const { data: descs } = await supabase
                    .from("maintenance_issues")
                    .select("id, description")
                    .in("id", ids).limit(ids.length);
                  const descMap = new Map((descs ?? []).map(d => [d.id, d.description]));
                  issuesForExport = sortedForExport.map(i => ({
                    ...i,
                    description: descMap.get(i.id) ?? i.description ?? null,
                  }));
                }

                const generated = await exportRepairsPDF({
                  language,
                  issues: issuesForExport,
                  viewMode: viewMode === "table" ? "list" : "tile",
                  includeNotes,
                  sinceTimestamp: lastFamilyReportAt,
                  filters: {
                    propertyName: filterProp
                      ? properties.find(p => p.id === filterProp)?.name ?? null
                      : null,
                    category: filterCat || null,
                    priority: filterPri || null,
                    search: search || null,
                  },
                });

                if (!generated) return;
                if (canManage && exportMarkAsFamily) {
                  const saved = await saveReportBaseline();
                  if (!saved) return;
                  setExportMarkAsFamily(false);
                }
                setExportDialogOpen(false);
                } catch { toast.error(isL ? "No se pudo descargar el informe" : "Could not download report"); }
                finally { exportLock.current = false; setExportBusy(false); }
              }}
              >
              {exportBusy ? (isL ? "Preparando PDF…" : "Preparing PDF…") : (isL ? "Descargar PDF" : "Download PDF")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
  );
  const readOnlyDownload = activeTab === "repairs" && <Button variant="outline" size="icon" disabled={!displayIssues.length} onClick={openReport}
    aria-label={isL ? "Descargar informe de reparaciones" : "Download repairs report"}><Download /></Button>;

  // ─── Family read-only ─────────────────────────────────────────────────────────
  if (isFamily && !canManage) {
    const openIssues = displayIssues.filter(i => i.status !== "resolved" && i.status !== "archived");
    return (
      <div className="animate-fade-in px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl text-foreground">{t("maintenance")}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {openIssues.length} {openIssues.length !== 1 ? t("openIssuesPlural") : t("openIssues")}
            </p>
          </div>
          {readOnlyDownload}
          {canReport && <button onClick={() => { setModalOpen(true); setEditIssue(null); }}
            className="flex items-center gap-2 bg-gold/90 hover:bg-gold text-charcoal text-xs font-semibold px-3 py-2 rounded-lg transition-colors">
            <Plus size={14} /> {t("reportButton")}
          </button>}
        </div>

        <div className="flex gap-2 mb-4 overflow-x-auto pb-1 scrollbar-hide">
          {properties.map(p => (
            <button key={p.id} onClick={() => setFilterProp(filterProp === p.id ? "" : p.id)}
              className={cn("flex-shrink-0 text-xs rounded-full border px-3 py-1 font-medium transition-colors",
                filterProp === p.id ? "bg-gold/10 border-gold/50 text-gold" : "border-border text-muted-foreground hover:border-gold/30"
              )}>
              {p.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 bg-muted rounded-xl animate-pulse" />)}</div>
        ) : openIssues.length === 0 ? (
          <div className="rounded-2xl bg-card border border-border p-8 text-center">
            <Wrench size={32} className="mx-auto text-muted-foreground/30 mb-3" />
            <p className="font-medium text-foreground text-sm">{t("allClear")}</p>
            <p className="text-xs text-muted-foreground mt-1">{t("noOpenIssues")}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {openIssues.map(issue => (
              <IssueCard key={issue.id} issue={issue} onClick={() => openIssueDetail(issue)} compact onArchiveToggle={canManage ? handleArchiveToggle : undefined} />
            ))}
          </div>
        )}

        {reportDialog}
        <IssueModal open={modalOpen && (editIssue ? canManage : canReport)} onClose={() => { setModalOpen(false); setEditIssue(null); }} onSave={editIssue ? handleEdit : handleCreate}
          initial={editIssue ?? undefined}
          categories={categories} onCategoryAdded={fetchIssues}
          properties={properties} profiles={profiles}
          existingIssues={issues.map(i => ({ id: i.id, title: i.title, created_at: i.created_at }))}
          mode={editIssue ? "edit" : "create"} onViewIssue={viewSimilarIssue} />
        {detailIssue && (
          <IssueDetailDrawer issue={detailIssue} onClose={() => setDetailIssue(null)}
            onEdit={canManage ? openIssueEditor : undefined}
            categories={categories} />
        )}
      </div>
    );
  }

  // ─── Staff read-only ─────────────────────────────────────────────────────────
  if (!canManage) {
    return (
      <div className="animate-fade-in px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl text-foreground">{t("maintenance")}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {openCount} {openCount !== 1 ? t("openIssuesPlural") : t("openIssues")}
            </p>
          </div>
          {readOnlyDownload}
          {canReport && <button onClick={() => { setModalOpen(true); setEditIssue(null); }}
            className="flex items-center gap-2 bg-gold/90 hover:bg-gold text-charcoal text-xs font-semibold px-3 py-2 rounded-lg transition-colors">
            <Plus size={14} /> {t("reportButton")}
          </button>}
        </div>

        {/* Repairs / Planned tabs */}
        <div className="flex gap-2 mb-4">
          <button onClick={() => setActiveTab("repairs")}
            className={cn("text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors",
              activeTab === "repairs" ? "bg-gold/10 border-gold/50 text-gold" : "border-border text-muted-foreground hover:border-gold/30")}>
            {isL ? "Reparaciones" : "Repairs"}
          </button>
          <button onClick={() => setActiveTab("planned")}
            className={cn("text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors",
              activeTab === "planned" ? "bg-gold/10 border-gold/50 text-gold" : "border-border text-muted-foreground hover:border-gold/30")}>
            {isL ? "Planificado" : "Planned"}
          </button>
        </div>

        {properties.length > 0 && (
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1 scrollbar-hide">
            <button onClick={() => setFilterProp("")}
              className={cn("flex-shrink-0 text-xs rounded-full border px-3 py-1 font-medium transition-colors",
                !filterProp ? "bg-gold/10 border-gold/50 text-gold" : "border-border text-muted-foreground hover:border-gold/30"
              )}>
              {isL ? "Todas" : "All"}
            </button>
            {properties.map(p => (
              <button key={p.id} onClick={() => setFilterProp(p.id)}
                className={cn("flex-shrink-0 text-xs rounded-full border px-3 py-1 font-medium transition-colors",
                  filterProp === p.id ? "bg-gold/10 border-gold/50 text-gold" : "border-border text-muted-foreground hover:border-gold/30"
                )}>
                {p.name}
              </button>
            ))}
          </div>
        )}

        {activeTab === "repairs" ? (
          <div className="space-y-3">
            {displayIssues.map(issue => (
              <IssueCard key={issue.id} issue={issue} onClick={() => openIssueDetail(issue)} compact onArchiveToggle={canManage ? handleArchiveToggle : undefined} />
            ))}
          </div>
        ) : (
          <PlannedMaintenanceList
            entries={plannedEntries}
            loading={plannedLoading}
            canManage={canEdit("maintenance")}
            properties={properties}
            propertyFilter={filterProp}
            onPropertyFilterChange={setFilterProp}
            onAdd={() => { setEditPlanned(null); setPlannedModalOpen(true); }}
            onEdit={(entry) => { setEditPlanned(entry); setPlannedModalOpen(true); }}
            onDelete={deleteEntry}
            onStatusChange={async (id, status) => { await updateEntry(id, { status }); }}
            onCopy={handleCopyPlanned}
            refetch={refetchPlanned}
          />
        )}

        {reportDialog}
        <IssueModal open={modalOpen && (editIssue ? canManage : canReport)} onClose={() => { setModalOpen(false); setEditIssue(null); }}
          onSave={editIssue ? handleEdit : handleCreate}
          initial={editIssue ?? undefined}
          categories={categories} onCategoryAdded={fetchIssues}
          properties={properties} profiles={profiles}
          existingIssues={issues.map(i => ({ id: i.id, title: i.title, created_at: i.created_at }))}
          mode={editIssue ? "edit" : "create"} onViewIssue={viewSimilarIssue} />
        {detailIssue && (
          <IssueDetailDrawer issue={detailIssue} onClose={() => setDetailIssue(null)}
            onEdit={canManage ? openIssueEditor : undefined}
            categories={categories} />
        )}
      </div>
    );
  }

  // ─── Admin / Manager full board ───────────────────────────────────────────────
  return (
    <div className="animate-fade-in">
      {/* Top bar */}
      <div className="px-4 pt-4 pb-3 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-foreground">{t("maintenance")}</h2>
            {activeTab === "repairs" && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {showResolved ? (
                  <>
                    {displayIssues.filter(i => i.status === "resolved" || i.status === "archived").length} {isL ? "resueltos" : "resolved"}
                    <button onClick={() => setShowResolved(false)} className="ml-2 text-gold hover:underline font-semibold">
                      ← {isL ? "Volver a activos" : "Back to active"}
                    </button>
                    <button
                      onClick={() => setShowArchived(v => !v)}
                      className={cn(
                        "ml-2 hover:underline",
                        showArchived ? "text-gold font-semibold" : "text-muted-foreground",
                      )}
                      title={isL ? "Los archivados se ocultan del PDF" : "Archived items are hidden from the PDF"}
                    >
                      {showArchived
                        ? (isL ? "· Ocultar archivados" : "· Hide archived")
                        : (isL ? "· Mostrar archivados" : "· Show archived")}
                    </button>
                  </>
                ) : (
                  <>
                    {openCount} {isL ? "abiertos" : "open"}
                    <button onClick={() => setShowResolved(true)} className="ml-2 text-gold hover:underline">
                      · {displayIssues.filter(i => i.status === "resolved" || i.status === "archived").length} {isL ? "resueltos →" : "resolved →"}
                    </button>
                    {reportedCount > 0 && (
                      <span className="ml-2 text-amber-400 font-semibold">· {reportedCount} {t("awaitingApproval")}</span>
                    )}
                  </>
                )}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {activeTab === "repairs" ? (
              <>
                <button onClick={fetchIssues}
                  className={cn("p-2 rounded-lg border border-border hover:bg-muted transition-colors", loading ? "text-gold" : "text-muted-foreground")}>
                  <RefreshCw size={15} className={cn(loading && "animate-spin")} />
                </button>
                {canReport && <button onClick={() => { setEditIssue(null); setModalOpen(true); }}
                  className="flex items-center gap-1.5 bg-gold/90 hover:bg-gold text-charcoal text-xs font-semibold px-3 py-2 rounded-lg transition-colors">
                  <Plus size={14} /> {t("reportIssueTitle")}
                </button>}
              </>
            ) : (
              <button onClick={() => { setEditPlanned(null); setPlannedModalOpen(true); }}
                className="flex items-center gap-1.5 bg-gold/90 hover:bg-gold text-charcoal text-xs font-semibold px-3 py-2 rounded-lg transition-colors">
                <Plus size={14} /> Add Entry
              </button>
            )}
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex rounded-xl border border-border overflow-hidden">
          <button
            onClick={() => setActiveTab("repairs")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors",
              activeTab === "repairs"
                ? "bg-amber-500/15 text-amber-400 border-r border-amber-500/30"
                : "text-muted-foreground hover:bg-muted border-r border-border"
            )}>
            <Wrench size={12} /> Repairs
          </button>
          <button
            onClick={() => setActiveTab("planned")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors",
              activeTab === "planned"
                ? "bg-blue-500/15 text-blue-400"
                : "text-muted-foreground hover:bg-muted"
            )}>
            <CalendarClock size={12} /> Planned
          </button>
        </div>

        {/* Repairs-only controls */}
        {activeTab === "repairs" && (
          <>
            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t("searchIssues")}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-gold/30"
              />
            </div>

            {/* Sort/view bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
              <div className="relative flex-shrink-0">
                <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)}
                  className="appearance-none text-xs rounded-full border border-border bg-background pl-7 pr-6 py-1.5 text-muted-foreground focus:outline-none focus:ring-1 focus:ring-gold/30 cursor-pointer">
                  <option value="newest">{t("newestFirst")}</option>
                  <option value="oldest">{t("oldestFirst")}</option>
                  <option value="priority">{t("byPriority")}</option>
                  <option value="status">{t("byStatus")}</option>
                </select>
                <SortAsc size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              </div>

              {/* Include notes toggle (affects PDF download) */}
              <label
                title={isL ? "Incluir notas en el PDF" : "Include notes in PDF"}
                className="flex-shrink-0 flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground ml-auto cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={includeNotes}
                  onChange={(e) => setIncludeNotes(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-border accent-gold cursor-pointer"
                />
                {isL ? "Notas" : "Notes"}
              </label>

              {/* Download PDF (opens dialog to confirm "family report" baseline) */}
              <button
                onClick={openReport}
                disabled={displayIssues.length === 0}
                title="Download current view as PDF"
                className="flex-shrink-0 p-1.5 rounded-full border border-border hover:bg-muted transition-colors text-muted-foreground disabled:opacity-40 disabled:cursor-not-allowed">
                <Download size={13} />
              </button>


              {/* View toggle */}
              <div className="flex-shrink-0 flex items-center border border-border rounded-full overflow-hidden">
                <button onClick={() => setViewMode("board")} title="Kanban board"
                  className={cn("p-1.5 transition-colors", viewMode === "board" ? "bg-gold/20 text-gold" : "text-muted-foreground hover:text-foreground")}>
                  <LayoutGrid size={13} />
                </button>
                <button onClick={() => setViewMode("table")} title="Spreadsheet"
                  className={cn("p-1.5 transition-colors", viewMode === "table" ? "bg-gold/20 text-gold" : "text-muted-foreground hover:text-foreground")}>
                  <Table2 size={13} />
                </button>
                <button onClick={() => setViewMode("list")} title="List"
                  className={cn("p-1.5 transition-colors", viewMode === "list" ? "bg-gold/20 text-gold" : "text-muted-foreground hover:text-foreground")}>
                  <Filter size={13} />
                </button>
              </div>
            </div>

            {/* Always-visible filters */}
            <div className="grid grid-cols-3 gap-2 p-3 bg-muted/30 rounded-xl border border-border">
              <select value={filterProp} onChange={e => setFilterProp(e.target.value)}
                className={cn(
                  "text-xs rounded-lg border px-2 py-2 focus:outline-none focus:ring-1 focus:ring-gold/30 font-medium transition-colors",
                  filterProp
                    ? "bg-gold/15 border-gold text-gold ring-1 ring-gold/40"
                    : "border-input bg-background"
                )}>
                <option value="">{t("allPropertiesFilter")}</option>
                {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
                className={cn(
                  "text-xs rounded-lg border px-2 py-2 focus:outline-none focus:ring-1 focus:ring-gold/30 transition-colors",
                  filterCat ? "bg-gold/10 border-gold/60 text-gold font-medium" : "border-input bg-background"
                )}>
                <option value="">{t("allCategories")}</option>
                {categories.map(c => <option key={c.id} value={c.name}>{c.icon} {c.name}</option>)}
              </select>
              <select value={filterPri} onChange={e => setFilterPri(e.target.value)}
                className={cn(
                  "text-xs rounded-lg border px-2 py-2 focus:outline-none focus:ring-1 focus:ring-gold/30 transition-colors",
                  filterPri ? "bg-gold/10 border-gold/60 text-gold font-medium" : "border-input bg-background"
                )}>
                  <option value="">{t("allPriorities")}</option>
                  <option value="urgent">🔴 {isL ? "Urgente" : "Urgent"}</option>
                  <option value="high">🟠 {isL ? "Alto" : "High"}</option>
                  <option value="medium">🟡 {isL ? "Medio" : "Medium"}</option>
                  <option value="low">⚪ {isL ? "Bajo" : "Low"}</option>
                </select>
              </div>

          </>
        )}
      </div>

      {/* ─── Planned tab content ─── */}
      {activeTab === "planned" ? (
        <PlannedMaintenanceList
          entries={plannedEntries}
          loading={plannedLoading}
          canManage={canManage}
          properties={properties}
          propertyFilter={filterProp}
          onPropertyFilterChange={setFilterProp}
          onAdd={() => { setEditPlanned(null); setPlannedModalOpen(true); }}
          onEdit={(entry) => { setEditPlanned(entry); setPlannedModalOpen(true); }}
          onDelete={deleteEntry}
          onStatusChange={async (id, status) => {
            // The database trigger keeps the calendar entry in step with the dates.
            await updateEntry(id, { status });
          }}
          onCopy={handleCopyPlanned}
          refetch={refetchPlanned}
        />
      ) : (
      <>
      {/* ─── Repairs content ─── */}
      {(() => {
        const viewIssues = showResolved
          ? displayIssues.filter(i => i.status === "resolved" || i.status === "archived")
          : displayIssues.filter(i => i.status !== "resolved" && i.status !== "archived");
        return loading ? (
        <div className="px-4 grid grid-cols-2 gap-3">
          {[1,2,3,4].map(i => <div key={i} className="h-48 bg-muted rounded-xl animate-pulse" />)}
        </div>
      ) : viewIssues.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center gap-3">
          <Wrench size={40} className="text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">
            {showResolved ? (isL ? "Sin problemas resueltos" : "No resolved issues") : (isL ? "Sin problemas encontrados" : "No issues found")}
          </p>
        </div>
      ) : showResolved ? (
        <div className="px-4 pb-4 space-y-3">
          {viewIssues.map(issue => (
            <IssueCard key={issue.id} issue={issue} onClick={() => openIssueDetail(issue)} compact onArchiveToggle={canManage ? handleArchiveToggle : undefined} />
          ))}
        </div>
      ) : viewMode === "board" ? (
        <div className="px-4 pb-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STATUS_COLUMNS.map(col => {
              const colIssues = displayIssues.filter(i => i.status === col.key || (col.key === "scheduled" && i.status === "in_progress"));
              const isEmpty = colIssues.length === 0;
              const isDragOver = dragOverCol === col.key;
              return (
                <div key={col.key} className={cn("min-w-0", isEmpty && !isDragOver && "hidden sm:block")}>
                  <div className="flex items-center justify-between px-3 py-2 bg-muted/40 rounded-t-xl border-b border-border">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {isL ? col.labelEs : col.label}
                      </span>
                      <span className="text-[0.625rem] bg-black/10 text-foreground/60 px-1.5 py-0.5 rounded-full font-bold">
                        {colIssues.length}
                      </span>
                    </div>
                  </div>
                  <div
                    onDragOver={canManage ? (e) => { e.preventDefault(); if (dragOverCol !== col.key) setDragOverCol(col.key); } : undefined}
                    onDragLeave={canManage ? () => setDragOverCol(prev => prev === col.key ? null : prev) : undefined}
                    onDrop={canManage ? async (e) => {
                      e.preventDefault();
                      setDragOverCol(null);
                      const id = e.dataTransfer.getData("text/issue-id");
                      const issue = issues.find(i => i.id === id);
                      if (!issue || issue.status === col.key) return;
                      const scheduledDate = col.key === "scheduled" ? new Date().toISOString() : undefined;
                      await handleStatusChange(issue, col.key, scheduledDate);
                    } : undefined}
                    className={cn(
                      "rounded-b-xl p-2 space-y-2 min-h-[100px] max-h-[60vh] overflow-y-auto transition-colors",
                      isDragOver ? "bg-gold/10 ring-2 ring-gold/40" : "bg-muted/20"
                    )}>
                    {colIssues.map(issue => (
                      <div
                        key={issue.id}
                        className="relative group/card"
                        draggable={canManage}
                        onDragStart={canManage ? (e) => {
                          e.dataTransfer.setData("text/issue-id", issue.id);
                          e.dataTransfer.effectAllowed = "move";
                        } : undefined}
                      >
                        <IssueCard
                          issue={issue}
                          onClick={() => openIssueDetail(issue)}
                          compact
                          onArchiveToggle={canManage ? handleArchiveToggle : undefined}
                        />
                        {/* Quick approve button — only on Reported column for admins */}
                        {col.key === "reported" && (isMasterAdmin || isAdmin) && (
                          <button
                            onClick={e => { e.stopPropagation(); handleApprove(issue); }}
                            className="absolute bottom-2 right-2 opacity-0 group-hover/card:opacity-100 flex items-center gap-1 bg-[hsl(var(--status-done)/0.9)] hover:bg-[hsl(var(--status-done))] text-white text-[0.625rem] font-semibold px-2 py-1 rounded-full transition-all shadow-lg"
                            title="Quick approve"
                          >
                            <CheckCircle2 size={10} /> {isL ? "Aprobar" : "Approve"}
                          </button>
                        )}
                      </div>
                    ))}
                    {colIssues.length === 0 && (
                      <p className="text-[0.625rem] text-muted-foreground/40 italic text-center py-4">
                        {isDragOver ? (isL ? "Suelta aquí" : "Drop here") : (isL ? "Sin problemas" : "No issues")}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {hasMore && (
            <button onClick={loadMore} disabled={loading}
              className="w-full py-2.5 text-xs text-muted-foreground border border-border rounded-xl hover:bg-muted transition-colors">
              {loading ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      ) : viewMode === "list" ? (
        <div className="px-4 pb-4 space-y-3">
          {viewIssues.map(issue => (
            <IssueCard
              key={issue.id}
              issue={issue}
              onClick={() => openIssueDetail(issue)}
              compact
              onArchiveToggle={canManage ? handleArchiveToggle : undefined}
            />
          ))}
          {hasMore && (
            <button onClick={loadMore} disabled={loading}
              className="w-full py-2.5 text-xs text-muted-foreground border border-border rounded-xl hover:bg-muted transition-colors">
              {loading ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      ) : (
        /* Table view */
        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {([
                  { key: "title",    label: isL ? "Título" : "Title" },
                  { key: "status",   label: isL ? "Estado" : "Status" },
                  { key: "priority", label: isL ? "Prioridad" : "Priority" },
                  { key: "category", label: isL ? "Categoría" : "Category" },
                  { key: "property", label: isL ? "Propiedad" : "Property" },
                  { key: "assignee", label: isL ? "Asignado a" : "Assigned" },
                  { key: "date",     label: isL ? "Fecha" : "Date" },
                ] as { key: TableSortKey; label: string }[]).map(h => {
                  const active = tableSort.key === h.key;
                  return (
                    <th
                      key={h.key}
                      onClick={() => toggleTableSort(h.key)}
                      onTouchEnd={(e) => { e.preventDefault(); toggleTableSort(h.key); }}
                      className={cn(
                        "px-3 py-2.5 text-left text-[0.625rem] font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer select-none hover:text-foreground transition-colors",
                        active ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        {h.label}
                        {active && (tableSort.dir === "asc" ? <ChevronUp size={10} /> : <ChevronDown size={10} />)}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sortForTable(viewIssues).map(issue => (
                <tr
                  key={issue.id}
                  onClick={() => openIssueDetail(issue)}
                  className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors"
                >
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-foreground truncate max-w-[200px]">{issue.title}</p>
                    <EntryAcknowledgement kind="repair" entry={issue} compact />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <IssueStatusBadge status={issue.status} size="xs" />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <IssuePriorityBadge priority={issue.priority} />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="text-xs text-muted-foreground">{issue.category}</span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {issue.property_name
                      ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={9} /> {issue.property_name}</span>
                      : <span className="text-xs text-muted-foreground/40">—</span>}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {issue.assignee_name
                      ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><User size={9} /> {issue.assignee_name}</span>
                      : <span className="text-xs text-muted-foreground/40">—</span>}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar size={9} />
                      {format(new Date(issue.created_at), "dd/MM/yy")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {hasMore && (
            <button onClick={loadMore} disabled={loading}
              className="w-full mt-3 py-2.5 text-xs text-muted-foreground border border-border rounded-xl hover:bg-muted transition-colors">
              {loading ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      );
      })()}
      </>
      )}

      {/* ─── Shared modals ─── */}
      <IssueModal
        open={modalOpen && (editIssue ? canManage : canReport)}
        onClose={() => { setModalOpen(false); setEditIssue(null); }}
        onSave={editIssue ? handleEdit : handleCreate}
        initial={editIssue ?? undefined}
        categories={categories}
        onCategoryAdded={fetchIssues}
        properties={properties}
        profiles={profiles}
        existingIssues={issues.map(i => ({ id: i.id, title: i.title, created_at: i.created_at }))}
        mode={editIssue ? "edit" : "create"} onViewIssue={viewSimilarIssue}
      />

      {detailIssue && (
        <IssueDetailDrawer
          issue={detailIssue}
          onClose={() => setDetailIssue(null)}
          onEdit={canManage ? openIssueEditor : undefined}
          onStatusChange={canManage ? handleStatusChange : undefined}
          onArchiveToggle={canManage ? handleArchiveToggle : undefined}
          onDelete={(isMasterAdmin || isAdmin) ? async (id) => { await deleteIssue(id); setDetailIssue(null); } : undefined}
          categories={categories}
        />
      )}

      <PlannedMaintenanceModal
        open={plannedModalOpen && canManage}
        onClose={() => {
          setPlannedModalOpen(false);
          setEditPlanned(null);
          if (maintenanceReturnSection) {
            const target = maintenanceReturnSection;
            setMaintenanceReturnSection(null);
            setActiveSection(target);
          }
        }}
        onSave={editPlanned ? handleUpdatePlanned : handleCreatePlanned}
        initial={editPlanned}
        vendors={vendors}
        properties={properties}
        profiles={profiles}
        userId={userId}
      />

      {reportDialog}
    </div>
  );
}
