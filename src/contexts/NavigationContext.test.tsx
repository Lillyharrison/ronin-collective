import { act, fireEvent, render, screen, cleanup } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { NavigationProvider, useNavigation, useScreenState, type ActiveSection } from './NavigationContext';

let nav: ReturnType<typeof useNavigation>;
let route: ReturnType<typeof useNavigate>;
function Probe() {
  nav = useNavigation(); route = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState('first');
  const [inner, setInner] = useScreenState<string | null>('inner', null);
  return <><output data-testid="section">{nav.activeSection}</output><output data-testid="screen">{JSON.stringify(nav.subScreen)}</output><output data-testid="url">{location.pathname + location.search}</output><button onClick={() => setTab('second')}>{tab}</button><button onClick={() => setInner('library')}>Library</button><output>{inner}</output></>;
}
function mount(path = '/') { return render(<MemoryRouter initialEntries={[path]}><NavigationProvider><Probe /></NavigationProvider></MemoryRouter>); }
function stack() { return JSON.parse(sessionStorage.getItem('nav:history') ?? '[]'); }
const sections: ActiveSection[] = ['property','maintenance','messages','profile','manuals','checklists','tasks','contacts','vendors','inventory','laundry','orders','meet-team','travel','calendar','achievements','master-import','memory','alerts','rules','car-wash','staff-schedule','timeline'];
beforeEach(() => sessionStorage.clear());
afterEach(cleanup);
describe('one screen, one history entry', () => {
  it.each(sections)('Back from %s restores exactly the previous section', section => {
    mount(); act(() => nav.setActiveSection('calendar')); act(() => nav.setActiveSection(section));
    const expected = section === 'calendar' ? 'dashboard' : 'calendar';
    act(() => nav.goBack()); expect(nav.activeSection).toBe(expected);
    if (section !== 'calendar') { act(() => nav.goBack()); expect(nav.activeSection).toBe('dashboard'); }
  });
  it('same section and same inner screen never push duplicate entries', () => {
    mount(); act(() => nav.setActiveSection('orders')); act(() => nav.setActiveSection('orders')); expect(stack()).toHaveLength(1);
    fireEvent.click(screen.getByText('Library')); expect(stack()).toHaveLength(2);
    fireEvent.click(screen.getByText('Library')); act(() => nav.setActiveSection('orders')); expect(stack()).toHaveLength(2);
    expect(nav.subScreen.inner).toBe('library');
  });
  it.each([
    ['orders', { inner: 'library' }], ['messages', { messages: { view: 'chat', threadId: 'chat-id' } }],
    ['manuals', { careGuide: 'care-id' }], ['checklists', { checklist: 'check-id', checklistProperty: 'house-id' }],
    ['property', { propertyDetail: 'house-id', propertyPane: 'rooms' }], ['orders', { checklist: 'list-id' }],
  ] as [ActiveSection, Record<string, unknown>][])('restores %s inner screen across sections', (section, inner) => {
    mount(); act(() => nav.setActiveSection(section)); act(() => nav.openSubScreen(inner));
    act(() => nav.setActiveSection('profile')); act(() => nav.goBack()); expect(nav.activeSection).toBe(section); expect(nav.subScreen).toEqual(inner);
    act(() => nav.goBack()); expect(nav.subScreen).toEqual({}); act(() => nav.goBack()); expect(nav.activeSection).toBe('dashboard');
  });
  it('property sub-pages unwind one step without losing the selected house', () => {
    mount('/property'); act(() => nav.openSubScreen({ propertyDetail: 'house' }));
    act(() => nav.openSubScreen({ propertyDetail: 'house', propertyPane: 'staff' }));
    act(() => nav.goBack()); expect(nav.subScreen).toEqual({ propertyDetail: 'house' });
    act(() => nav.goBack()); expect(nav.subScreen).toEqual({});
  });
  it('tabs, search, house filters, sidebar and notifications do not add history steps', () => {
    mount('/orders'); fireEvent.click(screen.getByText('first')); act(() => nav.setSidebarOpen(true));
    act(() => route('/orders?search=soap&tab=ordered&house=h')); expect(stack()).toHaveLength(0);
  });
  it('Orders route views and the waiting/ordered chooser unwind separately', () => {
    mount('/orders'); act(() => route('/orders?view=way'));
    act(() => nav.openSubScreen({ orderWayList: 'waiting' })); expect(stack()).toHaveLength(2);
    act(() => nav.goBack()); expect(nav.subScreen).toEqual({}); expect(screen.getByTestId('url')).toHaveTextContent('/orders?view=way');
    act(() => nav.goBack()); expect(screen.getByTestId('url').textContent).toBe('/orders');
  });
  it('compound notification deep links push only one origin entry', () => {
    mount('/messages'); act(() => { nav.setActiveSection('orders'); route('/orders?more=1&view=requests&batch=b'); });
    expect(stack()).toHaveLength(1); act(() => nav.goBack()); expect(nav.activeSection).toBe('messages');
  });
  it('same-section deep links preserve and restore the existing inner screen', () => {
    mount('/orders?view=library'); act(() => nav.navigateTo('/orders?view=way&order=o'));
    expect(stack()).toHaveLength(1); act(() => nav.goBack()); expect(screen.getByTestId('url').textContent).toBe('/orders?view=library');
  });
  it('empty history returns to dashboard, never browser history', () => {
    mount('/tasks'); expect(nav.canGoBack).toBe(true); act(() => nav.goBack()); expect(nav.activeSection).toBe('dashboard'); expect(nav.canGoBack).toBe(false);
  });
  it('refresh restores the current screen and its previous screens', () => {
    const view = mount('/orders'); act(() => route('/orders?view=library')); act(() => nav.openSubScreen({ inner: 'detail' })); view.unmount();
    mount('/orders?view=library'); expect(nav.subScreen).toEqual({ inner: 'detail' }); act(() => nav.goBack()); expect(nav.subScreen).toEqual({}); act(() => nav.goBack()); expect(screen.getByTestId('url').textContent).toBe('/orders');
  });
  it('care/checklist helpers share the stack rather than independent special cases', () => {
    mount('/manuals'); act(() => nav.openCareGuideDetail('care')); act(() => nav.openCareGuideDetail('care')); expect(stack()).toHaveLength(1);
    act(() => nav.closeCareGuideDetail()); expect(nav.careGuideDetailId).toBeNull(); expect(stack()).toHaveLength(0);
    act(() => nav.openChecklistDetail('list','house')); expect(nav.checklistDetailPropId).toBe('house'); act(() => nav.closeChecklistDetail()); expect(nav.checklistDetailId).toBeNull();
  });
  it('legacy handlers can dismiss a dialog without consuming a screen entry', () => {
    mount(); act(() => nav.setActiveSection('orders')); let closed = false;
    act(() => nav.registerBackHandler(() => { closed = true; return true; })); act(() => nav.goBack()); expect(closed).toBe(true); expect(stack()).toHaveLength(1);
    act(() => nav.registerBackHandler(null)); act(() => nav.goBack()); expect(nav.activeSection).toBe('dashboard');
  });
});