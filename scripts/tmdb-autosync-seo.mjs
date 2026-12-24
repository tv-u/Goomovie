import fs from 'node:fs';
import path from 'node:path';
import {getTmdbKeys, tmdbGetJson} from './tmdb-client.mjs';

const root = process.cwd();
const SITE_URL = (process.env.SITE_URL || 'https://goomovie.pages.dev').replace(/\/+$/, '');
const keys = getTmdbKeys();
const PAGES_PER_FEED = Math.min(20, Math.max(1, Number(process.env.TMDB_SYNC_PAGES || 5)));

const GENRE_MAP = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
};

const LANG_LABELS = {
  en: 'English', hi: 'Hindi', te: 'Telugu', ta: 'Tamil', ml: 'Malayalam', kn: 'Kannada',
  bn: 'Bengali', mr: 'Marathi', pa: 'Punjabi', gu: 'Gujarati', ja: 'Japanese', ko: 'Korean',
  zh: 'Chinese', es: 'Spanish', fr: 'French', de: 'German', tr: 'Turkish', it: 'Italian',
};

function buildLongTailKeywords({title, year, tmdbId, category, mediaType, genres, language, country}) {
  const yr = year ? String(year) : '';
  const langName = LANG_LABELS[language] || String(language || 'en').toUpperCase();
  const kindWord = category === 'anime' ? 'anime' : mediaType === 'tv' ? 'web series TV show' : 'movie';
  const topGenres = Array.isArray(genres) ? genres.slice(0, 3) : [];
  const raw = [
    `${title} ${yr} TMDB ${tmdbId}`.replace(/\s+/g, ' ').trim(),
    `${title} ${yr} ${kindWord} synopsis cast guide`.replace(/\s+/g, ' ').trim(),
    `${title} ${langName} ${mediaType === 'tv' ? 'episode list' : 'release date rating'}`.trim(),
    topGenres[0] ? `best ${langName} ${topGenres[0].toLowerCase()} ${category} ${yr}`.replace(/\s+/g, ' ').trim() : '',
    `${country || 'World'} ${category} ${yr} catalog`.replace(/\s+/g, ' ').trim(),
  ].filter(Boolean);
  return [...new Set(raw)];
}

const slugify = (s) =>
  String(s || 'item')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'item';

async function pull(endpoint, extraParams = {}, pages = PAGES_PER_FEED) {
  if (keys.length === 0) return [];
  const rows = [];
  for (let p = 1; p <= pages; p += 1) {
    try {
      const json = await tmdbGetJson(endpoint, {
        ...extraParams,
        page: String(p),
        language: 'en-US',
      });
      if (!Array.isArray(json.results) || json.results.length === 0) break;
      rows.push(...json.results);
      if (json.total_pages && p >= Number(json.total_pages)) break;
    } catch (err) {
      console.warn(`Skipping ${endpoint} page ${p}: ${err.message}`);
      break;
    }
  }
  return rows;
}

const map = new Map();
const catalogFile = path.join(root, 'public/data/tmdb-catalog.json');
fs.mkdirSync(path.dirname(catalogFile), {recursive: true});

if (fs.existsSync(catalogFile)) {
  try {
    const old = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
    for (const it of Array.isArray(old) ? old : old?.items || []) {
      const kind = it.media_type === 'tv' || it.mediaType === 'tv' ? 'tv' : 'movie';
      const numId = String(it.tmdb_id || it.id || '').replace(/^(movie|tv|anime)-/i, '');
      if (/^\d+$/.test(numId)) map.set(`${kind}-${numId}`, it);
    }
  } catch {
    // start fresh if unreadable
  }
}

const FEEDS = [
  ['/trending/movie/week', 'movie', {}, PAGES_PER_FEED],
  ['/movie/popular', 'movie', {}, PAGES_PER_FEED],
  ['/movie/top_rated', 'movie', {}, PAGES_PER_FEED],
  ['/movie/now_playing', 'movie', {}, Math.min(3, PAGES_PER_FEED)],
  ['/movie/upcoming', 'movie', {}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'hi', sort_by: 'popularity.desc'}, PAGES_PER_FEED],
  ['/discover/movie', 'movie', {with_original_language: 'te', sort_by: 'popularity.desc'}, Math.min(4, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'ta', sort_by: 'popularity.desc'}, Math.min(4, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'ml', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'kn', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'pa', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'mr', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'bn', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'gu', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'ko', sort_by: 'popularity.desc'}, Math.min(4, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'ja', sort_by: 'popularity.desc'}, Math.min(4, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'zh', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'th', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'id', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'tl', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'fr', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'es', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'de', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'it', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'ru', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'tr', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'ar', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_original_language: 'fa', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_origin_country: 'PK', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_origin_country: 'BD', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/movie', 'movie', {with_origin_country: 'NG', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/trending/tv/week', 'tv', {}, PAGES_PER_FEED],
  ['/tv/popular', 'tv', {}, PAGES_PER_FEED],
  ['/tv/top_rated', 'tv', {}, PAGES_PER_FEED],
  ['/tv/airing_today', 'tv', {}, Math.min(3, PAGES_PER_FEED)],
  ['/tv/on_the_air', 'tv', {}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/tv', 'tv', {with_original_language: 'ko', sort_by: 'popularity.desc'}, Math.min(4, PAGES_PER_FEED)],
  ['/discover/tv', 'tv', {with_original_language: 'hi', sort_by: 'popularity.desc'}, Math.min(3, PAGES_PER_FEED)],
  ['/discover/tv', 'tv', {with_original_language: 'tr', sort_by: 'popularity.desc'}, Math.min(2, PAGES_PER_FEED)],
  ['/discover/tv', 'tv', {with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc'}, PAGES_PER_FEED],
];

for (const [ep, kind, extra, pages] of FEEDS) {
  for (const r of await pull(ep, extra, pages)) {
    const title = r.title || r.name;
    if (!r.id || !title) continue;
    const year = (r.release_date || r.first_air_date || '').slice(0, 4);
    const cleanSlug = slugify(title);
    const yearSuffix = year ? `-${year}` : '';
    const genreIds = Array.isArray(r.genre_ids) ? r.genre_ids : [];
    const isAnime =
      kind === 'tv' &&
      genreIds.includes(16) &&
      (r.original_language === 'ja' ||
        (Array.isArray(r.origin_country) && r.origin_country.includes('JP')));
    const category = isAnime ? 'anime' : kind;
    const permalink = `/${category}/${r.id}-${cleanSlug}${yearSuffix}`;
    const country =
      Array.isArray(r.origin_country) && r.origin_country[0]
        ? String(r.origin_country[0]).toUpperCase()
        : String(extra.with_origin_country || r.original_language || 'US').toUpperCase();
    const language = String(r.original_language || 'en').toLowerCase();
    const genres = genreIds.map((g) => GENRE_MAP[g]).filter(Boolean);
    const seoKeywords = buildLongTailKeywords({
      title,
      year,
      tmdbId: r.id,
      category,
      mediaType: kind,
      genres,
      language,
      country,
    });

    map.set(`${kind}-${r.id}`, {
      id: `${kind}-${r.id}`,
      tmdb_id: r.id,
      media_type: kind,
      category,
      title,
      slug: cleanSlug,
      permalink,
      canonical: `${SITE_URL}${permalink}`,
      year,
      overview: r.overview || '',
      genres,
      seoKeywords,
      country,
      language,
      popularity: Number(r.popularity || 0),
      vote_average: Number(r.vote_average || 0),
      poster_path: r.poster_path || null,
      backdrop_path: r.backdrop_path || null,
      poster: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : '',
      backdrop: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : '',
    });
  }
}

const items = [...map.values()].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
fs.writeFileSync(
  catalogFile,
  JSON.stringify({updated_at: new Date().toISOString(), total: items.length, items}, null, 2),
);

console.log(
  `Synced tmdb-catalog.json: ${items.length} items (max ${PAGES_PER_FEED} pages/feed) | TMDB keys configured: ${keys.length}`,
);
