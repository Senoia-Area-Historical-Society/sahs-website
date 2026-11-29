#!/usr/bin/env node
/**
 * Read-only ticket sales report for one or more events, cross-checked two ways.
 *
 * `posts.ticketsSold` is a denormalized counter that `stripeWebhook` increments
 * inside the same transaction as each `tickets/{session.id}` write (see the
 * "stripeWebhook must answer 5xx..." gotcha in CLAUDE.md) — it should already be
 * correct, but this script never trusts a single source. It also live-sums the
 * `tickets` collection by `eventId`, counting only `status === 'paid'`, and flags
 * any mismatch between the two instead of silently picking one.
 *
 * Matches on a case-insensitive substring of the post title, and prints every
 * match rather than guessing — event titles repeat year over year (e.g. an
 * annual "Yacht Rock Party" has a separate post per year), and disambiguating by
 * `eventDate` is the caller's job, not this script's.
 *
 * Money: online gross is summed from each paid ticket's `totalAmount` (what Stripe
 * charged, in cents). With `--stripe` and a `STRIPE_SECRET_KEY`, each order is also
 * looked up in Stripe for its processing fee and any refund, giving gross, fees,
 * refunds and net. In-person sales (Square at the door) are not in Firestore at all,
 * so pass them by hand with `--door-qty` / `--door-gross` for one combined total.
 *
 * This script only reads Firestore and Stripe. It never writes `ticketsSold` or anything
 * else — see "Never write ticketsSold from a script" in CLAUDE.md. `--csv` writes a
 * local file of per-order rows, buyer names and emails included; share it accordingly.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=~/.config/gcloud/sahs-firebase-deploy.json \
 *   node scripts/box_office_report.cjs --title "yacht rock"
 *
 *   # Every ticketed event (ticketPrice set), regardless of title:
 *   GOOGLE_APPLICATION_CREDENTIALS=~/.config/gcloud/sahs-firebase-deploy.json \
 *   node scripts/box_office_report.cjs --all
 *
 *   # Fees, refunds and net from Stripe, plus Square door sales, plus an order CSV:
 *   GOOGLE_APPLICATION_CREDENTIALS=~/.config/gcloud/sahs-firebase-deploy.json \
 *   STRIPE_SECRET_KEY=rk_live_... \
 *   node scripts/box_office_report.cjs --title "auction" --stripe \
 *       --door-qty 40 --door-gross 2000 --csv auction-orders.csv
 *
 *   --stripe           look up each order's fee and refund in Stripe (read-only; a
 *                      restricted key with Checkout Sessions and Charges read is enough)
 *   --door-qty N       tickets sold in person (e.g. from the Square report)
 *   --door-gross USD   dollars taken in person; needs exactly one matching event
 *   --csv FILE         write one row per online order
 *
 * Targets PRODUCTION default Firestore unless FIRESTORE_EMULATOR_HOST is set.
 * The target is printed before anything runs.
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

// firebase-admin is a dependency of the functions package, not the site
// package. Prefer this checkout's copy; fall back to the main checkout's so
// this runs from a git worktree, which has no node_modules of its own.
const FUNCTIONS_DIR = [
    path.join(__dirname, '..', 'functions'),
    path.join(__dirname, '..', '..', '..', '..', 'functions'),
].find((dir) => fs.existsSync(path.join(dir, 'node_modules', 'firebase-admin')));

if (!FUNCTIONS_DIR) {
    console.error('Could not find functions/node_modules. Run `npm install` in functions/ first.');
    process.exit(1);
}

const req = createRequire(path.join(FUNCTIONS_DIR, 'package.json'));
const { initializeApp } = req('firebase-admin/app');
const { getFirestore } = req('firebase-admin/firestore');

const argv = process.argv.slice(2);
const val = (name, fallback) => {
    const i = argv.indexOf(`--${name}`);
    return i === -1 ? fallback : argv[i + 1];
};
const ALL = argv.includes('--all');
const TITLE = val('title');
const USE_STRIPE = argv.includes('--stripe');
const CSV_FILE = val('csv');
const DOOR_QTY = val('door-qty');
const DOOR_GROSS = val('door-gross');

if (!ALL && !TITLE) {
    console.error('Usage: node scripts/box_office_report.cjs --title "<substring>" | --all [--stripe] [--door-qty N --door-gross USD] [--csv FILE]');
    process.exit(1);
}

const parseNonNegative = (name, raw, integer) => {
    if (raw === undefined) return 0;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || (integer && !Number.isInteger(n))) {
        console.error(`--${name} must be a non-negative ${integer ? 'whole number' : 'number'}, got "${raw}"`);
        process.exit(1);
    }
    return n;
};
const doorQty = parseNonNegative('door-qty', DOOR_QTY, true);
const doorGrossCents = Math.round(parseNonNegative('door-gross', DOOR_GROSS, false) * 100);
const HAS_DOOR = DOOR_QTY !== undefined || DOOR_GROSS !== undefined;

let stripe = null;
if (USE_STRIPE) {
    if (!process.env.STRIPE_SECRET_KEY) {
        console.error('--stripe needs STRIPE_SECRET_KEY in the environment.');
        process.exit(1);
    }
    const Stripe = req('stripe');
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
}

const usd = (cents) => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const csvCell = (v) => {
    const str = v === null || v === undefined ? '' : String(v);
    return /[",\r\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
};

/**
 * Fee and refund for one Checkout Session, in cents. A null field means Stripe could
 * not say (no charge, or the lookup failed) — reported as unknown, never guessed as 0.
 */
async function stripeMoney(sessionId) {
    try {
        const session = await stripe.checkout.sessions.retrieve(sessionId, {
            expand: ['payment_intent.latest_charge.balance_transaction'],
        });
        const charge = session.payment_intent && session.payment_intent.latest_charge;
        const bt = charge && charge.balance_transaction;
        return {
            fee: bt && typeof bt.fee === 'number' ? bt.fee : null,
            refunded: charge && typeof charge.amount_refunded === 'number' ? charge.amount_refunded : null,
        };
    } catch (err) {
        console.warn(`  ⚠️  Stripe lookup failed for ${sessionId}: ${err.message}`);
        return { fee: null, refunded: null };
    }
}

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'sahs-archives';
const TARGET = process.env.FIRESTORE_EMULATOR_HOST
    ? `EMULATOR ${process.env.FIRESTORE_EMULATOR_HOST}`
    : `PRODUCTION (${PROJECT_ID})`;
console.log(`Target: ${TARGET} default Firestore\n`);

initializeApp({ projectId: PROJECT_ID });
const db = getFirestore();

(async () => {
    const postsSnap = await db.collection('posts').get();
    const candidates = [];
    postsSnap.forEach((doc) => {
        const d = doc.data();
        if (ALL) {
            if (typeof d.ticketPrice === 'number') candidates.push({ id: doc.id, ...d });
        } else if ((d.title || '').toLowerCase().includes(TITLE.toLowerCase())) {
            candidates.push({ id: doc.id, ...d });
        }
    });

    if (candidates.length === 0) {
        console.log(ALL ? 'No ticketed events found.' : `No post found with "${TITLE}" in the title.`);
        return;
    }
    if (HAS_DOOR && candidates.length !== 1) {
        console.error(`--door-qty/--door-gross apply to one event, but ${candidates.length} matched. Narrow --title.`);
        process.exit(1);
    }

    const csvRows = [];

    // Oldest first, so an annual event's history reads chronologically.
    candidates.sort((a, b) => (a.eventDate?._seconds ?? 0) - (b.eventDate?._seconds ?? 0));

    for (const post of candidates) {
        const eventDate = post.eventDate?._seconds
            ? new Date(post.eventDate._seconds * 1000).toISOString()
            : '(none)';

        console.log('---');
        console.log(`${post.title}  [${post.slug}]`);
        console.log(`  id: ${post.id}`);
        console.log(`  status: ${post.status}   eventDate: ${eventDate}`);
        if (typeof post.ticketPrice === 'number') {
            console.log(`  ticketPrice: $${(post.ticketPrice / 100).toFixed(2)}`);
        }

        const ticketsSnap = await db.collection('tickets').where('eventId', '==', post.id).get();
        let paidQty = 0, paidOrders = 0, cancelledQty = 0, cancelledOrders = 0, grossCents = 0;
        const paid = [];
        ticketsSnap.forEach((t) => {
            const td = t.data();
            if (td.status === 'paid') {
                paidQty += td.quantity || 0; paidOrders += 1;
                grossCents += typeof td.totalAmount === 'number' ? td.totalAmount : 0;
                // Pre-fix tickets have an auto id and keep the session only in this field.
                paid.push({ ...td, sessionId: td.stripeSessionId || t.id });
            }
            else if (td.status === 'cancelled') { cancelledQty += td.quantity || 0; cancelledOrders += 1; }
        });

        const counter = post.ticketsSold ?? 0;
        console.log(`  ticketsSold (denormalized counter): ${counter}`);
        console.log(`  live sum over tickets collection: ${paidQty} paid across ${paidOrders} orders` +
            (cancelledOrders ? ` (+ ${cancelledQty} cancelled across ${cancelledOrders} orders, excluded)` : ''));
        console.log(counter === paidQty ? '  ✅ counter matches live sum' : `  ⚠️  MISMATCH: counter=${counter} live=${paidQty}`);

        // ── Money ────────────────────────────────────────────────────────────────
        let feeCents = 0, refundCents = 0, unknownFees = 0;
        paid.sort((a, b) => String(a.purchasedAt || '').localeCompare(String(b.purchasedAt || '')));
        for (const order of paid) {
            const money = stripe ? await stripeMoney(order.sessionId) : { fee: null, refunded: null };
            if (stripe) {
                if (money.fee === null) unknownFees += 1; else feeCents += money.fee;
                if (money.refunded !== null) refundCents += money.refunded;
            }
            if (CSV_FILE) {
                const gross = typeof order.totalAmount === 'number' ? order.totalAmount : 0;
                csvRows.push([
                    post.title, post.slug, order.purchasedAt || '', order.confirmationNumber || '',
                    order.customerName || '', order.email || '', order.quantity || 0,
                    (gross / 100).toFixed(2),
                    money.fee === null ? '' : (money.fee / 100).toFixed(2),
                    money.refunded === null ? '' : (money.refunded / 100).toFixed(2),
                    money.fee === null ? '' : ((gross - money.fee - (money.refunded || 0)) / 100).toFixed(2),
                    order.sessionId,
                ]);
            }
        }

        console.log(`  online gross (from ticket records): ${usd(grossCents)}`);
        if (stripe) {
            console.log(`  Stripe fees: ${usd(feeCents)}` +
                (unknownFees ? `  (⚠️ ${unknownFees} order(s) had no fee data — total is incomplete)` : ''));
            if (refundCents) console.log(`  refunded in Stripe: ${usd(refundCents)}`);
            console.log(`  online net: ${usd(grossCents - feeCents - refundCents)}`);
        } else if (paidOrders) {
            console.log('  (fees and refunds not shown — add --stripe with STRIPE_SECRET_KEY)');
        }
        if (HAS_DOOR) {
            const onlineNet = grossCents - feeCents - refundCents;
            console.log(`  in person (entered by hand): ${doorQty} tickets, ${usd(doorGrossCents)}`);
            console.log(`  COMBINED: ${paidQty + doorQty} tickets, ${usd(grossCents + doorGrossCents)} gross` +
                (stripe ? `, ${usd(onlineNet + doorGrossCents)} after Stripe fees and refunds (Square fees not deducted)` : ''));
        }
    }

    if (CSV_FILE) {
        const header = ['event', 'slug', 'purchasedAt', 'confirmationNumber', 'name', 'email', 'quantity',
            'gross', 'stripeFee', 'refunded', 'net', 'stripeSessionId'];
        const lines = [header, ...csvRows].map((r) => r.map(csvCell).join(','));
        fs.writeFileSync(CSV_FILE, lines.join('\n') + '\n');
        console.log(`\nWrote ${csvRows.length} order row(s) to ${CSV_FILE}`);
    }
})().catch((err) => {
    console.error('Error:', err);
    process.exit(1);
});
