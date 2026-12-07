import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getEvents } from '../services/api';
import { nextEventLabel } from '../lib/nextEventLabel';
import {
  MUSEUM_ADDRESS_SHORT,
  MUSEUM_ADMISSION,
  MUSEUM_DIRECTIONS_URL,
  MUSEUM_HOURS_SHORT,
} from '../lib/visitInfo';
import type { Post } from '../types';

/**
 * The slim strip above the header on every public page: museum hours, address,
 * directions, and the next event. These were the things visitors had to dig for —
 * hours and address lived only on Location & Hours, and the next event sat below
 * the fold on Home. It scrolls away with the page; the header below it is sticky.
 */
export default function VisitBar() {
  const [nextEvent, setNextEvent] = useState<Post | null>(null);

  useEffect(() => {
    let cancelled = false;
    // getEvents never rejects (getEventsSplit catches and returns empty lists),
    // so a failed read simply leaves the teaser out.
    getEvents(1).then(events => {
      if (!cancelled) setNextEvent(events[0] ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const label = nextEventLabel(nextEvent);

  return (
    <aside aria-label="Museum hours and location" className="bg-charcoal text-white font-sans text-[13px]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p>
          <span className="hidden sm:inline">Museum open </span>
          <span className="sm:hidden">Open </span>
          <strong className="font-semibold">{MUSEUM_HOURS_SHORT}</strong>
          <span className="hidden md:inline"> · {MUSEUM_ADMISSION}</span>
          <span className="hidden sm:inline"> · {MUSEUM_ADDRESS_SHORT}</span>
          {' · '}
          <a
            href={MUSEUM_DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-tan-light font-semibold underline underline-offset-2 hover:text-white transition-colors"
          >
            Directions
          </a>
        </p>
        {label && nextEvent && (
          <Link
            to={`/news/${nextEvent.slug}`}
            className="text-tan-light font-semibold hover:text-white transition-colors"
          >
            Next: {label} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
