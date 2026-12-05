import { act, fireEvent, render, screen, cleanup } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { NavigationProvider, useNavigation } from '@/contexts/NavigationContext';
import { Header } from './Header';
const m = vi.hoisted(() => ({ es: false }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ language: m.es ? 'es' : 'en', setLanguage: vi.fn(), t: (key: string) => ({ goBack: m.es ? 'Volver' : 'Back', openMenu: 'Menu', notificationsLabel: 'Notifications' }[key] ?? key) }) }));
vi.mock('@/components/NotificationsPanel', () => ({ useNotificationCount: () => 0, NotificationsPanel: () => null }));
vi.mock('@/components/TextSizeControl', () => ({ TextSizeControl: () => null }));
let nav: ReturnType<typeof useNavigation>;
function Probe() { nav = useNavigation(); return <Header title="Orders" />; }
beforeEach(() => { sessionStorage.clear(); m.es = false; vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it.each([false,true])('has exactly one back arrow on every non-home screen, Spanish=%s', es => {
  m.es = es; render(<MemoryRouter initialEntries={['/orders']}><NavigationProvider><Probe /></NavigationProvider></MemoryRouter>);
  expect(screen.getAllByRole('button', { name: es ? 'Volver' : 'Back' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: es ? 'Volver' : 'Back' })); expect(screen.queryByRole('button', { name: es ? 'Volver' : 'Back' })).toBeNull();
});
it('uses an inner-screen title and clears the override on section navigation', () => {
  render(<MemoryRouter initialEntries={['/orders']}><NavigationProvider><Probe /></NavigationProvider></MemoryRouter>);
  act(() => nav.registerScreenTitle('Library')); expect(screen.getByRole('heading', { name: 'Library' })).toBeTruthy(); expect(screen.queryByRole('heading', { name: 'Orders' })).toBeNull();
  act(() => nav.setActiveSection('tasks')); expect(nav.screenTitle).toBeNull(); expect(screen.getByRole('heading', { name: 'Orders' })).toBeTruthy();
});
it('never shows a back arrow on dashboard, even with earlier history', () => {
  render(<MemoryRouter initialEntries={['/orders']}><NavigationProvider><Probe /></NavigationProvider></MemoryRouter>);
  act(() => nav.setActiveSection('dashboard')); expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
});