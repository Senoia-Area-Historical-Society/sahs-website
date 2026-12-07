import '@testing-library/jest-dom';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import Home from '../pages/Home';
import { agendaDay, arrangeHome, isMonthlyProgram, programTopic, AGENDA_ROWS } from '../lib/homeAgenda';

const getEventsSplit = vi.fn();
vi.mock('../services/api', () => ({ getEventsSplit: () => getEventsSplit() }));

afterEach(() => {
  cleanup();
  getEventsSplit.mockReset();
});

const at = (y: number, m: number, d: number, h = 19) => Timestamp.fromDate(new Date(y, m - 1, d, h));
const post = (id: string, title: string, eventDate: unknown, extra: Record<string, unknown> = {}) => ({
  id, slug: id, title, eventDate, location: 'Carmichael House', mainImage: '', excerpt: '', ...extra,
});

const UPCOMING = [
  post('party', '2026 Christmas Party', at(2026, 12, 10)),
  post('santa', 'Photos with Santa', at(2026, 12, 12, 13)),
  post('cocoa', 'Hot Chocolate at the Candlelight Tour', at(2026, 12, 13)),
  post('jan', 'January 2027 Program: Real Heroes of the American Revolution', at(2027, 1, 14)),
  post('feb', 'February 2027 Program: The Basics of Research in Georgia', at(2027, 2, 11)),
  post('auction', '2027 Charity Auction', at(2027, 11, 13), { ticketPrice: 3000 }),
  post('mar', 'March 2027 Program: Railroads of Coweta County', at(2027, 3, 11)),
];

const renderHome = () => render(<MemoryRouter><Home /></MemoryRouter>);

describe('homeAgenda', () => {
  it('features the soonest event, lists the next few, and picks out the program series', () => {
    const { featured, agenda, series } = arrangeHome(UPCOMING);
    expect(featured?.id).toBe('party');
    expect(agenda.map(p => p.id)).toEqual(['santa', 'cocoa', 'jan', 'feb']);
    expect(agenda).toHaveLength(AGENDA_ROWS);
    expect(series.map(p => p.id)).toEqual(['jan', 'feb']);
  });

  it('handles an empty calendar', () => {
    expect(arrangeHome([])).toEqual({ featured: null, agenda: [], series: [] });
  });

  it('recognises programs by the title convention only', () => {
    expect(isMonthlyProgram({ title: 'October 2026 Program: Caring for Your Family Treasures' })).toBe(true);
    expect(isMonthlyProgram({ title: '2026 Christmas Party' })).toBe(false);
    expect(isMonthlyProgram({})).toBe(false);
    expect(programTopic('January 2027 Program: Real Heroes')).toBe('Real Heroes');
    expect(programTopic('2026 Christmas Party')).toBe('2026 Christmas Party');
  });

  it('degrades to null on a date it cannot read instead of throwing', () => {
    expect(agendaDay('not a date')).toBeNull();
    expect(agendaDay(undefined)).toBeNull();
    expect(agendaDay('2026-12-10T18:30')).toMatchObject({ month: 'DEC', day: '10', weekday: 'Thursday' });
  });
});

describe('Home', () => {
  it('puts the next event, the agenda and the visit details on the page', async () => {
    getEventsSplit.mockResolvedValue({ upcoming: UPCOMING, past: [] });
    renderHome();
    expect(await screen.findByRole('heading', { level: 2, name: '2026 Christmas Party' })).toBeTruthy();

    const agenda = screen.getByRole('list', { name: 'More upcoming events' });
    expect(within(agenda).getAllByRole('listitem')).toHaveLength(AGENDA_ROWS);
    expect(within(agenda).getByRole('link', { name: /Photos with Santa/ }).getAttribute('href')).toBe('/news/santa');

    expect(screen.getByText('Saturday & Sunday, 1:00–4:00 PM')).toBeTruthy();
    expect(screen.getByText('6 Couch St., Senoia, GA 30276')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Get directions' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Historic places & map/ }).getAttribute('href')).toBe('/historic-structures-and-places');

    // The series band shows the topic without the "Month Year Program:" prefix.
    expect(screen.getByText('Real Heroes of the American Revolution')).toBeTruthy();
  });

  it('survives a post whose eventDate is an ISO string', async () => {
    getEventsSplit.mockResolvedValue({ upcoming: [post('x', 'String-dated event', '2026-12-20T19:00')], past: [] });
    renderHome();
    expect(await screen.findByRole('heading', { level: 2, name: 'String-dated event' })).toBeTruthy();
  });

  it('shows the empty state and still the visit details when nothing is scheduled', async () => {
    getEventsSplit.mockResolvedValue({ upcoming: [], past: [] });
    renderHome();
    expect(await screen.findByText('No upcoming events right now')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'More upcoming events' })).toBeNull();
    expect(screen.getByText('Saturday & Sunday, 1:00–4:00 PM')).toBeTruthy();
  });
});
