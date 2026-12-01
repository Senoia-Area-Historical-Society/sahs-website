import { useEffect, useState } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Post } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Ticket, Calendar, MapPin, Loader2 } from 'lucide-react';
import TicketPurchaseWidget from '../components/public/TicketPurchaseWidget';
import Seo from '../components/Seo';
import { formatDate, toMillis } from '../lib/firestoreDates';
import { ticketSalesOpen } from '../lib/ticketSales';

export default function BoxOffice() {
  const { user } = useAuth();
  const [events, setEvents] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    async function loadEvents() {
      try {
        // Equality-only filters (no orderBy chained) so this never depends on a
        // composite index existing — sort client-side instead.
        //
        // Deliberately NOT filtered on `type`. There is no news/event split any more,
        // and a `where('type','==','event')` clause is worse than redundant: Firestore
        // treats a missing field as absent from the index rather than unequal, so a
        // post created any way that skips `type` — the console, an import, a migration
        // — silently disappears from the box office while still being on sale. The
        // real predicate is having a ticket price, which is applied below.
        const q = query(
          collection(db, 'posts'),
          where('status', '==', 'published')
        );
        const snapshot = await getDocs(q);
        const fetchedEvents = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as Post))
          .filter(event => event.ticketPrice && event.ticketPrice > 0)
          // Finished events used to stay listed forever, oldest first, so a buyer for
          // the next event scrolled past every past one, each with a live Buy button.
          .filter(event => ticketSalesOpen(event))
          // Soonest first; an undated post (toMillis → 0) would otherwise jump to the
          // top, so it goes last.
          .sort((a, b) => {
            const ma = toMillis(a.eventDate), mb = toMillis(b.eventDate);
            if (!ma || !mb) return (ma ? 0 : 1) - (mb ? 0 : 1);
            return ma - mb;
          });

        setEvents(fetchedEvents);
      } catch (err: any) {
        console.error("Failed to load box office events", err);
        setLoadError(err?.message || 'Failed to load events.');
      } finally {
        setLoading(false);
      }
    }
    loadEvents();
  }, []);

  return (
    <div className="bg-cream min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 font-serif text-charcoal">
      <Seo
        title="Event Tickets"
        description="Buy tickets to Senoia Area Historical Society events, tours, and fundraisers in Senoia, Georgia."
      />
      <div className="max-w-5xl mx-auto">
        <header className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-tan/10 rounded-full mb-4">
            <Ticket size={32} className="text-tan" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">SAHS Box Office</h1>
          <p className="text-lg text-charcoal/60 max-w-2xl mx-auto font-sans">
            Purchase tickets for upcoming programs, tours, and special events at the Senoia Area Historical Society.
          </p>
        </header>

        {loading ? (
          <div className="flex justify-center items-center py-24">
            <Loader2 className="animate-spin text-tan" size={48} />
          </div>
        ) : loadError ? (
          <div className="bg-white rounded-xl border border-tan/20 p-12 text-center shadow-sm">
            <p className="text-charcoal/50 font-sans italic text-lg">We couldn't load events right now.</p>
            <p className="mt-2 text-charcoal/40 text-sm font-sans">Please try refreshing the page, or check back shortly.</p>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white rounded-xl border border-tan/20 p-12 text-center shadow-sm">
            <p className="text-charcoal/50 font-sans italic text-lg">There are currently no events with tickets available for purchase.</p>
            <p className="mt-2 text-charcoal/40 text-sm font-sans">Please check back soon or visit our News page for updates.</p>
          </div>
        ) : (
          <div className="space-y-12">
            {events.map(event => {
              // Through firestoreDates, never `.toDate()`: one malformed eventDate
              // would otherwise blank the whole Box Office (see CLAUDE.md).
              const dateStr = formatDate(event.eventDate, '', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

              return (
                <div key={event.id} className="flex flex-col space-y-6">
                  <div className="flex flex-col md:flex-row gap-8 items-center md:items-start">
                    {event.mainImage && (
                      <div className="w-full md:w-64 h-48 shrink-0 rounded-lg overflow-hidden shadow-md border border-tan/10">
                        <img src={event.mainImage} alt={event.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="flex-1 text-center md:text-left">
                      <h2 className="text-3xl font-bold mb-3">{event.title}</h2>
                      <div className="flex flex-wrap justify-center md:justify-start gap-4 text-charcoal/60 font-sans text-sm mb-4">
                        {dateStr && (
                          <div className="flex items-center gap-1.5"><Calendar size={16} className="text-tan" />{dateStr}</div>
                        )}
                        {event.location && (
                          <div className="flex items-center gap-1.5"><MapPin size={16} className="text-tan" />{event.location}</div>
                        )}
                      </div>
                      {event.excerpt && <p className="text-charcoal/70 font-sans leading-relaxed line-clamp-3">{event.excerpt}</p>}
                    </div>
                  </div>
                  
                  <TicketPurchaseWidget post={event} user={user} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
