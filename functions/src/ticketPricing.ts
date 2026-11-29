/**
 * Server-side authority for what a ticket order actually costs.
 *
 * `createTicketCheckoutSession` used to take `price` and `title` straight from the
 * request body and hand `price` to Stripe as `line_items[0].price_data.unit_amount`.
 * That amount is *dynamic* — Stripe charges whatever the caller sends — so a crafted
 * POST to the public function URL could buy a $50 ticket for a penny. Nothing about
 * the checkout page would look wrong to the buyer.
 *
 * The fix is to ignore the client's price and title entirely and derive both from the
 * `posts/{eventId}` document. Reading that document raises a second question the old
 * code never asked: is this post something we are willing to sell at all? A draft, an
 * archived write-up, or an event with no `ticketPrice` must be refused, or the hole
 * simply moves from "wrong price" to "sold a ticket to a non-event".
 *
 * This module is the whole decision, kept pure so the rejection matrix is testable
 * without mocking Firestore. The caller does the read and maps `reason` to a status.
 */

/**
 * Matches `MAX_TICKETS_PER_ORDER` in `src/lib/ticketQuantity.ts`, the cap both buying
 * surfaces offer — so no quantity the UI offers is refused here, and
 * `src/test/ticketQuantity.test.ts` fails if the two drift. This bound exists to stop
 * absurd values, not to express a per-order sales policy: raised from 10 to 50 so a
 * buyer can order for a whole group in one checkout.
 */
export const MAX_TICKET_QUANTITY = 50;

export type TicketOrderRejection =
    | 'event_not_found'
    | 'event_not_published'
    | 'event_not_ticketed'
    | 'event_missing_title'
    | 'event_ended'
    | 'invalid_quantity';

export type TicketOrder =
    | { ok: true; title: string; unitAmount: number; quantity: number; slug: string }
    | { ok: false; reason: TicketOrderRejection };

/**
 * True for a value usable as a Stripe `unit_amount`: a whole number of cents above
 * zero. Legacy Firestore documents can hold a string here, and `unit_amount` must be
 * an integer, so a truthiness check is not enough — `"50"` would reach Stripe and be
 * rejected there (or worse, coerced), and `0` would silently create a free ticket.
 */
function isSellablePrice(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * How long after an event's start time checkout stays open. The listing pages stop
 * offering tickets at midnight after the event day (`ticketSalesOpen` in
 * `src/lib/ticketSales.ts`); this is the server's backstop for a stale tab, a cached
 * bundle, or a crafted POST, so it is deliberately looser than the UI. A full day
 * covers a same-night walk-up purchase on a phone at the door, and the naive-Eastern
 * vs UTC skew described in `calendarTime.ts`.
 *
 * Before this existed nothing refused a finished event: the Box Office listed every
 * ticketed post ever published, oldest first, so the November 2026 auction's buyers
 * scrolled past years of closed events — each with a working Buy button.
 */
export const SALES_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * `eventDate` as epoch millis, or null when absent or unreadable. Duck-typed rather
 * than imported, because this module must stay import-free (see CLAUDE.md): the Admin
 * SDK hands over a `Timestamp` with `toMillis()`, legacy documents may hold an ISO
 * string, and a serialized one arrives as `{ seconds }` or `{ _seconds }`.
 */
export function eventStartMillis(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    let ms: number;
    if (value instanceof Date) ms = value.getTime();
    else if (typeof value === 'object' && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
        ms = (value as { toMillis: () => number }).toMillis();
    } else if (typeof value === 'string' || typeof value === 'number') ms = new Date(value).getTime();
    else if (typeof value === 'object') {
        const v = value as { seconds?: unknown; _seconds?: unknown };
        const secs = typeof v.seconds === 'number' ? v.seconds : v._seconds;
        if (typeof secs !== 'number') return null;
        ms = secs * 1000;
    } else return null;
    return Number.isFinite(ms) ? ms : null;
}

/**
 * Quantity is still client-supplied and still multiplies the charge, so it gets the
 * same treatment as the price. It also flows into the `ticketsSold` increment in
 * `stripeWebhook`, which means a junk value corrupts inventory as well as the total.
 */
function normalizeQuantity(value: unknown): number | null {
    const n = typeof value === 'string' ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isInteger(n)) return null;
    if (n < 1 || n > MAX_TICKET_QUANTITY) return null;
    return n;
}

/**
 * Decides whether an order may proceed and, if so, on what terms.
 *
 * @param post   `snapshot.data()` for `posts/{eventId}`, or undefined when the
 *               document does not exist.
 * @param requestedQuantity  The client's `quantity`. Every other client-supplied
 *               pricing input is deliberately not a parameter — it is not consulted.
 * @param now    Injected for tests. An undated post is never refused as ended: there
 *               is no date to judge it by, and refusing would break a ticketed post
 *               that simply was not given one.
 */
export function resolveTicketOrder(
    post: Record<string, unknown> | undefined,
    requestedQuantity: unknown,
    now: number = Date.now()
): TicketOrder {
    if (!post) return { ok: false, reason: 'event_not_found' };
    if (post.status !== 'published') return { ok: false, reason: 'event_not_published' };
    if (!isSellablePrice(post.ticketPrice)) return { ok: false, reason: 'event_not_ticketed' };

    const title = typeof post.title === 'string' ? post.title.trim() : '';
    if (!title) return { ok: false, reason: 'event_missing_title' };

    const startsAt = eventStartMillis(post.eventDate);
    if (startsAt !== null && now > startsAt + SALES_GRACE_MS) return { ok: false, reason: 'event_ended' };

    const quantity = normalizeQuantity(requestedQuantity);
    if (quantity === null) return { ok: false, reason: 'invalid_quantity' };

    return {
        ok: true,
        title,
        unitAmount: post.ticketPrice,
        quantity,
        slug: typeof post.slug === 'string' ? post.slug : '',
    };
}

/**
 * 404 hides drafts from probing; 410 tells the buyer's page that sales have closed
 * (it shows that, rather than "try again"); everything else is a bad request.
 */
export function rejectionStatus(reason: TicketOrderRejection): number {
    if (reason === 'event_not_found' || reason === 'event_not_published') return 404;
    if (reason === 'event_ended') return 410;
    return 400;
}
