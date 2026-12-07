import '@testing-library/jest-dom';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import News from '../pages/News';
import { categoriesPresent, categoryLabel, categoryOf, EVENT_CATEGORIES } from '../lib/eventCategories';
import { isMonthlyProgram } from '../lib/homeAgenda';
import { buildEditorState, buildPostData } from '../lib/postEditorMapping';

const getEventsSplit = vi.fn();
vi.mock('../services/api', () => ({
  getEventsSplit: () => getEventsSplit(),
  getVolunteerSheetById: async () => null,
}));

afterEach(() => {
  cleanup();
  getEventsSplit.mockReset();
});

describe('eventCategories', () => {
  it('prefers the stored category and infers programs from the title otherwise', () => {
    expect(categoryOf({ category: 'family', title: 'Photos with Santa' })).toBe('family');
    expect(categoryOf({ title: 'January 2027 Program: Real Heroes' })).toBe('program');
    // An explicit tag wins over the title convention.
    expect(categoryOf({ category: 'fundraiser', title: 'Program Book Sale' })).toBe('fundraiser');
    expect(categoryOf({ title: '2026 Christmas Party' })).toBeNull();
  });

  it('ignores a category it does not know rather than showing it', () => {
    expect(categoryOf({ category: 'bogus', title: 'Party' })).toBeNull();
    expect(categoryOf({ category: 42, title: 'Party' })).toBeNull();
    expect(categoryLabel({ category: 'bogus', title: 'Party' })).toBeNull();
  });

  it('labels and lists categories in the canonical order', () => {
    expect(categoryLabel({ category: 'program' })).toBe('Monthly program');
    const present = categoriesPresent([{ category: 'community' }, { title: 'May Program: X' }, { title: 'Untagged' }]);
    expect(present.map(c => c.id)).toEqual(['program', 'community']);
    expect(EVENT_CATEGORIES.map(c => c.id)).toContain('fundraiser');
  });

  it('drives the homepage series band', () => {
    expect(isMonthlyProgram({ category: 'program', title: 'A Visit with Dr. Gary McIntosh' })).toBe(true);
    expect(isMonthlyProgram({ category: 'family', title: 'Kids Program Day' })).toBe(false);
  });

  it('round-trips through the editor, and clears to null', () => {
    const opts = { slug: 's', fallbackAuthor: 'a', now: 'NOW', isNew: false };
    const stored = { id: '1', title: 'T', slug: 's', content: '', author: 'a', status: 'published' as const, createdAt: null, updatedAt: null, category: 'family' };
    expect(buildPostData(buildEditorState(stored), opts).category).toBe('family');
    expect(buildPostData({ ...buildEditorState(stored), category: null }, opts).category).toBeNull();
  });
});

describe('Events page filters', () => {
  const at = (m: number, d: number) => Timestamp.fromDate(new Date(2027, m - 1, d, 19));
  const post = (id: string, title: string, eventDate: Timestamp, category?: string) => ({
    id, slug: id, title, eventDate, category, location: '', mainImage: '', excerpt: '',
  });
  const UPCOMING = [
    post('party', 'Spring Social', at(3, 1), 'members'),
    post('mar', 'March 2027 Program: Railroads', at(3, 11)),
    post('egg', 'Egg Hunt', at(3, 27), 'family'),
  ];
  const renderNews = () => render(<MemoryRouter><News /></MemoryRouter>);

  it('offers a chip per category present and narrows the list', async () => {
    getEventsSplit.mockResolvedValue({ upcoming: UPCOMING, past: [] });
    renderNews();
    const family = await screen.findByRole('button', { name: 'Family' });
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Fundraiser' })).toBeNull();

    fireEvent.click(family);
    expect(family.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Egg Hunt' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Spring Social' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByRole('heading', { name: 'Spring Social' })).toBeTruthy();
  });

  it('shows no filters when nothing is categorised', async () => {
    getEventsSplit.mockResolvedValue({ upcoming: [post('a', 'One', at(3, 1)), post('b', 'Two', at(3, 2))], past: [] });
    renderNews();
    expect(await screen.findByRole('heading', { name: 'One' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Filter events by type' })).toBeNull();
  });
});
