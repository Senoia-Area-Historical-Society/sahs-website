import '@testing-library/jest-dom';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { NAV_GROUPS } from '../lib/siteNav';
import { nextEventLabel } from '../lib/nextEventLabel';
import Header from '../components/Header';
import VisitBar from '../components/VisitBar';

const getEvents = vi.fn();
vi.mock('../services/api', () => ({ getEvents: (...args: unknown[]) => getEvents(...args) }));

afterEach(() => {
  cleanup();
  getEvents.mockReset();
});

const allItems = NAV_GROUPS.flatMap(g => g.items);

describe('NAV_GROUPS', () => {
  it('leads with Events and keeps Historic Places under Explore History', () => {
    expect(NAV_GROUPS.map(g => g.label)).toEqual(['Events', 'Visit', 'Explore History', 'Support']);
    const explore = NAV_GROUPS.find(g => g.id === 'explore')!;
    expect(explore.items[0]).toEqual({ label: 'Historic Places', to: '/historic-structures-and-places' });
  });

  it('never links the public menu to the staff portal', () => {
    expect(allItems.filter(i => i.to.includes('/admin'))).toEqual([]);
  });

  it('marks every off-site destination external, and only those', () => {
    for (const item of allItems) {
      expect(!!item.external, item.label).toBe(/^https?:/.test(item.to));
      if (!item.external) expect(item.to.startsWith('/'), item.label).toBe(true);
    }
  });
});

describe('Header', () => {
  const renderHeader = () => render(<MemoryRouter><Header /></MemoryRouter>);

  it('opens a desktop dropdown listing that group’s items', () => {
    renderHeader();
    const button = screen.getByRole('button', { name: /^Events/ });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menuitem', { name: 'Box Office' }).getAttribute('href')).toBe('/box-office');
  });

  it('offers every menu item in the mobile drawer too', () => {
    renderHeader();
    const drawer = screen.getByRole('dialog', { name: 'Mobile Menu', hidden: true });
    for (const item of allItems) {
      const link = Array.from(drawer.querySelectorAll('a')).find(a => a.textContent === item.label);
      expect(link?.getAttribute('href'), item.label).toBe(item.to);
    }
  });
});

describe('nextEventLabel', () => {
  it('joins the title and a short date', () => {
    const eventDate = Timestamp.fromDate(new Date(2026, 11, 10, 18, 30));
    expect(nextEventLabel({ title: '2026 Christmas Party', eventDate })).toBe('2026 Christmas Party, Thu Dec 10');
  });

  it('is null without a usable date or title', () => {
    expect(nextEventLabel(null)).toBeNull();
    expect(nextEventLabel({ title: 'Undated' })).toBeNull();
    expect(nextEventLabel({ title: 'Bad', eventDate: 'not a date' })).toBeNull();
    expect(nextEventLabel({ eventDate: new Date() })).toBeNull();
  });
});

describe('VisitBar', () => {
  const renderBar = () => render(<MemoryRouter><VisitBar /></MemoryRouter>);

  it('shows hours and directions, and links the next event', async () => {
    getEvents.mockResolvedValue([
      { id: '1', slug: 'christmas-party-2026', title: '2026 Christmas Party', eventDate: Timestamp.fromDate(new Date(2026, 11, 10, 18, 30)) },
    ]);
    renderBar();
    expect(screen.getByText('Sat & Sun, 1–4 PM')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Directions' }).getAttribute('href')).toMatch(/^https:\/\//);
    const next = await screen.findByRole('link', { name: /Next: 2026 Christmas Party, Thu Dec 10/ });
    expect(next.getAttribute('href')).toBe('/news/christmas-party-2026');
    expect(getEvents).toHaveBeenCalledWith(1);
  });

  it('still shows hours when there is no upcoming event', async () => {
    getEvents.mockResolvedValue([]);
    renderBar();
    await waitFor(() => expect(getEvents).toHaveBeenCalled());
    expect(screen.getByText('Sat & Sun, 1–4 PM')).toBeTruthy();
    expect(screen.queryByText(/Next:/)).toBeNull();
  });
});
