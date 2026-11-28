import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { CalendarIcon, X, Check, ChevronsUpDown } from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { PlannedMaintenanceEntry } from "@/hooks/usePlannedMaintenance";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAssignableProfileIds } from "@/hooks/useAssignableProfileIds";
import { selectAssignableProfiles, assigneeAccessNote, assigneeAccessHint } from "@/lib/assignableProfiles";

interface Vendor { id: string; name: string; company?: string | null; property_ids?: string[]; }
interface Property { id: string; name: string; }
interface Profile { id: string; name: string; avatar: string | null; }

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (payload: Omit<PlannedMaintenanceEntry, "id" | "created_at" | "updated_at" | "vendor_name" | "property_name" | "assignee_name" | "assignee_avatar">) => Promise<void>;
  initial?: PlannedMaintenanceEntry | null;
  vendors: Vendor[];
  properties: Property[];
  profiles: Profile[];
  userId: string | null;
}

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const RECURRENCE_OPTIONS = [
  { value: "", label: "One-off (no repeat)" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "3", label: "Every 3 months (Quarterly)" },
  { value: "6", label: "Every 6 months (Semi-annual)" },
  { value: "12", label: "Every year (Annual)" },
  { value: "custom", label: "Custom interval…" },
];

export function normalizeReminderDays(value: string): number {
  const days = parseInt(value, 10);
  return Number.isNaN(days) ? 90 : Math.min(365, Math.max(1, days));
}

export function PlannedMaintenanceModal({ open, onClose, onSave, initial, vendors, properties, profiles, userId }: Props) {
  const { language } = useLanguage();
  const isL = language === "es";
  const allowedAssigneeIds = useAssignableProfileIds(["maintenance", "tasks"]);
  const assignees = selectAssignableProfiles(profiles, allowedAssigneeIds, initial?.assigned_to);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [dateType, setDateType] = useState<"specific" | "month_only">("month_only");
  const [specificDate, setSpecificDate] = useState<Date | undefined>();
  const [specificEndDate, setSpecificEndDate] = useState<Date | undefined>();
  const [specificTime, setSpecificTime] = useState("");
  const [calOpen, setCalOpen] = useState(false);
  const [endCalOpen, setEndCalOpen] = useState(false);
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [reminderDays, setReminderDays] = useState("90");
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [recurrence, setRecurrence] = useState("");
  const [customMonths, setCustomMonths] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastServiceDate, setLastServiceDate] = useState("");
  const [vendorOpen, setVendorOpen] = useState(false);

  const propertyNameById = useMemo(() => {
    const m = new Map<string, string>();
    properties.forEach(p => m.set(p.id, p.name));
    return m;
  }, [properties]);

  const vendorLabel = (v: Vendor) => (v.company && v.company.trim()) || v.name;
  const vendorPropertyNames = (v: Vendor) =>
    (v.property_ids ?? []).map(id => propertyNameById.get(id)).filter(Boolean) as string[];

  const selectedVendor = vendors.find(v => v.id === vendorId) || null;

  // Populate from initial
  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setDescription(initial.description ?? "");
      setVendorId(initial.vendor_id ?? "");
      setPropertyId(initial.property_id ?? "");
      setAssignedTo(initial.assigned_to ?? "");
      setDateType(initial.date_type);
      setSpecificDate(initial.scheduled_date ? parseISO(initial.scheduled_date) : undefined);
      setSpecificEndDate(initial.scheduled_end_date ? parseISO(initial.scheduled_end_date) : undefined);
      setSpecificTime(initial.scheduled_time ? initial.scheduled_time.slice(0, 5) : "");
      setMonth(initial.scheduled_month ?? new Date().getMonth() + 1);
      setYear(initial.scheduled_year ?? new Date().getFullYear());
      setReminderDays(String(initial.reminder_days > 0 ? initial.reminder_days : 90));
      setReminderEnabled(initial.reminder_days > 0);
      setLastServiceDate(initial.last_service_date ?? "");
      const rec = initial.recurrence_months;
      if (!rec) setRecurrence("");
      else if (rec === -1) setRecurrence("weekly");
      else if (rec === -2) setRecurrence("monthly");
      else if ([3,6,12].includes(rec)) setRecurrence(String(rec));
      else { setRecurrence("custom"); setCustomMonths(String(rec)); }
    } else {
      setTitle(""); setDescription(""); setVendorId(""); setPropertyId("");
      setAssignedTo(""); setDateType("month_only"); setSpecificDate(undefined); setSpecificEndDate(undefined); setSpecificTime("");
      setMonth(new Date().getMonth() + 1); setYear(new Date().getFullYear());
      setReminderDays("90"); setReminderEnabled(true); setRecurrence(""); setCustomMonths(""); setLastServiceDate("");
    }
  }, [open, initial]);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) => currentYear + i);

  const handleSave = async () => {
    if (!title.trim()) return;
    const savedReminderDays = normalizeReminderDays(reminderDays);
    setReminderDays(String(savedReminderDays));
    setSaving(true);
    const recurrenceMonths = recurrence === "weekly"
      ? -1
      : recurrence === "monthly"
      ? -2
      : recurrence === "custom"
        ? (parseInt(customMonths) || null)
        : recurrence ? parseInt(recurrence) : null;

    // Auto-set status to "booked" when a specific date is chosen, unless the
    // entry is already completed/cancelled (preserve terminal states).
    const preserveStatus = initial?.status === "completed" || initial?.status === "cancelled";
    const autoStatus: PlannedMaintenanceEntry["status"] = (() => {
      if (preserveStatus) return initial!.status;
      if (dateType === "specific" && specificDate) return "booked";
      // Fall back to existing default logic for month-only / no date
      if (initial?.status) return initial.status;
      if (!reminderEnabled || !savedReminderDays) return "to_be_booked";
      let target: Date | null = null;
      if (dateType === "month_only") target = new Date(year, month - 1, 1);
      if (!target) return "to_be_booked";
      const daysOut = Math.ceil((target.getTime() - Date.now()) / 86400000);
      return daysOut > savedReminderDays ? "future" : "to_be_booked";
    })();

    await onSave({
      title: title.trim(),
      description: description.trim() || null,
      vendor_id: vendorId || null,
      property_id: propertyId || null,
      assigned_to: assignedTo || null,
      date_type: dateType,
      scheduled_date: dateType === "specific" && specificDate ? format(specificDate, "yyyy-MM-dd") : null,
      scheduled_end_date: dateType === "specific" && specificEndDate ? format(specificEndDate, "yyyy-MM-dd") : null,
      scheduled_time: dateType === "specific" && specificTime ? specificTime + ":00" : null,
      scheduled_month: dateType === "month_only" ? month : null,
      scheduled_year: dateType === "month_only" ? year : null,
      reminder_days: reminderEnabled ? savedReminderDays : 0,
      recurrence_months: recurrenceMonths,
      status: autoStatus,
      last_service_date: lastServiceDate || null,
      calendar_event_id: initial?.calendar_event_id ?? null,
      created_by: initial?.created_by ?? userId,
    });
    setSaving(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="desktop-entry-dialog h-[90dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col p-0 gap-0 max-w-lg w-full">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border flex-shrink-0">
          <DialogTitle className="font-display text-lg">
            {initial ? "Edit Planned Maintenance" : "Add Planned Maintenance"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Title *</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. HVAC service, Pool maintenance…" />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Description</Label>
            <Textarea className="desktop-entry-textarea" value={description} onChange={e => setDescription(e.target.value)} placeholder="Scope of work, notes…" rows={3} />
          </div>

          {/* Location */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Location (Property)</Label>
            <select value={propertyId} onChange={e => setPropertyId(e.target.value)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">— Select property —</option>
              {properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          {/* Contractor */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contractor (Vendor)</Label>
            <Popover open={vendorOpen} onOpenChange={setVendorOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={vendorOpen}
                  className={cn(
                    "w-full h-auto min-h-10 justify-between font-normal text-left px-3 py-2",
                    !selectedVendor && "text-muted-foreground"
                  )}
                >
                  {selectedVendor ? (
                    <span className="flex flex-col items-start gap-0.5 min-w-0 flex-1">
                      <span className="text-sm truncate w-full">{vendorLabel(selectedVendor)}</span>
                      {vendorPropertyNames(selectedVendor).length > 0 && (
                        <span className="text-xs text-muted-foreground truncate w-full">
                          {vendorPropertyNames(selectedVendor).join(" · ")}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span>— Select vendor —</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="p-0 z-50"
                align="start"
                style={{ width: "var(--radix-popover-trigger-width)" }}
              >
                <Command
                  filter={(value, search) => {
                    if (!search) return 1;
                    return value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
                  }}
                >
                  <CommandInput placeholder="Search company or property…" className="h-10" />
                  <CommandList>
                    <CommandEmpty>No vendors found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__none__ clear no vendor"
                        onSelect={() => { setVendorId(""); setVendorOpen(false); }}
                      >
                        <Check className={cn("mr-2 h-4 w-4", !vendorId ? "opacity-100" : "opacity-0")} />
                        <span className="text-muted-foreground">— None —</span>
                      </CommandItem>
                      {vendors.map(v => {
                        const label = vendorLabel(v);
                        const propNames = vendorPropertyNames(v);
                        const searchValue = [label, v.name, ...propNames].join(" ");
                        return (
                          <CommandItem
                            key={v.id}
                            value={searchValue}
                            onSelect={() => { setVendorId(v.id); setVendorOpen(false); }}
                          >
                            <Check className={cn("mr-2 h-4 w-4 shrink-0", vendorId === v.id ? "opacity-100" : "opacity-0")} />
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="text-sm truncate">{label}</span>
                              {propNames.length > 0 ? (
                                <span className="text-xs text-muted-foreground truncate">
                                  {propNames.join(" · ")}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No linked properties</span>
                              )}
                            </div>
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>


          {/* Assigned to */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assigned To</Label>
            <select value={assignedTo} onChange={e => setAssignedTo(e.target.value)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">— Select staff —</option>
              {assignees.missingCurrent && initial?.assigned_to && <option value={initial.assigned_to}>{initial.assignee_name || (isL ? "Persona asignada actualmente" : "Current assignee")}{assignees.unavailableCurrent ? assigneeAccessNote(isL) : ""}</option>}
              {assignees.profiles.map(p => <option key={p.id} value={p.id}>{p.name}{p.id === initial?.assigned_to && assignees.unavailableCurrent ? assigneeAccessNote(isL) : ""}</option>)}
            </select>
            {assignees.filteredOut && <p className="text-xs text-muted-foreground">{assigneeAccessHint(["maintenance", "tasks"], isL)}</p>}
          </div>

          {/* Last Service Date */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Last Service Date</Label>
            <input
              type="date"
              value={lastServiceDate}
              onChange={e => setLastServiceDate(e.target.value)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</Label>
            <div className="flex rounded-lg border border-border overflow-hidden">
              <button
                type="button"
                onClick={() => setDateType("month_only")}
                className={cn("flex-1 text-xs py-2 transition-colors font-medium",
                  dateType === "month_only" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"
                )}>
                Month Only
              </button>
              <button
                type="button"
                onClick={() => setDateType("specific")}
                className={cn("flex-1 text-xs py-2 transition-colors font-medium",
                  dateType === "specific" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"
                )}>
                Specific Date
              </button>
            </div>

            {dateType === "month_only" ? (
              <div className="grid grid-cols-2 gap-2">
                <select value={month} onChange={e => setMonth(parseInt(e.target.value))}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  {MONTHS.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
                </select>
                <select value={year} onChange={e => setYear(parseInt(e.target.value))}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  {years.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <Popover open={calOpen} onOpenChange={setCalOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start font-normal", !specificDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {specificDate ? format(specificDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 z-50" align="start">
                    <Calendar
                      mode="single"
                      selected={specificDate}
                      onSelect={d => { setSpecificDate(d); setCalOpen(false); }}
                      initialFocus
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">End Date (optional — for multi-day jobs)</Label>
                  <div className="flex gap-2">
                    <Popover open={endCalOpen} onOpenChange={setEndCalOpen}>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("flex-1 justify-start font-normal", !specificEndDate && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {specificEndDate ? format(specificEndDate, "PPP") : "Same day"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 z-50" align="start">
                        <Calendar
                          mode="single"
                          selected={specificEndDate}
                          onSelect={d => { setSpecificEndDate(d); setEndCalOpen(false); }}
                          disabled={specificDate ? { before: specificDate } : undefined}
                          initialFocus
                          className="p-3 pointer-events-auto"
                        />
                      </PopoverContent>
                    </Popover>
                    {specificEndDate && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setSpecificEndDate(undefined)}
                        aria-label="Clear end date"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Time (optional)</Label>
                  <Input
                    type="time"
                    value={specificTime}
                    onChange={e => setSpecificTime(e.target.value)}
                    className="w-full"
                    placeholder="HH:MM"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Reminder */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Reminder
            </Label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReminderEnabled(!reminderEnabled)}
                className={cn(
                  "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                  reminderEnabled ? "bg-primary" : "bg-muted border border-border"
                )}
              >
                <span className={cn(
                  "inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform",
                  reminderEnabled ? "translate-x-4" : "translate-x-0.5"
                )} />
              </button>
              {reminderEnabled ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={reminderDays}
                    onChange={e => setReminderDays(e.target.value)}
                    onBlur={() => setReminderDays(String(normalizeReminderDays(reminderDays)))}
                    className="w-24"
                  />
                  <span className="text-sm text-muted-foreground">days before</span>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Off</span>
              )}
            </div>
          </div>

          {/* Recurrence */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recurrence</Label>
            <select value={recurrence} onChange={e => setRecurrence(e.target.value)}
              className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
              {RECURRENCE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {recurrence === "custom" && (
              <div className="flex items-center gap-2 mt-1">
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={customMonths}
                  onChange={e => setCustomMonths(e.target.value)}
                  placeholder="e.g. 18"
                  className="w-24"
                />
                <span className="text-sm text-muted-foreground">months between services</span>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="px-5 py-4 border-t border-border flex-shrink-0 gap-2">
          <Button variant="outline" onClick={onClose} className="flex-1 sm:flex-none">Cancel</Button>
          <Button onClick={handleSave} disabled={!title.trim() || saving} className="flex-1 sm:flex-none bg-primary hover:bg-primary/90">
            {saving ? "Saving…" : initial ? "Update" : "Add Entry"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
