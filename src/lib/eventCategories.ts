/**
 * The kinds of event the society runs. Stored on a post as `category` (the id);
 * shown to visitors as a small tag and as filters on the Events page.
 *
 * `category` is optional and most existing posts have none. Until someone tags
 * them in the editor, the monthly lecture series is still recognised by its
 * title convention ("January 2027 Program: …"), so it keeps its tag and its
 * place in Home's series band. An explicit category always wins.
 */
export const EVENT_CATEGORIES = [
  { id: 'program', label: 'Monthly program' },
  { id: 'family', label: 'Family' },
  { id: 'fundraiser', label: 'Fundraiser' },
  { id: 'community', label: 'Community' },
  { id: 'members', label: 'Members' },
] as const;

export type EventCategoryId = (typeof EVENT_CATEGORIES)[number]['id'];

interface Categorised {
  category?: unknown;
  title?: string;
}

const isCategoryId = (value: unknown): value is EventCategoryId =>
  EVENT_CATEGORIES.some(c => c.id === value);

/** The post's category: the stored one when valid, else inferred for programs, else null. */
export function categoryOf(post: Categorised): EventCategoryId | null {
  if (isCategoryId(post.category)) return post.category;
  return /\bprogram\b/i.test(post.title ?? '') ? 'program' : null;
}

export function categoryLabel(post: Categorised): string | null {
  const id = categoryOf(post);
  return id ? EVENT_CATEGORIES.find(c => c.id === id)!.label : null;
}

/** The categories that occur in a list, in the canonical order — the filter chips to offer. */
export function categoriesPresent(posts: Categorised[]): { id: EventCategoryId; label: string }[] {
  const seen = new Set(posts.map(categoryOf));
  return EVENT_CATEGORIES.filter(c => seen.has(c.id));
}
