import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.TMDB_API_KEY;
const BASE = 'https://api.themoviedb.org/3';
const OUT_DIR = path.resolve('public/data');
const PAGES_PER_FEED = Math.min(5, Math.max(1, Number(process.env.TMDB_SYNC_PAGES || 3)));

if (!API_KEY) {
  console.error('TMDB_API_KEY environment variable is required.');
  process.exit(1);
}

async function tmdbGet(endpoint, params = {}) {
  const url = new URL(`${BASE}${endpoint}`);
  url.searchParams.set('api_key', API_KEY);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), {headers: {Accept: 'application/json'}});
  if (!res.ok) {
    throw new Error(`TMDB ${endpoint} failed with status ${res.status}`);
  }
  return res.json();
}

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function normalize(raw, fallbackType) {
  const mediaType =
    raw.media_type === 'tv' || raw.media_type === 'movie' ? raw.media_type : fallbackType;
  const title = raw.title || raw.name || 'Untitled';
  const dateStr = raw.release_date || raw.first_air_date || '';
  const year = /^\d{4}/.test(dateStr) ? Number(dateStr.slice(0, 4)) : 0;
  const genreIds = Array.isArray(raw.genre_ids) ? raw.genre_ids : [];
  const isAnime =
    mediaType === 'tv' &&
    genreIds.includes(16) &&
    (raw.original_language === 'ja' || (raw.origin_country || []).includes('JP'));
  const category = isAnime ? 'anime' : mediaType;
  const cleanSlug = slugify(title) || 'title';
  const canonicalSlug = year > 0 ? `${raw.id}-${cleanSlug}-${year}` : `${raw.id}-${cleanSlug}`;

  const langCode = String(raw.original_language || 'en').toLowerCase();
  const audioTags =
    langCode === 'hi'
      ? ['Hindi']
      : langCode === 'ja'
        ? ['Japanese', 'English']
        : langCode === 'ko'
          ? ['Korean', 'English']
          : ['English'];

  return {
    id: String(raw.id),
    slug: cleanSlug,
    canonicalSlug,
    permalink: `/${category}/${canonicalSlug}`,
    title,
    mediaType,
    category,
    overview: raw.overview || '',
    releaseDate: dateStr,
    year,
    rating: typeof raw.vote_average === 'number' ? Number(raw.vote_average.toFixed(1)) : null,
    genreIds,
    country:
      Array.isArray(raw.origin_country) && raw.origin_country[0]
        ? raw.origin_country[0].toUpperCase()
        : langCode.toUpperCase(),
    audioTags,
    poster: raw.poster_path ? `https://image.tmdb.org/t/p/w500${raw.poster_path}` : '',
    backdrop: raw.backdrop_path ? `https://image.tmdb.org/t/p/w1280${raw.backdrop_path}` : '',
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

function dedupe(items) {
  const map = new Map();
  for (const item of items) {
    map.set(`${item.mediaType}:${item.id}`, item);
  }
  return Array.from(map.values());
}

async function fetchPaged(endpoint, params, fallbackType) {
  const out = [];
  for (let page = 1; page <= PAGES_PER_FEED; page += 1) {
    const data = await tmdbGet(endpoint, {...params, page: String(page)});
    for (const row of data.results || []) {
      out.push(normalize(row, fallbackType));
    }
  }
  return out;
}

async function main() {
  fs.mkdirSync(OUT_DIR, {recursive: true});

  const [
    popularMovies,
    topMovies,
    popularTv,
    topTv,
    animeTv,
    trending,
    movieGenres,
    tvGenres,
  ] = await Promise.all([
    fetchPaged('/movie/popular', {language: 'en-US'}, 'movie'),
    fetchPaged('/movie/top_rated', {language: 'en-US'}, 'movie'),
    fetchPaged('/tv/popular', {language: 'en-US'}, 'tv'),
    fetchPaged('/tv/top_rated', {language: 'en-US'}, 'tv'),
    fetchPaged(
      '/discover/tv',
      {language: 'en-US', with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc'},
      'tv',
    ),
    tmdbGet('/trending/all/week', {language: 'en-US'}),
    tmdbGet('/genre/movie/list', {language: 'en-US'}),
    tmdbGet('/genre/tv/list', {language: 'en-US'}),
  ]);

  const movieItems = dedupe([...popularMovies, ...topMovies]);
  const allTv = dedupe([...popularTv, ...topTv, ...animeTv]);
  const tvItems = allTv.filter((i) => i.category === 'tv');
  const animeItems = allTv.filter((i) => i.category === 'anime');
  const trendingItems = dedupe(
    (trending.results || [])
      .filter((i) => i.media_type === 'movie' || i.media_type === 'tv')
      .map((i) => normalize(i, i.media_type)),
  );
  const latestItems = dedupe([...movieItems, ...allTv])
    .sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)))
    .slice(0, 60);

  const searchIndex = dedupe([...movieItems, ...allTv]).map((i) => ({
    id: i.id,
    slug: i.canonicalSlug,
    permalink: i.permalink,
    title: i.title,
    mediaType: i.mediaType,
    category: i.category,
    year: i.year,
    audioTags: i.audioTags,
  }));

  fs.writeFileSync(path.join(OUT_DIR, 'movies.json'), JSON.stringify(movieItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'tv.json'), JSON.stringify(tvItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'anime.json'), JSON.stringify(animeItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'trending.json'), JSON.stringify(trendingItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'latest.json'), JSON.stringify(latestItems, null, 2));
  fs.writeFileSync(
    path.join(OUT_DIR, 'genres.json'),
    JSON.stringify({movie: movieGenres.genres || [], tv: tvGenres.genres || []}, null, 2),
  );
  fs.writeFileSync(path.join(OUT_DIR, 'search-index.json'), JSON.stringify(searchIndex, null, 2));
  fs.writeFileSync(
    path.join(OUT_DIR, 'home.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        trending: trendingItems.slice(0, 18),
        popularMovies: popularMovies.slice(0, 18),
        nowPlaying: latestItems.filter((i) => i.mediaType === 'movie').slice(0, 18),
        upcoming: latestItems.filter((i) => i.mediaType === 'movie').slice(0, 18),
        popularTv: popularTv.slice(0, 18),
        topMovies: topMovies.slice(0, 18),
        topTv: topTv.slice(0, 18),
        hollywood: movieItems.filter((i) => i.country === 'US').slice(0, 18),
        bollywood: movieItems.filter((i) => i.audioTags?.includes('Hindi')).slice(0, 18),
        indian: movieItems.filter((i) => i.country === 'IN').slice(0, 18),
        anime: animeItems.slice(0, 18),
        kdrama: allTv.filter((i) => i.country === 'KR').slice(0, 18),
      },
      null,
      2,
    ),
  );
  console.log(
    `Synced ${movieItems.length} movies, ${tvItems.length} TV shows, ${animeItems.length} anime, ${trendingItems.length} trending + home.json.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
