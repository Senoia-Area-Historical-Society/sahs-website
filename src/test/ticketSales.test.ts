import { describe, it, expect } from 'vitest';
import { ticketSalesOpen } from '../lib/ticketSales';

describe('ticketSalesOpen', () => {
  const eventDate = new Date(2026, 10, 14, 18, 0); // Nov 14, 6 PM local

  it('is open before the event and all through the event day', () => {
    expect(ticketSalesOpen({ eventDate }, new Date(2026, 10, 1))).toBe(true);
    expect(ticketSalesOpen({ eventDate }, new Date(2026, 10, 14, 21, 30))).toBe(true);
  });

  it('closes at midnight after the event day', () => {
    expect(ticketSalesOpen({ eventDate }, new Date(2026, 10, 15, 0, 1))).toBe(false);
    expect(ticketSalesOpen({ eventDate }, new Date(2026, 10, 29))).toBe(false);
  });

  it('stays open for a post with no usable date', () => {
    expect(ticketSalesOpen({}, new Date(2030, 0, 1))).toBe(true);
    expect(ticketSalesOpen({ eventDate: 'garbage' }, new Date(2030, 0, 1))).toBe(true);
  });

  it('accepts a string-shaped eventDate without throwing', () => {
    expect(ticketSalesOpen({ eventDate: '2026-11-14T23:00:00Z' }, new Date(2026, 10, 29))).toBe(false);
  });
});
