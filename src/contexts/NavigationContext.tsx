import { createContext, useContext, useState, useRef, useEffect, ReactNode, useCallback, useLayoutEffect, Dispatch, SetStateAction } from "react";
import { useNavigate, useLocation } from "react-router-dom";

export type ActiveTab = "home" | "property" | "maintenance" | "messages" | "profile";
export type ActiveSection =
  | "dashboard"
  | "property"
  | "maintenance"
  | "messages"
  | "profile"
  | "manuals"
  | "checklists"
  | "tasks"
  | "contacts"
  | "vendors"
  | "inventory"
  | "laundry"
  | "orders"
  | "meet-team"
  | "travel"
  | "calendar"
  | "achievements"
  | "master-import"
  | "memory"
  | "alerts"
  | "rules"
  | "car-wash"
  | "staff-schedule"
  | "timeline";

// ── Path ↔ section mapping ────────────────────────────────────────────────────
const SECTION_TO_PATH: Record<ActiveSection, string> = {
  dashboard:       "/",
  property:        "/property",
  maintenance:     "/maintenance",
  messages:        "/messages",
  profile:         "/profile",
  manuals:         "/manuals",
  checklists:      "/checklists",
  tasks:           "/tasks",
  contacts:        "/contacts",
  vendors:         "/vendors",
  inventory:       "/inventory",
  laundry:         "/laundry",
  orders:          "/orders",
  "meet-team":     "/meet-team",
  travel:          "/travel",
  calendar:        "/calendar",
  achievements:    "/achievements",
  "master-import": "/master-import",
  memory:          "/memory",
  alerts:          "/alerts",
  rules:           "/rules",
  "car-wash":      "/car-wash",
  "staff-schedule":"/staff-schedule",
  timeline:        "/timeline",
};

const PATH_TO_SECTION: Record<string, ActiveSection> = Object.fromEntries(
  Object.entries(SECTION_TO_PATH).map(([k, v]) => [v, k as ActiveSection])
);

function pathToSection(pathname: string): ActiveSection {
  return PATH_TO_SECTION[pathname] ?? "dashboard";
}

const TAB_MAP: Partial<Record<ActiveSection, ActiveTab>> = {
  dashboard:   "home",
  property:    "property",
  maintenance: "maintenance",
  messages:    "messages",
  profile:     "profile",
};

// ── Types ─────────────────────────────────────────────────────────────────────
export interface HistoryEntry {
  section: ActiveSection;
  propertyId: string | null;
  subScreen?: Record<string, unknown>;
  search?: string;
}

interface NavigationContextType {
  subScreen: Record<string, unknown>;
  screenTitle: string | null;
  registerScreenTitle: (title: string | null) => void;
  openSubScreen: (screen: Record<string, unknown> | string, options?: { replace?: boolean }) => void;
  closeSubScreen: () => void;
  navigateTo: (path: string, options?: { replace?: boolean }) => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  activeSection: ActiveSection;
  setActiveSection: (section: ActiveSection) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  checklistDetailId: string | null;
  checklistDetailPropId: string | null;
  openChecklistDetail: (templateId: string, propertyId: string | null) => void;
  closeChecklistDetail: () => void;
  careGuideDetailId: string | null;
  openCareGuideDetail: (templateId: string) => void;
  closeCareGuideDetail: () => void;
  targetPropertyId: string | null;
  setTargetPropertyId: (id: string | null) => void;
  activePropertyId: string | null;
  setActivePropertyId: (id: string | null) => void;
  checklistsForPropertyId: string | null;
  setChecklistsForPropertyId: (id: string | null) => void;
  pendingMaintenanceIssueId: string | null;
  setPendingMaintenanceIssueId: (id: string | null) => void;
  pendingMaintenanceIssueIdRef: React.MutableRefObject<string | null>;
  pendingPlannedMaintenanceEntryId: string | null;
  setPendingPlannedMaintenanceEntryId: (id: string | null) => void;
  pendingPlannedMaintenanceEntryIdRef: React.MutableRefObject<string | null>;
  pendingTimesheetStaffId: string | null;
  setPendingTimesheetStaffId: (id: string | null) => void;
  pendingTimesheetStaffIdRef: React.MutableRefObject<string | null>;
  pendingTaskId: string | null;
  setPendingTaskId: (id: string | null) => void;
  pendingTaskIdRef: React.MutableRefObject<string | null>;
  /** Set by clock_reminder notification taps: the home screen opens the clock sheet. */
  clockSheetRequested: boolean;
  setClockSheetRequested: (v: boolean) => void;
  /** When a maintenance deep-link comes from the calendar, remember to return there on close */
  maintenanceReturnSection: ActiveSection | null;
  setMaintenanceReturnSection: (section: ActiveSection | null) => void;
  canGoBack: boolean;
  goBack: () => void;
  isChatOpen: boolean;
  setIsChatOpen: (open: boolean) => void;
  /** Total unread message count — set by MessagesSection from useThreads data */
  totalUnread: number;
  setTotalUnread: (count: number) => void;
  /**
   * Register a local back handler for sections that manage their own sub-views
   * (e.g. PropertySection detail, MeetTeam member panel, MessagesSection chat).
   * Pass null to clear the handler.
   * The handler should return true if it handled the back action, false to fall through.
   */
  registerBackHandler: (handler: (() => boolean) | null) => void;
}

const NavigationContext = createContext<NavigationContextType>({
  subScreen: {},
  screenTitle: null,
  registerScreenTitle: () => {},
  openSubScreen: () => {},
  closeSubScreen: () => {},
  navigateTo: () => {},
  activeTab: "home",
  setActiveTab: () => {},
  activeSection: "dashboard",
  setActiveSection: () => {},
  sidebarOpen: false,
  setSidebarOpen: () => {},
  checklistDetailId: null,
  checklistDetailPropId: null,
  openChecklistDetail: () => {},
  closeChecklistDetail: () => {},
  targetPropertyId: null,
  setTargetPropertyId: () => {},
  activePropertyId: null,
  setActivePropertyId: () => {},
  checklistsForPropertyId: null,
  setChecklistsForPropertyId: () => {},
  careGuideDetailId: null,
  openCareGuideDetail: () => {},
  closeCareGuideDetail: () => {},
  pendingMaintenanceIssueId: null,
  setPendingMaintenanceIssueId: () => {},
  pendingMaintenanceIssueIdRef: { current: null },
  pendingPlannedMaintenanceEntryId: null,
  setPendingPlannedMaintenanceEntryId: () => {},
  pendingPlannedMaintenanceEntryIdRef: { current: null },
  pendingTimesheetStaffId: null,
  setPendingTimesheetStaffId: () => {},
  pendingTimesheetStaffIdRef: { current: null },
  pendingTaskId: null,
  setPendingTaskId: () => {},
  pendingTaskIdRef: { current: null },
  clockSheetRequested: false,
  setClockSheetRequested: () => {},
  maintenanceReturnSection: null,
  setMaintenanceReturnSection: () => {},
  canGoBack: false,
  goBack: () => {},
  isChatOpen: false,
  setIsChatOpen: () => {},
  totalUnread: 0,
  setTotalUnread: () => {},
  registerBackHandler: () => {},
});

// ── Provider ──────────────────────────────────────────────────────────────────
export function NavigationProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Derive active section purely from the URL — single source of truth
  const activeSection = pathToSection(location.pathname);
  const activeTab: ActiveTab = TAB_MAP[activeSection] ?? "home";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const restored = useRef<HistoryEntry | null>(readStoredScreen(location.pathname));
  const [subScreen, setSubScreen] = useState<Record<string, unknown>>(restored.current?.subScreen ?? legacyDetailScreen());
  const checklistDetailId = typeof subScreen.checklist === "string" ? subScreen.checklist : null;
  const checklistDetailPropId = typeof subScreen.checklistProperty === "string" ? subScreen.checklistProperty : null;
  const careGuideDetailId = typeof subScreen.careGuide === "string" ? subScreen.careGuide : null;
  const [screenTitle, registerScreenTitle] = useState<string | null>(null);
  const [targetPropertyId, setTargetPropertyId] = useState<string | null>(null);
  const [activePropertyId, setActivePropertyId] = useState<string | null>(restored.current?.propertyId ?? null);
  const [checklistsForPropertyId, setChecklistsForPropertyId] = useState<string | null>(null);
  const [pendingMaintenanceIssueId, setPendingMaintenanceIssueIdState] = useState<string | null>(null);
  const pendingMaintenanceIssueIdRef = useRef<string | null>(null);
  const [pendingPlannedMaintenanceEntryId, setPendingPlannedMaintenanceEntryIdState] = useState<string | null>(null);
  const pendingPlannedMaintenanceEntryIdRef = useRef<string | null>(null);
  const [pendingTimesheetStaffId, setPendingTimesheetStaffIdState] = useState<string | null>(null);
  const pendingTimesheetStaffIdRef = useRef<string | null>(null);
  const setPendingTimesheetStaffId = useCallback((id: string | null) => { pendingTimesheetStaffIdRef.current = id; setPendingTimesheetStaffIdState(id); }, []);
  const [pendingTaskId, setPendingTaskIdState] = useState<string | null>(null);
  const [clockSheetRequested, setClockSheetRequested] = useState(false);
  const pendingTaskIdRef = useRef<string | null>(null);
  const [maintenanceReturnSection, setMaintenanceReturnSection] = useState<ActiveSection | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [totalUnread, setTotalUnread] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>(() => readStoredHistory());
  const historyRef = useRef(history);
  const replaceRouteRef = useRef(false);
  const current = useRef<HistoryEntry>({ section: activeSection, propertyId: activePropertyId, subScreen, search: location.search });
  const localBackHandlerRef = useRef<(() => boolean) | null>(null);
  const [hasLocalHandler, setHasLocalHandler] = useState(false);
  const registerBackHandlerWithState = useCallback((handler: (() => boolean) | null) => {
    localBackHandlerRef.current = handler;
    setHasLocalHandler(handler !== null);
  }, []);
  const persist = useCallback((entry: HistoryEntry, stack: HistoryEntry[]) => {
    current.current = entry;
    historyRef.current = stack;
    setHistory(stack);
    setSubScreen(entry.subScreen ?? {});
    setActivePropertyId(entry.propertyId);
    sessionStorage.setItem("nav:screen", JSON.stringify(entry));
    sessionStorage.setItem("nav:history", JSON.stringify(stack));
    ["nav:checklistDetailId", "nav:checklistDetailPropId", "nav:careGuideDetailId"].forEach(k => sessionStorage.removeItem(k));
  }, []);
  const transition = useCallback((next: HistoryEntry, replace = false) => {
    const previous = current.current;
    if (sameScreen(previous, next)) { persist(next, historyRef.current); return; }
    const stack = replace ? historyRef.current : [...historyRef.current, previous].slice(-100);
    registerScreenTitle(null);
    localBackHandlerRef.current = null;
    setHasLocalHandler(false);
    persist(next, stack);
  }, [persist]);
  // Router links and context navigation share this observer, so a compound deep link is one step.
  useLayoutEffect(() => {
    const previous = current.current;
    const sectionChanged = previous.section !== activeSection;
    const routeChanged = routeScreen(previous.section, previous.search ?? "") !== routeScreen(activeSection, location.search);
    if (sectionChanged || routeChanged) {
      transition({ section: activeSection, propertyId: activePropertyId, search: location.search, subScreen: {} }, replaceRouteRef.current);
      replaceRouteRef.current = false;
    } else if (previous.search !== location.search || previous.propertyId !== activePropertyId) {
      persist({ ...previous, search: location.search, propertyId: activePropertyId }, historyRef.current);
    }
  }, [activeSection, location.search, activePropertyId, transition, persist]);
  const openSubScreen = useCallback((screen: Record<string, unknown> | string, options?: { replace?: boolean }) => {
    if (typeof screen === "string") { replaceRouteRef.current = options?.replace ?? false; navigate(screen); return; }
    transition({ ...current.current, subScreen: screen }, options?.replace);
  }, [transition, navigate]);
  const navigateTo = useCallback((path: string, options?: { replace?: boolean }) => { setSidebarOpen(false); replaceRouteRef.current = options?.replace ?? false; navigate(path, { replace: options?.replace }); }, [navigate]);
  const setPendingMaintenanceIssueId = (id: string | null) => {
    pendingMaintenanceIssueIdRef.current = id;
    setPendingMaintenanceIssueIdState(id);
  };

  const setPendingPlannedMaintenanceEntryId = (id: string | null) => {
    pendingPlannedMaintenanceEntryIdRef.current = id;
    setPendingPlannedMaintenanceEntryIdState(id);
  };

  const setPendingTaskId = (id: string | null) => {
    pendingTaskIdRef.current = id;
    setPendingTaskIdState(id);
  };

  const setActiveSection = useCallback((section: ActiveSection) => {
    // Re-selecting the current section is not a new screen and must retain its inner view.
    if (section === current.current.section) { setSidebarOpen(false); return; }
    const filtered: ActiveSection[] = ["property", "maintenance", "tasks", "manuals", "checklists", "calendar", "orders"];
    if (!filtered.includes(section)) setActivePropertyId(null);
    navigateTo(SECTION_TO_PATH[section]);
  }, [navigateTo]);

  const setActiveTab = useCallback((tab: ActiveTab) => {
    const sectionMap: Record<ActiveTab, ActiveSection> = {
      home: "dashboard",
      property: "property",
      maintenance: "maintenance",
      messages: "messages",
      profile: "profile",
    };
    setActiveSection(sectionMap[tab]);
  }, [setActiveSection]);

  const goBack = useCallback(() => {
    // Compatibility is limited to unconverted screens and transient dialog dismissal.
    if (localBackHandlerRef.current?.()) return;
    const stack = historyRef.current;
    const previous = stack[stack.length - 1] ?? { section: "dashboard" as ActiveSection, propertyId: null, subScreen: {}, search: "" };
    localBackHandlerRef.current = null;
    setHasLocalHandler(false);
    registerScreenTitle(null);
    persist(previous, stack.slice(0, -1));
    navigate(SECTION_TO_PATH[previous.section] + (previous.search ?? ""), { replace: true });
  }, [navigate, persist]);
  const openCareGuideDetail = useCallback((id: string) => openSubScreen({ ...current.current.subScreen, careGuide: id }), [openSubScreen]);
  const openChecklistDetail = useCallback((id: string, propertyId: string | null) => openSubScreen({ ...current.current.subScreen, checklist: id, checklistProperty: propertyId }), [openSubScreen]);
  const canGoBack = activeSection !== "dashboard" || hasLocalHandler || history.length > 0;

  return (
    <NavigationContext.Provider
      value={{
        subScreen,
        screenTitle,
        registerScreenTitle,
        openSubScreen,
        closeSubScreen: goBack,
        navigateTo,
        activeTab,
        setActiveTab,
        activeSection,
        setActiveSection,
        sidebarOpen,
        setSidebarOpen,
        checklistDetailId,
        checklistDetailPropId,
        openChecklistDetail,
        closeChecklistDetail: goBack,
        careGuideDetailId,
        openCareGuideDetail,
        closeCareGuideDetail: goBack,
        targetPropertyId,
        setTargetPropertyId,
        activePropertyId,
        setActivePropertyId,
        checklistsForPropertyId,
        setChecklistsForPropertyId,
        pendingMaintenanceIssueId,
        setPendingMaintenanceIssueId,
        pendingMaintenanceIssueIdRef,
        pendingPlannedMaintenanceEntryId,
        setPendingPlannedMaintenanceEntryId,
        pendingPlannedMaintenanceEntryIdRef,
        pendingTimesheetStaffId,
        setPendingTimesheetStaffId,
        pendingTimesheetStaffIdRef,
        pendingTaskId,
        setPendingTaskId,
        pendingTaskIdRef,
        clockSheetRequested,
        setClockSheetRequested,
        maintenanceReturnSection,
        setMaintenanceReturnSection,
        canGoBack,
        goBack,
        isChatOpen,
        setIsChatOpen,
        totalUnread,
        setTotalUnread,
        registerBackHandler: registerBackHandlerWithState,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export const useNavigation = () => useContext(NavigationContext);


function routeScreen(section: ActiveSection, search: string) {
  const q = new URLSearchParams(search);
  const keys = section === "orders" ? ["more", "view", "list", "order"] : section === "meet-team" ? ["view"] : [];
  return section + keys.map(k => { const value = q.get(k) ?? ""; return `${k}=${k === "view" && (value === "home" || value === "requests") ? "" : value}`; }).join("&");
}
export function sameScreen(a: HistoryEntry, b: HistoryEntry) {
  return a.section === b.section && a.propertyId === b.propertyId && routeScreen(a.section, a.search ?? "") === routeScreen(b.section, b.search ?? "") && JSON.stringify(a.subScreen ?? {}) === JSON.stringify(b.subScreen ?? {});
}
function readStoredScreen(path: string): HistoryEntry | null {
  try { const entry = JSON.parse(sessionStorage.getItem("nav:screen") ?? "null"); return entry && entry.section === pathToSection(path) ? entry : null; } catch { return null; }
}
function readStoredHistory(): HistoryEntry[] {
  try { const stack = JSON.parse(sessionStorage.getItem("nav:history") ?? "[]"); return Array.isArray(stack) ? stack.filter(e => e && e.section in SECTION_TO_PATH).slice(-100) : []; } catch { return []; }
}
function legacyDetailScreen(): Record<string, unknown> {
  const checklist = sessionStorage.getItem("nav:checklistDetailId");
  const careGuide = sessionStorage.getItem("nav:careGuideDetailId");
  return checklist ? { checklist, checklistProperty: sessionStorage.getItem("nav:checklistDetailPropId") } : careGuide ? { careGuide } : {};
}
/** Screen state is restored by history; filters, tabs and forms must use ordinary local state. */
export function useScreenState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const nav = useNavigation();
  const value = (key in nav.subScreen ? nav.subScreen[key] : initial) as T;
  const latest = useRef({ nav, value }); latest.current = { nav, value };
  const setValue = useCallback((update: SetStateAction<T>) => {
    const { nav: n, value: v } = latest.current;
    const next = typeof update === "function" ? (update as (old: T) => T)(v) : update;
    const screen = { ...n.subScreen };
    if (JSON.stringify(next) === JSON.stringify(initial)) delete screen[key]; else screen[key] = next;
    n.openSubScreen(screen);
  }, [key, initial]);
  return [value, setValue];
}
export function useScreenTitle(title: string | null | undefined) {
  const { registerScreenTitle, activeSection, subScreen } = useNavigation();
  useEffect(() => { if (title === undefined) return; registerScreenTitle(title); return () => registerScreenTitle(null); }, [title, activeSection, subScreen, registerScreenTitle]);
}
