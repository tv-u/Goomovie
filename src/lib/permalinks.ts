import type {MediaItem} from '../types';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

/**
 * Generates canonical SEO-friendly permalink containing TMDB ID, title slug, and release year:
 * e.g. /movie/157336-interstellar-2014 or /tv/1396-breaking-bad-2008
 */
export function buildMediaPermalink(item: Pick<MediaItem, 'id' | 'slug' | 'title' | 'category' | 'year'>): string {
  const cleanSlug = slugify(item.slug || item.title) || 'title';
  const yearSuffix = item.year > 0 ? `-${item.year}` : '';
  return `/${item.category}/${item.id}-${cleanSlug}${yearSuffix}`;
}

/**
 * Resolves a route segment against canonical ID-slug-year, legacy slug, or plain TMDB ID.
 */
export function resolveMediaByPermalink(items: MediaItem[], segment: string): MediaItem | undefined {
  if (!segment) return undefined;
  const decoded = decodeURIComponent(segment).toLowerCase();

  // Exact match on numeric TMDB ID prefix: e.g. "157336-interstellar-2014"
  const idPrefix = decoded.match(/^(\d+)(?:-|$)/);
  if (idPrefix) {
    const byId = items.find((i) => i.id === idPrefix[1]);
    if (byId) return byId;
  }

  // Exact match on legacy slug or plain ID
  return items.find(
    (i) =>
      i.id === decoded ||
      i.slug.toLowerCase() === decoded ||
      `${i.slug.toLowerCase()}-${i.id}` === decoded,
  );
}
