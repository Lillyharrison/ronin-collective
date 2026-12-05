import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import { Header } from '@/components/Header';
import { PropertySection } from './PropertySection';
import { MessagesSection } from './MessagesSection';
import { CareGuideDetailPage } from './CareGuideDetailPage';
import { ChecklistDetailPage } from './ChecklistDetailPage';
import { OrderListDetailPage } from '@/components/checklists/OrderListDetailPage';
import { CarWashSection } from './CarWashSection';
import { MeetTeamSection } from './MeetTeamSection';
import type { ChecklistTemplate } from '@/hooks/useChecklists';
const m = vi.hoisted(() => ({ es: false, empty: [] as unknown[], houses: ['house'], threads: [{ id: 'chat', title: 'Ana', type: 'private', participants: [{ id: 'me', full_name: 'Me', avatar_url: null }, { id: 'ana', full_name: 'Ana', avatar_url: null }], unread_count: 0 }] }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ language: m.es ? 'es' : 'en', setLanguage: vi.fn(), t: (key: string) => ({ goBack: m.es ? 'Volver' : 'Back', openMenu: 'Menu', notificationsLabel: 'Notifications' }[key] ?? key) }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ userId: 'me', level: 'staff', isMasterAdmin: true, isAdmin: true, isManager: false, assignedPropertyIds: m.houses, loading: false, canEdit: () => true, canAdd: () => true }) }));
vi.mock('@/components/NotificationsPanel', () => ({ useNotificationCount: () => 0, NotificationsPanel: () => null }));
vi.mock('@/components/TextSizeControl', () => ({ TextSizeControl: () => null }));
vi.mock('@/hooks/usePresence', () => ({ usePresence: () => null }));
vi.mock('@/hooks/useThreads', () => ({ useThreads: () => ({ threads: m.threads, loading: false, createDM: vi.fn(), createGroup: vi.fn(), deleteThread: vi.fn() }) }));
vi.mock('@/hooks/useMessages', () => ({ useMessages: () => ({ messages: m.empty, loading: false, loadingOlder: false, hasMore: false, markAsRead: vi.fn() }) }));
vi.mock('@/hooks/useTypingIndicator', () => ({ useTypingIndicator: () => ({ typingLabel: null, sendTyping: vi.fn(), clearTyping: vi.fn() }) }));
vi.mock('@/hooks/useChecklists', () => ({ useChecklistItems: () => ({ items: m.empty, loading: false, setItems: vi.fn() }), useChecklistSessions: () => ({ completedIds: new Set(), sessionMap: new Map(), toggle: vi.fn() }), useChecklistComments: () => ({ comments: m.empty, addComment: vi.fn() }) }));
vi.mock('@/hooks/useEntryTranslation', () => ({ useEntryTranslation: (_language: string, texts: string[]) => ({ translated: texts }) }));
vi.mock('@/components/team/useAccessCheck', () => ({ useAccessCheck: () => ({ people: { data: [], isPending: false }, findings: { data: [] }, dismiss: {} }) }));
vi.mock('@/integrations/supabase/client', () => {
  const house = { id: 'house', name: 'Rockingham', address: 'Test address', city: null, country: 'USA', status: 'vacant', image_url: null, timezone: 'America/Los_Angeles', is_primary: true, sort_order: 0, occupied_by_profile_ids: [] };
  const from = (table: string) => { const data = table === 'properties' ? [house] : []; const q: any = new Proxy({}, { get: (_t, k) => k === 'then' ? (resolve: any) => Promise.resolve({ data, error: null }).then(resolve) : () => q }); return q; };
  const channel: any = { on: () => channel, subscribe: () => channel };
  return { supabase: { from, channel: () => channel, removeChannel: vi.fn(), rpc: async () => ({ data: [], error: null }) } };
});
let nav: ReturnType<typeof useNavigation>;
function Bar() { nav = useNavigation(); return <Header title="Section" />; }
function mount(child: React.ReactNode, path = '/property') { return render(<MemoryRouter initialEntries={[path]}><NavigationProvider><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Bar /><main>{child}</main></QueryClientProvider></NavigationProvider></MemoryRouter>); }
function onlyHeaderBack() { const buttons = screen.getAllByRole('button', { name: m.es ? 'Volver' : 'Back' }); expect(buttons).toHaveLength(1); expect(buttons[0].closest('header')).toBeTruthy(); expect(document.querySelector('main .lucide-arrow-left')).toBeNull(); }
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); m.es = false; vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it.each(['staff','rooms','occupants'])('property %s sub-page has only Header back and restores property detail', async pane => {
  mount(<PropertySection />); fireEvent.click(await screen.findByRole('button', { name: /Rockingham/ }));
  expect(await screen.findByRole('heading', { name: 'Rockingham' })).toBeTruthy(); onlyHeaderBack();
  fireEvent.click(screen.getByRole('button', { name: pane === 'staff' ? /Users Assigned people/ : pane === 'rooms' ? /Rooms Manage property rooms/ : /Occupants Who/ }));
  await waitFor(() => expect(nav.subScreen.propertyPane).toBe(pane)); onlyHeaderBack();
  fireEvent.click(screen.getByRole('button', { name: 'Back' })); expect(nav.subScreen.propertyDetail).toBe('house'); expect(nav.subScreen.propertyPane).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Back' })); expect(nav.subScreen.propertyDetail).toBeUndefined();
});
it('chat and address book use Header titles and restore the previous inner screen', async () => {
  mount(<MessagesSection />, '/messages');
  act(() => nav.openSubScreen({ messages: { view: 'address-book', threadId: null } }));
  expect(screen.getByRole('heading', { name: 'Contacts' })).toBeTruthy(); onlyHeaderBack();
  act(() => nav.openSubScreen({ messages: { view: 'chat', threadId: 'chat' } }));
  expect(screen.getByRole('heading', { name: 'Ana' })).toBeTruthy(); onlyHeaderBack();
  fireEvent.click(screen.getByRole('button', { name: 'Back' })); expect(screen.getByRole('heading', { name: 'Contacts' })).toBeTruthy();
});
const template = { id: 'detail', title: 'Care title', icon: '🧹', color: 'gold', is_published: true, cover_image_url: null, assigned_role: null, assigned_department: null, recurrence: 'none', products: [] } as unknown as ChecklistTemplate;
it('care-guide detail keeps its rename and print actions but no duplicate title or back', () => {
  mount(<CareGuideDetailPage template={template as any} onBack={vi.fn()} />, '/manuals');
  expect(screen.getAllByRole('heading', { name: 'Care title' })).toHaveLength(1); onlyHeaderBack(); expect(screen.getByRole('button', { name: 'Rename care guide' })).toBeTruthy();
});
it('checklist detail has one title and only Header back', () => {
  mount(<ChecklistDetailPage template={template} propertyId={null} />, '/checklists');
  expect(screen.getAllByRole('heading', { name: 'Care title' })).toHaveLength(1); onlyHeaderBack(); expect(screen.getByRole('button', { name: 'Rename checklist' })).toBeTruthy();
});
it('order-list detail has only Header back and one screen title', async () => {
  mount(<OrderListDetailPage template={template} />, '/orders');
  expect(screen.getAllByRole('heading', { name: 'Care title' })).toHaveLength(1); onlyHeaderBack(); await screen.findByRole('button', { name: /Edit list/ });
});
it('car-wash schedule removes Fleet back but retains week arrows', async () => {
  mount(<CarWashSection />, '/car-wash'); fireEvent.click(await screen.findByRole('button', { name: 'Schedule' }));
  expect(screen.getByRole('heading', { name: 'Wash schedule' })).toBeTruthy(); onlyHeaderBack(); expect(screen.queryByRole('button', { name: 'Fleet' })).toBeNull(); expect(document.querySelectorAll('main .lucide-chevron-left')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Back' })); expect(screen.getByRole('button', { name: 'Schedule' })).toBeTruthy();
});
it('team archive removes Back to team and Header restores the directory', async () => {
  mount(<MeetTeamSection />, '/meet-team'); fireEvent.click(await screen.findByRole('button', { name: /Archived \(/ }));
  expect(screen.getByRole('heading', { name: 'Archived' })).toBeTruthy(); onlyHeaderBack(); expect(screen.queryByRole('button', { name: /Back to team/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back' })); expect(screen.getByRole('button', { name: /Archived \(/ })).toBeTruthy();
});
it('Access check title is not overwritten by its parent, including Spanish', () => {
  m.es = true; mount(<MeetTeamSection />, '/meet-team?view=access-check'); expect(screen.getByRole('heading', { name: 'Comprobar acceso' })).toBeTruthy(); onlyHeaderBack();
});