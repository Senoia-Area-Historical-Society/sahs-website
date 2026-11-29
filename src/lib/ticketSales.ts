import { toDate } from './firestoreDates';
import { isUpcoming, type DatedPost } from './eventSchedule';

/**
 * Whether a ticketed post should still offer a Buy button.
 *
 * Open through the whole event day (the same "upcoming" cutoff as the rest of the
 * site, so a walk-up on the night still works) and closed from the next midnight.
 * A post with no readable `eventDate` stays open: there is no date to close it by,
 * and the server applies its own backstop (`SALES_GRACE_MS` in
 * `functions/src/ticketPricing.ts`).
 *
 * Before this, nothing closed sales. The Box Office listed every ticketed post ever
 * published, oldest first, so a buyer arriving for the next event scrolled past
 * finished ones that still took money.
 */
export function ticketSalesOpen(post: DatedPost, now: Date = new Date()): boolean {
  if (toDate(post.eventDate) === null) return true;
  return isUpcoming(post, now);
}
