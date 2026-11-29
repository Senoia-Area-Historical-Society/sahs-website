/**
 * Creates (or updates) the "Photos with Santa at the Carmichael House" post.
 *
 *   node scripts/seed_photos_with_santa.cjs                 # local emulator (default)
 *   node scripts/seed_photos_with_santa.cjs --prod          # production Firestore + Storage
 *   node scripts/seed_photos_with_santa.cjs --content-only  # copy/date fields only, no artwork
 *
 * Confirmed Nov 2026: Saturday, December 12, 2026, 1–4 PM Eastern. The post was published
 * and its copy dated in ContentAdmin in October; CONTENT and `excerpt` below are folded in
 * from that live document so a re-run does not revert them.
 *
 * The "-dated-" artwork replaces the original posters, whose pixels still said "date to be
 * confirmed". It is the same illustration with only the bottom two lines re-set (see
 * .artwork/retext_date_lines.py). New filenames rather than overwriting the old objects,
 * so cached copies of the TBA poster (browsers, social previews) are not served for the
 * new URL.
 *
 * The shared mechanics — bucket, upsert on slug, ticketsSold, publishDate-on-create,
 * artwork staging — live in ./lib/seedEvent.cjs.
 */
const { runSeed } = require('./lib/seedEvent.cjs');

const CARMICHAEL_HOUSE = 'Carmichael House, 6 Couch Street, Senoia, GA 30276';

const CONTENT =
  '<p><strong>Ho Ho Ho! Santa Claus is Coming to SAHS!</strong></p>' +
  '<p>Don’t miss this magical opportunity for <strong>free photos with Santa</strong> at the Senoia Area Historical Society! Gather your loved ones, grab your camera, and create cherished holiday memories.</p>' +
  '<p><strong>Date:</strong> Saturday, December 12, 2026</p>' +
  '<p><strong>Time:</strong> 1 PM – 4 PM</p>' +
  '<p><strong>Location:</strong> Carmichael House, 6 Couch Street, Senoia, Georgia</p>' +
  '<p><em>Admission is free and open to all.</em> We can’t wait to see your festive smiles!</p>';

runSeed({
  label: 'Photos with Santa',
  slug: 'photos-with-santa-2026',
  artwork: 'photos-with-santa',
  art: [
    { field: 'bannerImage', file: 'photos-with-santa-dated-banner-1920x1080.jpg' },
    { field: 'mainImage', file: 'photos-with-santa-dated-card-1200x675.jpg' },
  ],
  data: {
    type: 'event',
    status: 'published',
    title: 'Photos with Santa at the Carmichael House',
    // 1:00 PM EST (December is after DST ends, so -05:00).
    eventDate: new Date('2026-12-12T13:00:00-05:00'),
    // A naive Eastern wall-clock string, as the admin form writes it — never a Date. See
    // the datetime-local note in CLAUDE.md.
    eventEndDate: '2026-12-12T16:00',
    content: CONTENT,
    excerpt:
      'Free photos with Santa at the Senoia Area Historical Society! Gather your loved ones, grab your camera, and create cherished holiday memories — Saturday, December 12, 1–4 PM.',
    location: CARMICHAEL_HOUSE,
    galleryImages: [],
    squareImage: null,
    ticketPrice: null,
    capacity: null,
    documentUrl: null,
  },
});
