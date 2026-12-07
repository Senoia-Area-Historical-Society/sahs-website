import { format } from 'date-fns';
import { toDate } from './firestoreDates';

/**
 * How Home arranges the upcoming events it is handed (soonest first, from
 * `getEventsSplit`): one featured event, a short agenda under it, and the next
 * instalments of the monthly program series.
 */

/** Rows shown under the featured event. More than this and the first screen scrolls. */
export const AGENDA_ROWS = 4;
/** Program cards in the series band. */
export const SERIES_CARDS = 2;

interface Titled {
  title?: string;
}

/**
 * The monthly lecture series is identified by its title convention —
 * "January 2027 Program: Real Heroes of the American Revolution". There is no
 * category field on a post yet; when one exists, switch this to read it.
 */
export function isMonthlyProgram(post: Titled): boolean {
  return /\bprogram\b/i.test(post.title ?? '');
}

/** "January 2027 Program: Real Heroes…" → "Real Heroes…". Titles without the prefix pass through. */
export function programTopic(title: string): string {
  const match = title.match(/\bprogram\s*[:–—-]\s*(.+)$/i);
  return match ? match[1].trim() : title;
}

export function arrangeHome<T extends Titled>(upcoming: T[]): { featured: T | null; agenda: T[]; series: T[] } {
  return {
    featured: upcoming[0] ?? null,
    agenda: upcoming.slice(1, 1 + AGENDA_ROWS),
    series: upcoming.filter(isMonthlyProgram).slice(0, SERIES_CARDS),
  };
}

/** The pieces of an event's day the agenda renders, or null when the date is unusable. */
export function agendaDay(eventDate: unknown): { month: string; day: string; weekday: string; iso: string; long: string } | null {
  const date = toDate(eventDate);
  if (!date) return null;
  return {
    month: format(date, 'MMM').toUpperCase(),
    day: format(date, 'd'),
    weekday: format(date, 'EEEE'),
    iso: format(date, 'yyyy-MM-dd'),
    long: format(date, 'EEEE, MMMM d'),
  };
}
