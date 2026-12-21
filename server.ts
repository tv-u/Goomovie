import 'dotenv/config';
import {GoogleGenAI} from '@google/genai';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TMDB_BASE = 'https://api.themoviedb.org/3';
const ALLOWED_TYPES = new Set(['movie', 'tv']);

function getTmdbKeys(): string[] {
  const candidates = [
    process.env.TMDB_API_KEY,
    process.env.TMDB_API_KEY_2,
    process.env.TMDB_API_KEY_BACKUP,
  ];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const raw of candidates) {
    const k = String(raw || '').trim();
    if (k && !seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }
  return keys;
}

function getTmdbKey(): string {
  return getTmdbKeys()[0] || '';
}

const tmdbKeyCooldown = new Map<number, number>();
let preferredTmdbKeyIndex = 0;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

function isValidPositiveInt(val: string): boolean {
  return /^\d{1,9}$/.test(val) && Number(val) > 0;
}

function safeSlug(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

interface TmdbRawItem {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  genre_ids?: number[];
  original_language?: string;
  origin_country?: string[];
  media_type?: string;
}

const GENRE_MAP: Record<number, string> = {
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

function mapTmdbItem(raw: TmdbRawItem, fallbackType: 'movie' | 'tv') {
  const mediaType =
    raw.media_type === 'tv' || raw.media_type === 'movie'
      ? raw.media_type
      : fallbackType;
  const title = raw.title || raw.name || 'Untitled';
  const dateStr = raw.release_date || raw.first_air_date || '';
  const year = /^\d{4}/.test(dateStr) ? Number(dateStr.slice(0, 4)) : 0;
  const genreIds = Array.isArray(raw.genre_ids) ? raw.genre_ids : [];
  const isAnime =
    mediaType === 'tv' &&
    genreIds.includes(16) &&
    (raw.original_language === 'ja' ||
      (Array.isArray(raw.origin_country) && raw.origin_country.includes('JP')));
  const category = isAnime ? 'anime' : mediaType;
  const slug = safeSlug(title);
  const poster =
    typeof raw.poster_path === 'string' && raw.poster_path.startsWith('/')
      ? `https://image.tmdb.org/t/p/w500${raw.poster_path}`
      : '';
  const backdrop =
    typeof raw.backdrop_path === 'string' && raw.backdrop_path.startsWith('/')
      ? `https://image.tmdb.org/t/p/w1280${raw.backdrop_path}`
      : '';

  const langCode = (raw.original_language || 'en').toLowerCase();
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
    slug,
    title,
    mediaType,
    category,
    overview: raw.overview || 'No synopsis available from TMDB.',
    year,
    releaseDate: dateStr,
    rating: typeof raw.vote_average === 'number' ? Number(raw.vote_average.toFixed(1)) : null,
    genres: genreIds.map((g) => GENRE_MAP[g]).filter(Boolean),
    country:
      Array.isArray(raw.origin_country) && raw.origin_country[0]
        ? raw.origin_country[0].toUpperCase()
        : (raw.original_language || 'US').toUpperCase(),
    audioTags,
    poster,
    backdrop,
    source: 'tmdb' as const,
  };
}

async function fetchTmdb(endpoint: string, params: Record<string, string>) {
  const keys = getTmdbKeys();
  if (keys.length === 0) {
    throw new Error('TMDB_NOT_CONFIGURED');
  }
  const now = Date.now();
  const order: number[] = [];
  for (let offset = 0; offset < keys.length; offset += 1) {
    const idx = (preferredTmdbKeyIndex + offset) % keys.length;
    if ((tmdbKeyCooldown.get(idx) || 0) <= now) order.push(idx);
  }
  if (order.length === 0) {
    for (let idx = 0; idx < keys.length; idx += 1) order.push(idx);
  }

  let lastErr: Error | null = null;
  for (const idx of order) {
    const url = new URL(`${TMDB_BASE}${endpoint}`);
    url.searchParams.set('api_key', keys[idx]);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
    try {
      const response = await fetch(url.toString(), {
        headers: {Accept: 'application/json'},
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) {
        preferredTmdbKeyIndex = idx;
        return response.json();
      }
      lastErr = new Error(`TMDB_HTTP_${response.status}`);
      if (
        (response.status === 429 || response.status === 401 || response.status === 403 || response.status >= 500) &&
        keys.length > 1
      ) {
        tmdbKeyCooldown.set(idx, Date.now() + 60_000);
        continue;
      }
      throw lastErr;
    } catch (err) {
      lastErr = err as Error;
      if (keys.length > 1 && idx !== order[order.length - 1]) {
        continue;
      }
    }
  }
  throw lastErr || new Error('TMDB_FETCH_FAILED');
}

interface ContactRecord {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  receivedAt: string;
}

const contactSubmissions: ContactRecord[] = [];

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '128kb'}));

  app.get('/api/tmdb/status', (_req: Request, res: Response) => {
    const keyCount = getTmdbKeys().length;
    res.json({
      configured: keyCount > 0,
      tmdbKeyCount: keyCount,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/tmdb/trending', async (_req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    try {
      const data = (await fetchTmdb('/trending/all/week', {language: 'en-US'})) as {
        results?: TmdbRawItem[];
      };
      const items = (data.results || [])
        .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
        .slice(0, 20)
        .map((item) => mapTmdbItem(item, item.media_type === 'tv' ? 'tv' : 'movie'));
      res.json({results: items});
    } catch {
      res.status(502).json({error: 'Unable to fetch trending titles from TMDB.'});
    }
  });

  // 15-minute cached aggregated homepage feed powering all 30 OTT rails when TMDB_API_KEY is set
  let homeFeedCache: {expiresAt: number; payload: Record<string, unknown>} | null = null;
  const HOME_CACHE_TTL_MS = 15 * 60 * 1000;

  app.get('/api/tmdb/home', async (_req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    if (homeFeedCache && Date.now() < homeFeedCache.expiresAt) {
      res.setHeader('Cache-Control', 'public, max-age=900');
      res.json(homeFeedCache.payload);
      return;
    }
    try {
      const safeFetch = async (
        endpoint: string,
        params: Record<string, string>,
        fallbackType: 'movie' | 'tv',
      ) => {
        try {
          const data = (await fetchTmdb(endpoint, params)) as {results?: TmdbRawItem[]};
          return (data.results || [])
            .filter((item) =>
              endpoint.includes('/all/')
                ? item.media_type === 'movie' || item.media_type === 'tv'
                : true,
            )
            .slice(0, 18)
            .map((item) => mapTmdbItem(item, fallbackType));
        } catch {
          return [];
        }
      };

      const [
        trending,
        popularMovies,
        nowPlaying,
        upcoming,
        popularTv,
        topMovies,
        topTv,
        hollywood,
        bollywood,
        indian,
        anime,
        kdrama,
      ] = await Promise.all([
        safeFetch('/trending/all/week', {language: 'en-US'}, 'movie'),
        safeFetch('/movie/popular', {language: 'en-US'}, 'movie'),
        safeFetch('/movie/now_playing', {language: 'en-US'}, 'movie'),
        safeFetch('/movie/upcoming', {language: 'en-US'}, 'movie'),
        safeFetch('/tv/popular', {language: 'en-US'}, 'tv'),
        safeFetch('/movie/top_rated', {language: 'en-US'}, 'movie'),
        safeFetch('/tv/top_rated', {language: 'en-US'}, 'tv'),
        safeFetch('/discover/movie', {language: 'en-US', with_origin_country: 'US', sort_by: 'popularity.desc'}, 'movie'),
        safeFetch('/discover/movie', {language: 'en-US', with_original_language: 'hi', sort_by: 'popularity.desc'}, 'movie'),
        safeFetch('/discover/movie', {language: 'en-US', with_origin_country: 'IN', sort_by: 'popularity.desc'}, 'movie'),
        safeFetch('/discover/tv', {language: 'en-US', with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc'}, 'tv'),
        safeFetch('/discover/tv', {language: 'en-US', with_original_language: 'ko', sort_by: 'popularity.desc'}, 'tv'),
      ]);

      const payload = {
        generatedAt: new Date().toISOString(),
        trending,
        popularMovies,
        nowPlaying,
        upcoming,
        popularTv,
        topMovies,
        topTv,
        hollywood,
        bollywood,
        indian,
        anime,
        kdrama,
      };
      homeFeedCache = {expiresAt: Date.now() + HOME_CACHE_TTL_MS, payload};
      res.setHeader('Cache-Control', 'public, max-age=900');
      res.json(payload);
    } catch {
      res.status(502).json({error: 'Unable to load homepage feeds from TMDB.'});
    }
  });

  app.get('/api/tmdb/discover', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    const rawType = typeof req.query.type === 'string' ? req.query.type : 'movie';
    const mediaType: 'movie' | 'tv' = rawType === 'tv' || rawType === 'anime' ? 'tv' : 'movie';
    const params: Record<string, string> = {
      language: 'en-US',
      include_adult: 'false',
      sort_by: 'popularity.desc',
    };
    if (typeof req.query.page === 'string' && /^\d{1,2}$/.test(req.query.page)) {
      params.page = req.query.page;
    }
    if (typeof req.query.year === 'string' && /^\d{4}$/.test(req.query.year)) {
      params[mediaType === 'movie' ? 'primary_release_year' : 'first_air_date_year'] =
        req.query.year;
    }
    if (typeof req.query.maxYear === 'string' && /^\d{4}$/.test(req.query.maxYear)) {
      params[mediaType === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte'] =
        `${req.query.maxYear}-12-31`;
    }
    if (typeof req.query.country === 'string' && /^[A-Z]{2}$/i.test(req.query.country)) {
      params.with_origin_country = req.query.country.toUpperCase();
    }
    if (typeof req.query.genre === 'string' && /^\d{1,5}$/.test(req.query.genre)) {
      params.with_genres = req.query.genre;
    }
    if (rawType === 'anime') {
      params.with_genres = '16';
      params.with_original_language = 'ja';
    } else if (typeof req.query.language === 'string' && /^[a-z]{2}$/i.test(req.query.language)) {
      params.with_original_language = req.query.language.toLowerCase();
    }

    try {
      const data = (await fetchTmdb(`/discover/${mediaType}`, params)) as {
        results?: TmdbRawItem[];
      };
      const items = (data.results || [])
        .slice(0, 24)
        .map((item) => mapTmdbItem(item, mediaType));
      res.json({results: items});
    } catch {
      res.status(502).json({error: 'Unable to discover titles from TMDB.'});
    }
  });

  app.get('/api/tmdb/search', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery || rawQuery.length > 100) {
      res.status(400).json({error: 'Provide a search query between 1 and 100 characters.'});
      return;
    }
    try {
      const data = (await fetchTmdb('/search/multi', {
        query: rawQuery,
        include_adult: 'false',
        language: 'en-US',
      })) as {results?: TmdbRawItem[]};
      const items = (data.results || [])
        .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
        .slice(0, 24)
        .map((item) => mapTmdbItem(item, item.media_type === 'tv' ? 'tv' : 'movie'));
      res.json({results: items});
    } catch {
      res.status(502).json({error: 'Unable to search TMDB right now.'});
    }
  });

  app.get('/api/tmdb/details/:type/:id', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    const {type, id} = req.params;
    if (!ALLOWED_TYPES.has(type) || !isValidPositiveInt(id)) {
      res.status(400).json({error: 'Invalid media type or TMDB ID.'});
      return;
    }
    try {
      const data = await fetchTmdb(`/${type}/${id}`, {
        language: 'en-US',
        append_to_response: 'credits,recommendations',
      });
      res.json(data);
    } catch {
      res.status(502).json({error: 'Unable to load details from TMDB.'});
    }
  });

  app.get('/api/tmdb/season/:id/:season', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    const {id, season} = req.params;
    if (!isValidPositiveInt(id) || !isValidPositiveInt(season)) {
      res.status(400).json({error: 'Invalid TMDB ID or season number.'});
      return;
    }
    try {
      const data = await fetchTmdb(`/tv/${id}/season/${season}`, {language: 'en-US'});
      res.json(data);
    } catch {
      res.status(502).json({error: 'Unable to load season episodes from TMDB.'});
    }
  });

  // Worldwide AI Smart Search via Gemini Interactions API (server-side only)
  app.post('/api/ai/search', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({error: 'AI Smart Search is not configured on this server.'});
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const query = typeof body?.query === 'string' ? body.query.trim() : '';
    const uiLang = typeof body?.uiLang === 'string' ? body.uiLang.slice(0, 8) : 'en';
    const rawCatalog = Array.isArray(body?.catalog) ? body.catalog : [];

    if (!query || query.length > 240) {
      res.status(400).json({error: 'Enter a search prompt between 1 and 240 characters.'});
      return;
    }

    const compactCatalog = rawCatalog
      .slice(0, 40)
      .map((entry) => {
        const e = entry as Record<string, unknown>;
        return {
          id: String(e.id || '').slice(0, 12),
          title: String(e.title || '').slice(0, 80),
          category: String(e.category || 'movie').slice(0, 12),
          year: Number(e.year) || 0,
          genres: Array.isArray(e.genres) ? e.genres.slice(0, 4).map(String) : [],
          country: String(e.country || '').slice(0, 8),
        };
      })
      .filter((e) => /^\d+$/.test(e.id) && e.title);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a worldwide film, TV series, and anime discovery engine. Parse the user query in any language and extract structured search intent, concise TMDB search terms, matching IDs from the provided catalog list, and 4 to 6 specific low-competition long-tail SEO search keywords grounded strictly in real movie/TV metadata. Respond concisely in the user interface language requested.',
        input: JSON.stringify({
          userQuery: query,
          responseLanguage: uiLang,
          availableCatalog: compactCatalog,
        }),
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              intentSummary: {type: 'string'},
              searchTerms: {type: 'array', items: {type: 'string'}},
              mediaType: {type: 'string', enum: ['all', 'movie', 'tv', 'anime']},
              genres: {type: 'array', items: {type: 'string'}},
              audioPreference: {type: 'string'},
              yearFrom: {type: 'integer'},
              yearTo: {type: 'integer'},
              longTailKeywords: {type: 'array', items: {type: 'string'}},
              matchedIds: {type: 'array', items: {type: 'string'}},
            },
            required: [
              'intentSummary',
              'searchTerms',
              'mediaType',
              'genres',
              'audioPreference',
              'longTailKeywords',
              'matchedIds',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        intentSummary: typeof parsed.intentSummary === 'string' ? parsed.intentSummary : '',
        searchTerms: Array.isArray(parsed.searchTerms)
          ? parsed.searchTerms.map(String).slice(0, 6)
          : [query],
        mediaType: ['all', 'movie', 'tv', 'anime'].includes(String(parsed.mediaType))
          ? parsed.mediaType
          : 'all',
        genres: Array.isArray(parsed.genres) ? parsed.genres.map(String).slice(0, 5) : [],
        audioPreference:
          typeof parsed.audioPreference === 'string' ? parsed.audioPreference : 'Any',
        yearFrom: typeof parsed.yearFrom === 'number' ? parsed.yearFrom : undefined,
        yearTo: typeof parsed.yearTo === 'number' ? parsed.yearTo : undefined,
        longTailKeywords: Array.isArray(parsed.longTailKeywords)
          ? parsed.longTailKeywords.map(String).slice(0, 6)
          : [],
        matchedIds: Array.isArray(parsed.matchedIds)
          ? parsed.matchedIds.map(String).filter((id) => /^\d+$/.test(id))
          : [],
      });
    } catch (err) {
      const msg = (err as Error)?.message || 'AI search request failed';
      console.error('AI search error:', msg);
      res.status(502).json({
        error:
          'Unable to complete AI Smart Search right now. You can still search the catalog directly.',
      });
    }
  });

  app.post('/api/contact', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const topic = typeof body?.topic === 'string' ? body.topic.trim() : 'General';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';

    if (!name || name.length > 100) {
      res.status(400).json({error: 'Please enter a valid name.'});
      return;
    }
    if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }
    if (!message || message.length < 10 || message.length > 2000) {
      res.status(400).json({error: 'Message must be between 10 and 2000 characters.'});
      return;
    }

    const record: ContactRecord = {
      id: `msg_${Date.now()}`,
      name,
      email,
      topic: topic.slice(0, 60),
      message,
      receivedAt: new Date().toISOString(),
    };
    contactSubmissions.unshift(record);
    if (contactSubmissions.length > 200) {
      contactSubmissions.pop();
    }
    res.status(201).json({id: record.id, receivedAt: record.receivedAt});
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    // Vite 8 middleware mode still injects /@vite/client and defaults HMR port to 24678
    // even when hmr/ws are false, which throws "WebSocket closed without opened." behind
    // Cloud Run proxies. Serve a WebSocket-free shim preserving CSS & hot-context APIs.
    const viteClientShim = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`.trimStart();

    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(viteClientShim);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GOOGOO MOVIES server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
