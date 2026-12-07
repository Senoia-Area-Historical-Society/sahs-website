import { format } from 'date-fns';
import { toDate } from './firestoreDates';

/**
 * "Christmas Party, Thu Dec 10" — the one-line teaser in the VisitBar.
 * Returns null when the post has no usable date, so the bar shows nothing
 * rather than a title with a hole in it.
 */
export function nextEventLabel(post: { title?: string; eventDate?: unknown } | null | undefined): string | null {
  if (!post?.title) return null;
  const day = toDate(post.eventDate);
  if (!day) return null;
  return `${post.title}, ${format(day, 'EEE MMM d')}`;
}
