/**
 * The public menu, as data. The desktop dropdowns and the mobile drawer both
 * render from this list, so the two cannot disagree — they used to: Box Office
 * was reachable only from the phone menu.
 *
 * Grouped by what a visitor is trying to do. Events come first because they are
 * what people look for most; "Explore History" gathers the places and stories
 * that were previously scattered between "Visit" and a one-page "Projects" menu.
 * Staff sign-in is deliberately absent: it lives in the footer ("Staff Login").
 */
export interface NavItem {
  label: string;
  /** A site path (`/news`) or, when `external` is set, a full URL. */
  to: string;
  external?: boolean;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const ARCHIVES_URL = 'https://archives.senoiahistory.com';
export const MEMBERSHIP_PORTAL_URL = 'https://billing.stripe.com/p/login/3cscOSe99bt8bvi000';

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'events',
    label: 'Events',
    items: [
      { label: 'Upcoming Events', to: '/news' },
      { label: 'Box Office', to: '/box-office' },
      { label: 'Past Events', to: '/past-sahs-events' },
    ],
  },
  {
    id: 'visit',
    label: 'Visit',
    items: [
      { label: 'Location & Hours', to: '/location-and-hours' },
      { label: 'About the Society', to: '/about-sahs' },
      { label: 'Meeting Room Booking', to: '/meeting-room' },
      { label: 'Contact Us', to: '/contact-sahs' },
    ],
  },
  {
    id: 'explore',
    label: 'Explore History',
    items: [
      { label: 'Historic Places', to: '/historic-structures-and-places' },
      { label: 'Senoia Stories', to: '/senoia-stories' },
      { label: 'Filming in Senoia', to: '/filming-in-senoia' },
      { label: 'Digital Archives', to: ARCHIVES_URL, external: true },
    ],
  },
  {
    id: 'support',
    label: 'Support',
    items: [
      { label: 'Become a Member / Donate', to: '/support-sahs' },
      // Stripe's portal covers checking status as well as managing it, and verifies
      // the address by email first. The old /membership-status page was an
      // unauthenticated membership oracle and has been retired.
      { label: 'Check or Manage Membership', to: MEMBERSHIP_PORTAL_URL, external: true },
      { label: 'Our Supporters', to: '/supporters' },
    ],
  },
];
