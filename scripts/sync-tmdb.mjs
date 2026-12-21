import fs from 'node:fs';
import path from 'node:path';

const API_KEY = (process.env.TMDB_API_KEY || '').trim();
const BASE = 'https://api.themoviedb.org/3';
const OUT_DIR = path.resolve('public/data');
const PAGES_PER_FEED = Math.min(5, Math.max(1, Number(process.env.TMDB_SYNC_PAGES || 3)));
const TODAY = new Date().toISOString().slice(0, 10);

const FALLBACK_GENRES = {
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

function readJsonArray(file) {
  try {
    const p = path.join(OUT_DIR, file);
    if (!fs.existsSync(p)) return [];
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function buildCanonicalPermalink(item) {
  const clean = slugify(item.slug || item.title) || 'title';
  const yearSuffix = item.year > 0 ? `-${item.year}` : '';
  return `/${item.category}/${item.id}-${clean}${yearSuffix}`;
}

function buildCanonicalSlug(item) {
  const clean = slugify(item.slug || item.title) || 'title';
  return item.year > 0 ? `${item.id}-${clean}-${item.year}` : `${item.id}-${clean}`;
}

function dedupe(items) {
  const map = new Map();
  for (const item of items) {
    if (!item || !item.id || !item.title) continue;
    const key = `${item.mediaType}:${item.id}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else {
      // Preserve real posters/backdrops/genres/overview/seasons when merging
      map.set(key, {
        ...existing,
        ...item,
        poster: item.poster || existing.poster || '',
        backdrop: item.backdrop || existing.backdrop || '',
        overview: item.overview || existing.overview || '',
        genres:
          Array.isArray(item.genres) && item.genres.length > 0
            ? item.genres
            : Array.isArray(existing.genres)
              ? existing.genres
              : [],
        audioTags:
          Array.isArray(item.audioTags) && item.audioTags.length > 0
            ? item.audioTags
            : Array.isArray(existing.audioTags)
              ? existing.audioTags
              : ['English'],
        seasons: item.seasons || existing.seasons,
        runtimeMinutes: item.runtimeMinutes || existing.runtimeMinutes,
        directorOrCreator: item.directorOrCreator || existing.directorOrCreator,
      });
    }
  }
  return Array.from(map.values());
}

async function tmdbGet(endpoint, params = {}) {
  const url = new URL(`${BASE}${endpoint}`);
  url.searchParams.set('api_key', API_KEY);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), {
    headers: {Accept: 'application/json'},
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`TMDB ${endpoint} failed with status ${res.status}`);
  }
  return res.json();
}

function normalizeTmdb(raw, fallbackType, genreMap) {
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
  const langCode = String(raw.original_language || 'en').toLowerCase();
  const audioTags =
    langCode === 'hi'
      ? ['Hindi']
      : langCode === 'ja'
        ? ['Japanese', 'English']
        : langCode === 'ko'
          ? ['Korean', 'English']
          : langCode === 'te' || langCode === 'ta' || langCode === 'ml'
            ? ['Hindi', 'English', 'Multi-Audio']
            : ['English'];

  const base = {
    id: String(raw.id),
    slug: cleanSlug,
    title,
    mediaType,
    category,
    overview: raw.overview || '',
    releaseDate: dateStr,
    year,
    rating: typeof raw.vote_average === 'number' && raw.vote_average > 0 ? Number(raw.vote_average.toFixed(1)) : null,
    genreIds,
    genres: genreIds.map((g) => genreMap[g] || FALLBACK_GENRES[g]).filter(Boolean),
    country:
      Array.isArray(raw.origin_country) && raw.origin_country[0]
        ? raw.origin_country[0].toUpperCase()
        : langCode.toUpperCase(),
    language: langCode.toUpperCase(),
    audioTags,
    poster: raw.poster_path ? `https://image.tmdb.org/t/p/w500${raw.poster_path}` : '',
    backdrop: raw.backdrop_path ? `https://image.tmdb.org/t/p/w1280${raw.backdrop_path}` : '',
    palette: ['#141F32', '#070B14'],
    source: 'tmdb',
    updatedAt: TODAY,
  };

  return {
    ...base,
    canonicalSlug: buildCanonicalSlug(base),
    permalink: buildCanonicalPermalink(base),
  };
}

function normalizeExisting(raw) {
  const mediaType = raw.mediaType === 'tv' ? 'tv' : 'movie';
  const category =
    raw.category === 'anime' ? 'anime' : raw.category === 'tv' ? 'tv' : mediaType;
  const year = Number(raw.year) || 0;
  const base = {
    ...raw,
    id: String(raw.id),
    slug: slugify(raw.slug || raw.title) || 'title',
    mediaType,
    category,
    year,
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    language: raw.language || raw.country || 'EN',
    audioTags: Array.isArray(raw.audioTags) && raw.audioTags.length > 0 ? raw.audioTags : ['English'],
    poster: typeof raw.poster === 'string' && /^https?:\/\//.test(raw.poster) ? raw.poster : '',
    backdrop:
      typeof raw.backdrop === 'string' && /^https?:\/\//.test(raw.backdrop) ? raw.backdrop : '',
    updatedAt: raw.updatedAt || TODAY,
  };
  return {
    ...base,
    canonicalSlug: buildCanonicalSlug(base),
    permalink: buildCanonicalPermalink(base),
  };
}

async function fetchPaged(endpoint, params, fallbackType, genreMap) {
  const out = [];
  for (let page = 1; page <= PAGES_PER_FEED; page += 1) {
    try {
      const data = await tmdbGet(endpoint, {...params, page: String(page)});
      for (const row of data.results || []) {
        out.push(normalizeTmdb(row, fallbackType, genreMap));
      }
    } catch (err) {
      console.warn(`Skipping ${endpoint} page ${page}: ${err.message}`);
    }
  }
  return out;
}

async function enrichMissingPosterViaCinemeta(item) {
  if (item.poster && /^https?:\/\//.test(item.poster)) return item;
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ct = item.mediaType === 'tv' ? 'series' : 'movie';
  try {
    const res = await fetch(
      `https://v3-cinemeta.strem.io/catalog/${ct}/top/search=${encodeURIComponent(item.title)}.json`,
      {signal: AbortSignal.timeout(7000)},
    );
    if (!res.ok) return item;
    const data = await res.json();
    for (const meta of data.metas || []) {
      const yMatch = String(meta.releaseInfo || meta.year || '').match(/(\d{4})/);
      const my = yMatch ? Number(yMatch[1]) : 0;
      const yearOk = !item.year || !my || Math.abs(my - item.year) <= 1;
      const titleOk =
        norm(meta.name) === norm(item.title) ||
        norm(meta.name).includes(norm(item.title)) ||
        norm(item.title).includes(norm(meta.name));
      if (titleOk && yearOk && meta.imdb_id) {
        const poster = `https://images.metahub.space/poster/medium/${meta.imdb_id}/img`;
        const backdrop = `https://images.metahub.space/background/medium/${meta.imdb_id}/img`;
        const check = await fetch(poster, {method: 'HEAD', signal: AbortSignal.timeout(5000)}).catch(
          () => null,
        );
        if (check?.ok) {
          return {
            ...item,
            poster,
            backdrop: item.backdrop || backdrop,
          };
        }
      }
    }
  } catch {
    // Keep existing record untouched
  }
  return item;
}

function writeCatalogFiles({
  movieItems,
  tvItems,
  animeItems,
  trendingItems,
  popularMovies,
  nowPlayingMovies,
  upcomingMovies,
  popularTv,
  topMovies,
  topTv,
  hollywood,
  bollywood,
  indian,
  kdrama,
  movieGenres,
  tvGenres,
}) {
  const allCombined = dedupe([...movieItems, ...tvItems, ...animeItems]);
  const latestItems = [...allCombined]
    .sort((a, b) => String(b.releaseDate || b.year).localeCompare(String(a.releaseDate || a.year)))
    .slice(0, 80);

  const searchIndex = allCombined.map((i) => ({
    id: i.id,
    slug: i.canonicalSlug,
    permalink: i.permalink,
    title: i.title,
    mediaType: i.mediaType,
    category: i.category,
    year: i.year,
    audioTags: i.audioTags,
    poster: i.poster || '',
  }));

  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(path.join(OUT_DIR, 'movies.json'), JSON.stringify(movieItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'tv.json'), JSON.stringify(tvItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'anime.json'), JSON.stringify(animeItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'trending.json'), JSON.stringify(trendingItems, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'latest.json'), JSON.stringify(latestItems, null, 2));
  if (movieGenres || tvGenres) {
    fs.writeFileSync(
      path.join(OUT_DIR, 'genres.json'),
      JSON.stringify({movie: movieGenres || [], tv: tvGenres || []}, null, 2),
    );
  }
  fs.writeFileSync(path.join(OUT_DIR, 'search-index.json'), JSON.stringify(searchIndex, null, 2));
  fs.writeFileSync(
    path.join(OUT_DIR, 'home.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        trending: trendingItems.slice(0, 18),
        popularMovies: popularMovies.slice(0, 18),
        nowPlaying: nowPlayingMovies.slice(0, 18),
        upcoming: upcomingMovies.slice(0, 18),
        popularTv: popularTv.slice(0, 18),
        topMovies: topMovies.slice(0, 18),
        topTv: topTv.slice(0, 18),
        hollywood: hollywood.slice(0, 18),
        bollywood: bollywood.slice(0, 18),
        indian: indian.slice(0, 18),
        anime: animeItems.slice(0, 18),
        kdrama: kdrama.slice(0, 18),
      },
      null,
      2,
    ),
  );

  const withPoster = allCombined.filter((i) => /^https?:\/\//.test(i.poster || '')).length;
  console.log(
    `Catalog synced: ${movieItems.length} movies, ${tvItems.length} TV, ${animeItems.length} anime (${withPoster}/${allCombined.length} with verified posters).`,
  );
}

async function main() {
  fs.mkdirSync(OUT_DIR, {recursive: true});

  const existingMovies = readJsonArray('movies.json').map(normalizeExisting);
  const existingTv = readJsonArray('tv.json').map(normalizeExisting);
  const existingAnime = readJsonArray('anime.json').map(normalizeExisting);

  if (!API_KEY) {
    console.log(
      'TMDB_API_KEY not set — preserving existing catalog, verifying missing posters, normalizing permalinks, and rebuilding feeds.',
    );
    const allExisting = dedupe([...existingMovies, ...existingTv, ...existingAnime]);
    const enriched = [];
    for (let i = 0; i < allExisting.length; i += 6) {
      const batch = await Promise.all(allExisting.slice(i, i + 6).map(enrichMissingPosterViaCinemeta));
      enriched.push(...batch);
    }
    const movies = enriched.filter((i) => i.category === 'movie');
    const tv = enriched.filter((i) => i.category === 'tv');
    const anime = enriched.filter((i) => i.category === 'anime');
    const byRating = (arr) => [...arr].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    const byNewest = (arr) =>
      [...arr].sort((a, b) =>
        String(b.releaseDate || b.year).localeCompare(String(a.releaseDate || a.year)),
      );

    writeCatalogFiles({
      movieItems: movies,
      tvItems: tv,
      animeItems: anime,
      trendingItems: byNewest(enriched).slice(0, 24),
      popularMovies: byRating(movies),
      nowPlayingMovies: byNewest(movies),
      upcomingMovies: byNewest(movies),
      popularTv: byRating(tv),
      topMovies: byRating(movies),
      topTv: byRating(tv),
      hollywood: movies.filter((i) => i.country === 'US'),
      bollywood: movies.filter((i) => i.country === 'IN' && i.language === 'HI'),
      indian: movies.filter((i) => i.country === 'IN'),
      kdrama: enriched.filter((i) => i.country === 'KR' || i.language === 'KO'),
    });
    return;
  }

  // Live TMDB full catalog sync
  const [movieGenresRes, tvGenresRes] = await Promise.all([
    tmdbGet('/genre/movie/list', {language: 'en-US'}).catch(() => ({genres: []})),
    tmdbGet('/genre/tv/list', {language: 'en-US'}).catch(() => ({genres: []})),
  ]);

  const genreMap = {...FALLBACK_GENRES};
  for (const g of [...(movieGenresRes.genres || []), ...(tvGenresRes.genres || [])]) {
    if (g && typeof g.id === 'number' && g.name) {
      genreMap[g.id] = g.name;
    }
  }

  const [
    popularMovies,
    nowPlayingMovies,
    upcomingMovies,
    topMovies,
    popularTv,
    onAirTv,
    topTv,
    hollywoodMovies,
    bollywoodMovies,
    indianMovies,
    animeTv,
    kdramaTv,
    trendingWeek,
    trendingDay,
  ] = await Promise.all([
    fetchPaged('/movie/popular', {language: 'en-US'}, 'movie', genreMap),
    fetchPaged('/movie/now_playing', {language: 'en-US'}, 'movie', genreMap),
    fetchPaged('/movie/upcoming', {language: 'en-US'}, 'movie', genreMap),
    fetchPaged('/movie/top_rated', {language: 'en-US'}, 'movie', genreMap),
    fetchPaged('/tv/popular', {language: 'en-US'}, 'tv', genreMap),
    fetchPaged('/tv/on_the_air', {language: 'en-US'}, 'tv', genreMap),
    fetchPaged('/tv/top_rated', {language: 'en-US'}, 'tv', genreMap),
    fetchPaged('/discover/movie', {language: 'en-US', with_origin_country: 'US', sort_by: 'popularity.desc'}, 'movie', genreMap),
    fetchPaged('/discover/movie', {language: 'en-US', with_original_language: 'hi', sort_by: 'popularity.desc'}, 'movie', genreMap),
    fetchPaged('/discover/movie', {language: 'en-US', with_origin_country: 'IN', sort_by: 'popularity.desc'}, 'movie', genreMap),
    fetchPaged('/discover/tv', {language: 'en-US', with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc'}, 'tv', genreMap),
    fetchPaged('/discover/tv', {language: 'en-US', with_original_language: 'ko', sort_by: 'popularity.desc'}, 'tv', genreMap),
    tmdbGet('/trending/all/week', {language: 'en-US'}).catch(() => ({results: []})),
    tmdbGet('/trending/all/day', {language: 'en-US'}).catch(() => ({results: []})),
  ]);

  const liveTrending = dedupe(
    [...(trendingDay.results || []), ...(trendingWeek.results || [])]
      .filter((i) => i.media_type === 'movie' || i.media_type === 'tv')
      .map((i) => normalizeTmdb(i, i.media_type, genreMap)),
  );

  // Merge live TMDB results with existing catalog so zero curated entries or posters are lost
  const mergedMovies = dedupe([
    ...existingMovies,
    ...popularMovies,
    ...nowPlayingMovies,
    ...upcomingMovies,
    ...topMovies,
    ...hollywoodMovies,
    ...bollywoodMovies,
    ...indianMovies,
    ...liveTrending.filter((i) => i.mediaType === 'movie'),
  ]).filter((i) => i.category === 'movie');

  const mergedAllTv = dedupe([
    ...existingTv,
    ...existingAnime,
    ...popularTv,
    ...onAirTv,
    ...topTv,
    ...animeTv,
    ...kdramaTv,
    ...liveTrending.filter((i) => i.mediaType === 'tv'),
  ]);

  const mergedTv = mergedAllTv.filter((i) => i.category === 'tv');
  const mergedAnime = dedupe([
    ...existingAnime,
    ...mergedAllTv.filter((i) => i.category === 'anime'),
  ]);

  writeCatalogFiles({
    movieItems: mergedMovies,
    tvItems: mergedTv,
    animeItems: mergedAnime,
    trendingItems: liveTrending.length > 0 ? liveTrending : popularMovies.slice(0, 18),
    popularMovies,
    nowPlayingMovies,
    upcomingMovies,
    popularTv,
    topMovies,
    topTv,
    hollywood: hollywoodMovies,
    bollywood: bollywoodMovies,
    indian: indianMovies,
    kdrama: kdramaTv,
    movieGenres: movieGenresRes.genres || [],
    tvGenres: tvGenresRes.genres || [],
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
