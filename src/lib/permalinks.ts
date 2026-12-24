import type {MediaItem} from '../types';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function titleCaseWords(slugPart: string): string {
  return slugPart
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Generates canonical SEO-friendly permalink containing TMDB ID, title slug, and release year:
 * e.g. /movie/157336-interstellar-2014 or /tv/1396-breaking-bad-2008
 */
export function buildMediaPermalink(
  item: Pick<MediaItem, 'id' | 'slug' | 'title' | 'category' | 'year'>,
): string {
  const cleanSlug = slugify(item.slug || item.title) || 'title';
  const yearSuffix = item.year > 0 ? `-${item.year}` : '';
  return `/${item.category}/${item.id}-${cleanSlug}${yearSuffix}`;
}

/**
 * Resolves a route segment against canonical ID-slug-year, legacy slug, or plain TMDB ID.
 * When preferredCategory is supplied, matches the exact movie/tv/anime type first.
 */
export function resolveMediaByPermalink(
  items: MediaItem[],
  segment: string,
  preferredCategory?: 'movie' | 'tv' | 'anime',
): MediaItem | undefined {
  if (!segment) return undefined;
  const decoded = decodeURIComponent(segment).toLowerCase();

  // Exact match on numeric TMDB ID prefix: e.g. "157336-interstellar-2014"
  const idPrefix = decoded.match(/^(\d+)(?:-|$)/);
  if (idPrefix) {
    const id = idPrefix[1];
    if (preferredCategory) {
      const targetType: 'movie' | 'tv' = preferredCategory === 'movie' ? 'movie' : 'tv';
      const exactCategory = items.find((i) => i.id === id && i.category === preferredCategory);
      if (exactCategory) return exactCategory;
      const exactType = items.find((i) => i.id === id && i.mediaType === targetType);
      if (exactType) return exactType;
    }
    const byId = items.find((i) => i.id === id);
    if (byId) return byId;
  }

  // Exact match on legacy slug or plain ID
  if (preferredCategory) {
    const targetType: 'movie' | 'tv' = preferredCategory === 'movie' ? 'movie' : 'tv';
    const matchPreferred = items.find(
      (i) =>
        (i.category === preferredCategory || i.mediaType === targetType) &&
        (i.id === decoded ||
          i.slug.toLowerCase() === decoded ||
          `${i.slug.toLowerCase()}-${i.id}` === decoded),
    );
    if (matchPreferred) return matchPreferred;
  }

  return items.find(
    (i) =>
      i.id === decoded ||
      i.slug.toLowerCase() === decoded ||
      `${i.slug.toLowerCase()}-${i.id}` === decoded,
  );
}

/**
 * Parses a canonical TMDB permalink segment (e.g. "157336-interstellar-2014") into a
 * clean fallback MediaItem so unbundled sitemap URLs always render a real page and
 * can hydrate live metadata from /api/tmdb/details/:type/:id when available.
 */
export function parseMediaFromPermalink(
  category: 'movie' | 'tv' | 'anime',
  segment: string,
): MediaItem | undefined {
  if (!segment) return undefined;
  let decoded = '';
  try {
    decoded = decodeURIComponent(segment).trim().toLowerCase();
  } catch {
    decoded = segment.trim().toLowerCase();
  }

  const match = decoded.match(/^(\d+)(?:-(.*))?$/);
  if (!match) return undefined;

  const id = match[1];
  if (!id || id.length > 10 || Number(id) <= 0) return undefined;

  const remainder = (match[2] || '').replace(/^-+|-+$/g, '');
  let year = 0;
  let slugPart = remainder;

  const yearMatch = remainder.match(/^(.*?)-((?:19|20)\d{2})$/);
  if (yearMatch) {
    slugPart = yearMatch[1];
    year = Number(yearMatch[2]);
  } else if (/^(?:19|20)\d{2}$/.test(remainder)) {
    slugPart = '';
    year = Number(remainder);
  }

  const cleanSlug = slugify(slugPart) || 'title';
  const title = slugPart ? titleCaseWords(cleanSlug) : `TMDB Title #${id}`;
  const mediaType: 'movie' | 'tv' = category === 'movie' ? 'movie' : 'tv';

  return {
    id,
    slug: cleanSlug,
    title,
    mediaType,
    category,
    overview: `${title}${year > 0 ? ` (${year})` : ''} — TMDB ${id}. Open the player to watch or browse details, seasons, and similar titles on GOOGOO MOVIES.`,
    year,
    releaseDate: year > 0 ? `${year}-01-01` : '',
    rating: null,
    genres: category === 'anime' ? ['Animation'] : [],
    country: category === 'anime' ? 'JP' : 'US',
    language: category === 'anime' ? 'ja' : 'en',
    poster: '',
    backdrop: '',
    palette: ['#141F32', '#070B14'],
    source: 'tmdb',
  };
}

