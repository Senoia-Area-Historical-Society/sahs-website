import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX } from 'lucide-react';
import { getEventsSplit } from '../services/api';
import { agendaDay, arrangeHome, programTopic } from '../lib/homeAgenda';
import {
  MUSEUM_ADDRESS_FULL,
  MUSEUM_DIRECTIONS_URL,
  MUSEUM_HOURS_LONG,
} from '../lib/visitInfo';
import { ARCHIVES_URL } from '../lib/siteNav';
import { categoryLabel } from '../lib/eventCategories';
import CalendarSubscribe from '../components/public/CalendarSubscribe';
import { EventStructuredData } from '../components/public/EventCard';
import type { Post } from '../types';
import carmichaelImg from '../assets/images/carmichael-house-drawing.jpg';
import Seo from '../components/Seo';

const EYEBROW = 'text-xs font-sans font-bold uppercase tracking-widest text-tan-dark';
const TEXT_LINK = 'font-sans font-bold uppercase tracking-widest text-xs text-tan-dark hover:text-charcoal transition-colors';

function ticketNote(post: Post): string | null {
  const price = post.ticketPrice ?? 0;
  if (price <= 0) return null;
  // Mirrors EventCard: falsy capacity means unlimited.
  if (post.capacity && post.capacity - (post.ticketsSold ?? 0) <= 0) return 'Sold out';
  return `Tickets $${(price / 100).toFixed(price % 100 === 0 ? 0 : 2)}`;
}

function DateBox({ post }: { post: Post }) {
  const day = agendaDay(post.eventDate);
  if (!day) return null;
  return (
    <time
      dateTime={day.iso}
      aria-label={day.long}
      className="w-14 h-14 flex-none bg-beige border border-tan-light rounded-lg flex flex-col items-center justify-center leading-none"
    >
      <span className="text-[10px] font-sans font-bold tracking-widest text-tan-dark">{day.month}</span>
      <span className="text-xl font-bold mt-0.5">{day.day}</span>
    </time>
  );
}

function FeaturedEvent({ post }: { post: Post }) {
  const day = agendaDay(post.eventDate);
  const note = ticketNote(post);
  return (
    <article className="bg-white border border-tan-light rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow sm:flex">
      <EventStructuredData post={post} />
      <div className="sm:w-5/12 aspect-video sm:aspect-auto sm:min-h-[12rem] bg-tan/10">
        {post.mainImage && <img src={post.mainImage} alt="" className="w-full h-full object-cover" />}
      </div>
      <div className="p-6 sm:w-7/12 flex flex-col justify-center gap-2">
        <p className={EYEBROW}>Next event</p>
        <h2 className="text-2xl md:text-3xl font-bold leading-tight">
          <Link to={`/news/${post.slug}`} className="hover:text-tan-dark transition-colors">{post.title}</Link>
        </h2>
        <p className="font-sans text-sm text-charcoal/80">
          {day && <time dateTime={day.iso}>{day.long}</time>}
          {day && post.location && ' · '}
          {post.location}
        </p>
        <Link
          to={`/news/${post.slug}`}
          aria-label={`${note && note !== 'Sold out' ? 'Get tickets for' : 'View details for'} ${post.title}`}
          className={`${TEXT_LINK} mt-2`}
        >
          {note && note !== 'Sold out' ? `Get ${note.toLowerCase()}` : 'View details'} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

function AgendaRow({ post }: { post: Post }) {
  const day = agendaDay(post.eventDate);
  const note = ticketNote(post);
  const tag = categoryLabel(post);
  return (
    <li className="border-t border-tan-light">
      <EventStructuredData post={post} />
      <Link to={`/news/${post.slug}`} className="group flex items-center gap-4 py-3">
        <DateBox post={post} />
        <span className="flex-1 min-w-0">
          <span className="block text-lg font-bold leading-snug group-hover:text-tan-dark transition-colors">{post.title}</span>
          <span className="block font-sans text-sm text-charcoal/80 truncate">
            {day?.weekday}
            {day && post.location && ' · '}
            {post.location}
          </span>
        </span>
        {(tag || note) && (
          <span className="hidden sm:flex flex-none items-center gap-2 font-sans text-xs font-semibold text-tan-dark">
            {tag && <span className="bg-white border border-tan-light rounded-full px-3 py-1">{tag}</span>}
            {note && <span className="bg-beige border border-tan-light rounded-full px-3 py-1">{note}</span>}
          </span>
        )}
      </Link>
    </li>
  );
}

const EXPLORE = [
  { title: 'Historic places & map', text: 'The homes, businesses and landmarks of Senoia, with a map to find them.', to: '/historic-structures-and-places' },
  { title: 'Digital archives', text: 'Search photographs, documents and artifacts from the collection.', to: ARCHIVES_URL, external: true },
  { title: 'Senoia Stories', text: 'Oral histories in the words of the people who lived them.', to: '/senoia-stories' },
  { title: 'Filming in Senoia', text: 'The films and series shot on our streets, and where to find them.', to: '/filming-in-senoia' },
];

export default function Home() {
  const [upcoming, setUpcoming] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // One read for everything on the page. getEventsSplit never rejects — it
    // catches and returns empty lists — so a failed read shows the empty state.
    getEventsSplit().then(({ upcoming }) => {
      if (cancelled) return;
      setUpcoming(upcoming);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const { featured, agenda, series } = arrangeHome(upcoming);

  return (
    <div className="bg-cream min-h-screen font-serif text-charcoal">
      <Seo
        title="Senoia Area Historical Society"
        description="Securing, preserving, and promoting the social and cultural history of the Senoia, Georgia area since 1976. Visit our free museum at 6 Couch St."
      />

      {/* First screen: what's on, beside how to visit */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:flex lg:gap-10 lg:items-start">
        <div className="lg:flex-1 min-w-0" aria-busy={loading}>
          <p className={EYEBROW}>What’s on</p>
          <h1 className="text-3xl md:text-4xl font-bold mt-2 mb-6">Coming up at the Historical Society</h1>

          {loading ? (
            <div className="h-48 rounded-xl bg-tan/10 animate-pulse" role="status" aria-label="Loading events" />
          ) : !featured ? (
            <div className="bg-white rounded-xl border border-tan-light p-10 text-center">
              <CalendarX size={40} className="mx-auto text-tan mb-4" aria-hidden="true" />
              <h2 className="text-2xl font-bold mb-2">No upcoming events right now</h2>
              <p className="font-sans text-charcoal/80 mb-6">
                New programs are announced throughout the year — subscribe to our calendar and you won't miss one.
              </p>
              <div className="max-w-xs mx-auto text-left">
                <CalendarSubscribe />
              </div>
            </div>
          ) : (
            <>
              <FeaturedEvent post={featured} />
              {agenda.length > 0 && (
                <ul className="mt-4" aria-label="More upcoming events">
                  {agenda.map(post => <AgendaRow key={post.id} post={post} />)}
                </ul>
              )}
            </>
          )}

          <div className="border-t border-tan-light pt-4 flex flex-wrap gap-x-8 gap-y-3">
            <Link to="/news" className={TEXT_LINK}>All events <span aria-hidden="true">→</span></Link>
            <Link to="/past-sahs-events" className={TEXT_LINK}>Past events</Link>
          </div>
          {featured && (
            <div className="mt-6 max-w-xs">
              <CalendarSubscribe />
            </div>
          )}
        </div>

        <aside aria-labelledby="plan-your-visit" className="mt-10 lg:mt-0 lg:w-[24rem] flex-none space-y-4">
          <div className="bg-white border border-tan-light rounded-xl overflow-hidden shadow-sm">
            <img src={carmichaelImg} alt="Drawing of the Carmichael House, home of the SAHS Museum" className="w-full h-44 object-cover" />
            <div className="p-6 space-y-4">
              <h2 id="plan-your-visit" className="text-2xl font-bold">Plan your visit</h2>
              <div>
                <p className={EYEBROW}>Museum hours</p>
                <p className="font-sans text-lg font-semibold mt-1">{MUSEUM_HOURS_LONG}</p>
                <p className="font-sans text-sm text-charcoal/80">Free admission · donations appreciated</p>
              </div>
              <div>
                <p className={EYEBROW}>Location</p>
                <p className="font-sans text-lg font-semibold mt-1">{MUSEUM_ADDRESS_FULL}</p>
                <p className="font-sans text-sm text-charcoal/80">The historic Carmichael House</p>
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={MUSEUM_DIRECTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-tan-dark text-white px-5 py-3 rounded-md font-sans font-bold uppercase tracking-widest text-xs hover:bg-charcoal transition-colors"
                >
                  Get directions
                </a>
                <Link
                  to="/location-and-hours"
                  className="border border-tan text-tan-dark px-5 py-3 rounded-md font-sans font-bold uppercase tracking-widest text-xs hover:bg-tan/10 transition-colors"
                >
                  Visitor info
                </Link>
              </div>
            </div>
          </div>
          <Link to="/meeting-room" className="block bg-beige border border-tan-light rounded-xl px-6 py-4 hover:shadow-md transition-shadow">
            <span className="block text-lg font-bold">Rent the meeting room <span aria-hidden="true">→</span></span>
            <span className="block font-sans text-sm text-charcoal/80">Host a gathering, workshop or meeting at the museum.</span>
          </Link>
        </aside>
      </section>

      {/* Explore history */}
      <section aria-labelledby="explore-history" className="bg-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <p className={EYEBROW}>Explore history</p>
          <h2 id="explore-history" className="text-3xl font-bold mt-2 mb-8">Senoia’s places, records and stories</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {EXPLORE.map(tile => {
              const body = (
                <>
                  <span className="block text-xl font-bold leading-snug">{tile.title}</span>
                  <span className="block font-sans text-sm text-charcoal/80 leading-relaxed">{tile.text}</span>
                  <span className={`${EYEBROW} mt-auto pt-2`}>Open <span aria-hidden="true">→</span></span>
                </>
              );
              const cls = 'bg-white border border-tan-light rounded-xl p-6 min-h-[11rem] flex flex-col gap-2 hover:shadow-md transition-shadow';
              return tile.external ? (
                <a key={tile.title} href={tile.to} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
              ) : (
                <Link key={tile.title} to={tile.to} className={cls}>{body}</Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Monthly program series */}
      <section aria-labelledby="program-series" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:flex lg:gap-8 lg:items-center">
        <div className="lg:flex-1 space-y-3">
          <p className={EYEBROW}>Monthly program series</p>
          <h2 id="program-series" className="text-3xl font-bold leading-tight">Second Thursday of the month, 7:00 PM</h2>
          <p className="font-sans text-charcoal/80 leading-relaxed max-w-md">
            A guest speaker on local and American history at the Carmichael House. Members free; guests $5 suggested donation.
          </p>
          <Link to="/news" className={`${TEXT_LINK} inline-block pt-2`}>See what’s scheduled <span aria-hidden="true">→</span></Link>
        </div>
        {series.length > 0 && (
          <ul className="mt-8 lg:mt-0 lg:flex-[2] grid grid-cols-1 sm:grid-cols-2 gap-6">
            {series.map(post => {
              const day = agendaDay(post.eventDate);
              return (
                <li key={post.id}>
                  <Link to={`/news/${post.slug}`} className="block h-full bg-white border border-tan-light rounded-xl overflow-hidden hover:shadow-md transition-shadow">
                    <span className="block aspect-video bg-tan/10">
                      {post.mainImage && <img src={post.mainImage} alt="" className="w-full h-full object-cover" />}
                    </span>
                    <span className="block p-5">
                      {day && <time dateTime={day.iso} className={`${EYEBROW} block mb-1`}>{day.long}</time>}
                      <span className="block text-lg font-bold leading-snug">{programTopic(post.title)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Join */}
      <section className="py-16 px-4 bg-charcoal text-white text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-4xl font-bold mb-4">Preserving Senoia’s <span className="italic text-tan-light">living</span> history</h2>
          <p className="text-lg font-sans text-cream/90 mb-8 leading-relaxed">
            Since 1976 the society has secured, preserved and promoted the history of this community. Membership is open to everyone.
          </p>
          <Link to="/support-sahs" className="inline-block bg-white text-charcoal px-10 py-4 rounded uppercase font-sans font-bold tracking-widest text-sm hover:bg-tan-light transition-colors">
            Become a member
          </Link>
        </div>
      </section>
    </div>
  );
}
