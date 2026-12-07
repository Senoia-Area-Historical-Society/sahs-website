/**
 * Tag existing posts with a `category` (see src/lib/eventCategories.ts).
 *
 * Writes ONE field, `category`, on each listed post and nothing else — not
 * `updatedAt`, not `ticketsSold`, not the dates — so it cannot disturb sales
 * counters, ordering, or the calendar sync (which patches only when a field the
 * calendar entry is built from changed).
 *
 *   node scripts/set_post_categories.cjs          # dry run: read production, print the plan
 *   node scripts/set_post_categories.cjs --prod   # write
 *
 * Both modes read PRODUCTION; only --prod writes. Idempotent: a post already
 * carrying the listed category is skipped. Add a line to ASSIGNMENTS to tag more.
 */
const path = require('path');
const fs = require('fs');
const { initializeApp, cert, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const VALID = ['program', 'family', 'fundraiser', 'community', 'members'];

// slug -> category. Chosen from each listing's own text, December 2026.
const ASSIGNMENTS = {
  // "the SAHS Christmas Party … to close out the year together" — the society's own gathering.
  '2026-holiday-party': 'members',
  // "Free photos with Santa … gather your loved ones"
  'photos-with-santa-2026': 'family',
  // A stop on the Downtown Development Authority's Candlelight Tour of Homes.
  'tour-of-homes-hot-chocolate-2026': 'community',
  'january-2027-program-real-heroes-of-the-american-revolution': 'program',
  'february-2027-program-basics-of-research-in-georgia': 'program',
};

const PROD = process.argv.includes('--prod');
const KEY_FILE = path.join(process.env.HOME || '', '.config/gcloud/sahs-firebase-deploy.json');

(async () => {
  for (const [slug, category] of Object.entries(ASSIGNMENTS)) {
    if (!VALID.includes(category)) throw new Error(`Unknown category "${category}" for ${slug}`);
  }
  initializeApp({
    projectId: 'sahs-archives',
    credential: fs.existsSync(KEY_FILE) ? cert(require(KEY_FILE)) : applicationDefault(),
  });
  const db = getFirestore();
  console.log(PROD ? 'WRITING to production' : 'Dry run (pass --prod to write)');

  let changed = 0;
  for (const [slug, category] of Object.entries(ASSIGNMENTS)) {
    const snap = await db.collection('posts').where('slug', '==', slug).limit(2).get();
    if (snap.size !== 1) {
      console.log(`  SKIP  ${slug}: expected 1 post, found ${snap.size}`);
      continue;
    }
    const doc = snap.docs[0];
    const current = doc.get('category') ?? null;
    if (current === category) {
      console.log(`  ok    ${slug}: already ${category}`);
      continue;
    }
    console.log(`  ${PROD ? 'set ' : 'would'} ${slug}: ${current} -> ${category}`);
    if (PROD) await doc.ref.update({ category });
    changed++;
  }
  console.log(`${changed} post(s) ${PROD ? 'updated' : 'to update'}.`);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
