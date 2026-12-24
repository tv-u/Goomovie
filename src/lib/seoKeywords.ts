import type {MediaItem} from '../types';

const LANGUAGE_NAME_MAP: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  te: 'Telugu',
  ta: 'Tamil',
  ml: 'Malayalam',
  kn: 'Kannada',
  bn: 'Bengali',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  bho: 'Bhojpuri',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  tr: 'Turkish',
  ar: 'Arabic',
  th: 'Thai',
  id: 'Indonesian',
  fa: 'Persian',
  ur: 'Urdu',
};

const INDUSTRY_HINT_BY_LANG: Record<string, string> = {
  hi: 'Bollywood Hindi',
  te: 'Tollywood Telugu',
  ta: 'Kollywood Tamil',
  kn: 'Sandalwood Kannada',
  ml: 'Mollywood Malayalam',
  bn: 'Bengali Cinema',
  mr: 'Marathi Cinema',
  pa: 'Punjabi Cinema',
  gu: 'Gujarati Cinema',
  ja: 'Japanese Anime & Cinema',
  ko: 'Korean K-Drama & K-Movies',
  tr: 'Turkish Cinema',
  es: 'Spanish Cinema',
  fr: 'French Cinema',
  en: 'Hollywood',
};

/**
 * Builds unique, metadata-grounded low-competition & long-tail SEO keywords
 * for every movie, TV series, and anime page (zero fake or stuffed claims).
 */
export function buildMediaLongTailKeywords(item: MediaItem): string[] {
  const title = item.title.trim();
  const year = item.year > 0 ? String(item.year) : '';
  const langCode = (item.language || 'en').toLowerCase();
  const langName = LANGUAGE_NAME_MAP[langCode] || langCode.toUpperCase();
  const industryHint = INDUSTRY_HINT_BY_LANG[langCode] || `${item.country || 'World'} Cinema`;
  const kindWord =
    item.category === 'anime'
      ? 'anime'
      : item.mediaType === 'tv'
        ? 'web series TV show'
        : 'movie';
  const topGenres = item.genres.slice(0, 3);
  const genrePhrase = topGenres.join(' ');

  const raw = [
    `${title} ${year} TMDB ${item.id}`.replace(/\s+/g, ' ').trim(),
    `${title} ${year} ${kindWord} synopsis cast runtime guide`.replace(/\s+/g, ' ').trim(),
    `${title} ${langName} ${item.mediaType === 'tv' ? 'season episode list' : 'release date rating'}`.trim(),
    genrePhrase ? `${title} ${genrePhrase} ${kindWord}`.trim() : '',
    topGenres[0] ? `best ${langName} ${topGenres[0].toLowerCase()} ${item.category} ${year}`.trim() : '',
    `${industryHint} ${year} ${item.category} catalog`.replace(/\s+/g, ' ').trim(),
    `${title} where to watch metadata GOOGOO MOVIES`.trim(),
    ...(item.audioTags || []).slice(0, 3).map((tag) => `${title} ${tag} audio details`),
  ];

  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const kw of raw) {
    const clean = kw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
  }
  return deduped;
}

export function formatKeywordsMeta(item: MediaItem): string {
  return buildMediaLongTailKeywords(item).join(', ');
}
