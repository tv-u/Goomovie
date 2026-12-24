import 'dotenv/config';
import {GoogleGenAI} from '@google/genai';
import crypto from 'crypto';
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

// --- Secure Path-Confined Analytics & Admin Auth Store ---
const DATA_DIR = path.resolve(__dirname, 'data');
const ANALYTICS_MAX_EVENTS = 25000;
const ANALYTICS_RETENTION_MS = 370 * 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

type AnalyticsRange = '24h' | '3d' | '7d' | '1m' | '3m' | '6m' | '1y' | 'all';
type DeviceType = 'mobile' | 'tablet' | 'desktop';

interface StoredAnalyticsEvent {
  type: 'visit' | 'watch';
  ts: number;
  visitorId: string;
  path: string;
  category: string;
  device: DeviceType;
  mediaId?: string;
  title?: string;
  seconds?: number;
}

interface StoredAdminAuth {
  username: string;
  salt: string;
  hash: string;
  createdAt: number;
}

function safeDataFile(fileName: string): string {
  const resolved = path.resolve(DATA_DIR, fileName);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data file path');
  }
  return resolved;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true, mode: 0o700});
  }
}

function writeJsonAtomic(fileName: string, data: unknown, mode = 0o600): void {
  ensureDataDir();
  const target = safeDataFile(fileName);
  const tmp = safeDataFile(`${fileName}.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(data), {encoding: 'utf8', mode});
  fs.renameSync(tmp, target);
}

function readJsonSafe<T>(fileName: string, fallback: T): T {
  try {
    const target = safeDataFile(fileName);
    if (!fs.existsSync(target)) return fallback;
    const raw = fs.readFileSync(target, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function pruneEvents(events: StoredAnalyticsEvent[]): StoredAnalyticsEvent[] {
  const cutoff = Date.now() - ANALYTICS_RETENTION_MS;
  const fresh = events.filter(
    (e) =>
      e &&
      (e.type === 'visit' || e.type === 'watch') &&
      typeof e.ts === 'number' &&
      e.ts >= cutoff,
  );
  return fresh.length > ANALYTICS_MAX_EVENTS
    ? fresh.slice(fresh.length - ANALYTICS_MAX_EVENTS)
    : fresh;
}

let analyticsEvents: StoredAnalyticsEvent[] = pruneEvents(
  readJsonSafe<StoredAnalyticsEvent[]>('analytics.json', []),
);
let analyticsFlushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingAnalyticsWrites = 0;

function flushAnalyticsNow(): void {
  if (analyticsFlushTimer) {
    clearTimeout(analyticsFlushTimer);
    analyticsFlushTimer = null;
  }
  pendingAnalyticsWrites = 0;
  try {
    analyticsEvents = pruneEvents(analyticsEvents);
    writeJsonAtomic('analytics.json', analyticsEvents);
  } catch (err) {
    console.error('Analytics write failed:', (err as Error)?.message);
  }
}

function scheduleAnalyticsFlush(): void {
  pendingAnalyticsWrites += 1;
  if (pendingAnalyticsWrites >= 50) {
    flushAnalyticsNow();
    return;
  }
  if (!analyticsFlushTimer) {
    analyticsFlushTimer = setTimeout(flushAnalyticsNow, 2000);
  }
}

function isEnvAdminConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD?.trim(),
  );
}

function loadClaimedAdmin(): StoredAdminAuth | null {
  const record = readJsonSafe<Partial<StoredAdminAuth> | null>('admin-auth.json', null);
  if (
    record &&
    typeof record.username === 'string' &&
    typeof record.salt === 'string' &&
    typeof record.hash === 'string' &&
    record.username.length >= 3 &&
    record.salt.length >= 16 &&
    record.hash.length >= 64
  ) {
    return record as StoredAdminAuth;
  }
  return null;
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

const adminSessions = new Map<string, {username: string; expiresAt: number}>();
const loginFailures = new Map<string, {count: number; resetAt: number}>();

function createAdminSession(username: string): {token: string; username: string; expiresAt: number} {
  const now = Date.now();
  for (const [k, v] of adminSessions.entries()) {
    if (v.expiresAt <= now) adminSessions.delete(k);
  }
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = now + SESSION_TTL_MS;
  adminSessions.set(token, {username, expiresAt});
  return {token, username, expiresAt};
}

function verifyBearerSession(req: Request): {username: string; expiresAt: number} | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token || token.length < 32) return null;
  const session = adminSessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    adminSessions.delete(token);
    return null;
  }
  return session;
}

function getClientIpKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function isLoginRateLimited(ipKey: string): boolean {
  const entry = loginFailures.get(ipKey);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    loginFailures.delete(ipKey);
    return false;
  }
  return entry.count >= 8;
}

function recordLoginFailure(ipKey: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ipKey);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(ipKey, {count: 1, resetAt: now + 15 * 60 * 1000});
  } else {
    entry.count += 1;
  }
}

function rangeToSinceMs(range: AnalyticsRange, now: number): number {
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  switch (range) {
    case '24h':
      return now - 24 * hour;
    case '3d':
      return now - 3 * day;
    case '7d':
      return now - 7 * day;
    case '1m':
      return now - 30 * day;
    case '3m':
      return now - 90 * day;
    case '6m':
      return now - 180 * day;
    case '1y':
      return now - 365 * day;
    case 'all':
    default:
      return 0;
  }
}

function aggregateServerAnalytics(events: StoredAnalyticsEvent[], range: AnalyticsRange) {
  const now = Date.now();
  const since = rangeToSinceMs(range, now);
  const filtered = events.filter((e) => e.ts >= since && e.ts <= now + 60_000);

  let totalVisits = 0;
  let totalWatchSeconds = 0;
  const uniqueSet = new Set<string>();
  const titleViewSet = new Set<string>();
  const categoryMap = new Map<string, {visits: number; watchSeconds: number}>();
  const deviceVisitors = new Map<DeviceType, Set<string>>([
    ['mobile', new Set()],
    ['tablet', new Set()],
    ['desktop', new Set()],
  ]);
  const deviceVisits = new Map<DeviceType, number>([
    ['mobile', 0],
    ['tablet', 0],
    ['desktop', 0],
  ]);
  const titleMap = new Map<
    string,
    {mediaId: string; title: string; category: string; views: number; watchSeconds: number}
  >();

  const bucketCount =
    range === '24h' ? 12 : range === '3d' ? 6 : range === '7d' ? 7 : range === '1m' ? 10 : 12;
  const effectiveSince =
    since > 0
      ? since
      : filtered.length > 0
        ? Math.min(...filtered.map((e) => e.ts))
        : now - 30 * 24 * 60 * 60 * 1000;
  const span = Math.max(1, now - effectiveSince);
  const step = span / bucketCount;

  const series = Array.from({length: bucketCount}, (_, idx) => {
    const start = effectiveSince + idx * step;
    const d = new Date(start);
    const label =
      range === '24h'
        ? `${String(d.getHours()).padStart(2, '0')}:00`
        : range === '3d' || range === '7d' || range === '1m'
          ? d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})
          : d.toLocaleDateString('en-US', {month: 'short', year: '2-digit'});
    return {label, visits: 0, watchSeconds: 0};
  });

  for (const e of filtered) {
    uniqueSet.add(e.visitorId);
    const bucketIdx = Math.min(
      bucketCount - 1,
      Math.max(0, Math.floor((e.ts - effectiveSince) / step)),
    );
    const catKey = (e.category || 'other').toLowerCase();
    const cat = categoryMap.get(catKey) || {visits: 0, watchSeconds: 0};
    const dev: DeviceType =
      e.device === 'mobile' || e.device === 'tablet' || e.device === 'desktop'
        ? e.device
        : 'desktop';
    deviceVisitors.get(dev)?.add(e.visitorId);

    if (e.type === 'visit') {
      totalVisits += 1;
      cat.visits += 1;
      deviceVisits.set(dev, (deviceVisits.get(dev) || 0) + 1);
      series[bucketIdx].visits += 1;
      if (
        e.path.startsWith('/movie/') ||
        e.path.startsWith('/tv/') ||
        e.path.startsWith('/anime/') ||
        e.path.startsWith('/watch/')
      ) {
        titleViewSet.add(`${e.visitorId}:${e.path}:${Math.floor(e.ts / 60000)}`);
      }
    } else if (e.type === 'watch') {
      const secs = Math.max(0, Math.round(e.seconds || 0));
      totalWatchSeconds += secs;
      cat.watchSeconds += secs;
      series[bucketIdx].watchSeconds += secs;
      if (e.mediaId) {
        const existing = titleMap.get(e.mediaId) || {
          mediaId: e.mediaId,
          title: e.title || `TMDB ${e.mediaId}`,
          category: catKey,
          views: 0,
          watchSeconds: 0,
        };
        existing.watchSeconds += secs;
        existing.views += 1;
        titleMap.set(e.mediaId, existing);
      }
    }
    categoryMap.set(catKey, cat);
  }

  const byCategory = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({category, visits: stats.visits, watchSeconds: stats.watchSeconds}))
    .sort((a, b) => b.visits + b.watchSeconds / 60 - (a.visits + a.watchSeconds / 60));

  const byDevice = (['mobile', 'tablet', 'desktop'] as DeviceType[]).map((device) => ({
    device,
    visits: deviceVisits.get(device) || 0,
    uniqueVisitors: deviceVisitors.get(device)?.size || 0,
  }));

  const topTitles = Array.from(titleMap.values())
    .sort((a, b) => b.watchSeconds - a.watchSeconds)
    .slice(0, 15);

  return {
    range,
    since,
    now,
    totalVisits,
    uniqueVisitors: uniqueSet.size,
    totalWatchSeconds,
    titleViews: Math.max(titleViewSet.size, topTitles.length),
    avgWatchSecondsPerVisit: totalVisits > 0 ? Math.round(totalWatchSeconds / totalVisits) : 0,
    series,
    byCategory,
    byDevice,
    topTitles,
    eventCount: filtered.length,
  };
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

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

  app.get('/api/tmdb/trending', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({error: 'TMDB API key is not configured on the server.'});
      return;
    }
    const rawPage = typeof req.query.page === 'string' && /^\d{1,3}$/.test(req.query.page)
      ? Math.min(500, Math.max(1, Number(req.query.page)))
      : 1;
    try {
      const data = (await fetchTmdb('/trending/all/week', {
        language: 'en-US',
        page: String(rawPage),
      })) as {
        results?: TmdbRawItem[];
        page?: number;
        total_pages?: number;
        total_results?: number;
      };
      const items = (data.results || [])
        .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
        .map((item) => mapTmdbItem(item, item.media_type === 'tv' ? 'tv' : 'movie'));
      res.json({
        results: items,
        page: Number(data.page) || rawPage,
        totalPages: Math.min(500, Number(data.total_pages) || 1),
        totalResults: Number(data.total_results) || items.length,
      });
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
    const ALLOWED_SORTS = new Set([
      'popularity.desc',
      'vote_average.desc',
      'primary_release_date.desc',
      'first_air_date.desc',
      'original_title.asc',
    ]);
    const rawType = typeof req.query.type === 'string' ? req.query.type : 'movie';
    const mediaType: 'movie' | 'tv' = rawType === 'tv' || rawType === 'anime' ? 'tv' : 'movie';
    const requestedSort =
      typeof req.query.sort === 'string' && ALLOWED_SORTS.has(req.query.sort)
        ? req.query.sort
        : 'popularity.desc';
    const pageNum =
      typeof req.query.page === 'string' && /^\d{1,3}$/.test(req.query.page)
        ? Math.min(500, Math.max(1, Number(req.query.page)))
        : 1;
    const params: Record<string, string> = {
      language: 'en-US',
      include_adult: 'false',
      sort_by: requestedSort,
      page: String(pageNum),
    };
    if (requestedSort === 'vote_average.desc') {
      params['vote_count.gte'] = '50';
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
        page?: number;
        total_pages?: number;
        total_results?: number;
      };
      const items = (data.results || []).map((item) => mapTmdbItem(item, mediaType));
      res.json({
        results: items,
        page: Number(data.page) || pageNum,
        totalPages: Math.min(500, Number(data.total_pages) || 1),
        totalResults: Number(data.total_results) || items.length,
      });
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
    const pageNum =
      typeof req.query.page === 'string' && /^\d{1,3}$/.test(req.query.page)
        ? Math.min(500, Math.max(1, Number(req.query.page)))
        : 1;
    try {
      const data = (await fetchTmdb('/search/multi', {
        query: rawQuery,
        include_adult: 'false',
        language: 'en-US',
        page: String(pageNum),
      })) as {
        results?: TmdbRawItem[];
        page?: number;
        total_pages?: number;
        total_results?: number;
      };
      const items = (data.results || [])
        .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
        .map((item) => mapTmdbItem(item, item.media_type === 'tv' ? 'tv' : 'movie'));
      res.json({
        results: items,
        page: Number(data.page) || pageNum,
        totalPages: Math.min(500, Number(data.total_pages) || 1),
        totalResults: Number(data.total_results) || items.length,
      });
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

  // --- Real Analytics Ingestion & Admin Auth/Dashboard Routes ---
  app.post('/api/analytics/event', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const type = body?.type;
    if (type !== 'visit' && type !== 'watch') {
      res.status(400).json({error: 'Invalid event type.'});
      return;
    }
    const visitorId = cleanText(body?.visitorId, 64);
    if (!visitorId || !/^[a-zA-Z0-9_-]{4,64}$/.test(visitorId)) {
      res.status(400).json({error: 'Invalid visitorId.'});
      return;
    }
    const rawPath = cleanText(body?.path, 200) || '/';
    const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const category = cleanText(body?.category, 40).toLowerCase() || 'other';
    const rawDevice = body?.device;
    const device: DeviceType =
      rawDevice === 'mobile' || rawDevice === 'tablet' || rawDevice === 'desktop'
        ? rawDevice
        : 'desktop';

    const event: StoredAnalyticsEvent = {
      type,
      ts: Date.now(),
      visitorId,
      path: safePath,
      category,
      device,
    };

    if (type === 'watch') {
      const seconds = Number(body?.seconds);
      if (!Number.isFinite(seconds) || seconds < 1 || seconds > 300) {
        res.status(400).json({error: 'Watch seconds must be between 1 and 300.'});
        return;
      }
      const mediaId = cleanText(body?.mediaId, 40);
      if (!mediaId) {
        res.status(400).json({error: 'Missing mediaId for watch event.'});
        return;
      }
      event.seconds = Math.round(seconds);
      event.mediaId = mediaId;
      event.title = cleanText(body?.title, 120) || `TMDB ${mediaId}`;
    }

    analyticsEvents.push(event);
    if (analyticsEvents.length > ANALYTICS_MAX_EVENTS) {
      analyticsEvents = analyticsEvents.slice(analyticsEvents.length - ANALYTICS_MAX_EVENTS);
    }
    scheduleAnalyticsFlush();
    res.status(204).end();
  });

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envConfigured = isEnvAdminConfigured();
    const claimed = Boolean(loadClaimedAdmin());
    res.json({
      envConfigured,
      claimed,
      ready: envConfigured || claimed,
      adsterraConfigured: Boolean(process.env.ADSTERRA_API_KEY?.trim()),
    });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (isEnvAdminConfigured() || loadClaimedAdmin()) {
      res.status(409).json({error: 'Admin account is already configured.'});
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const username = cleanText(body?.username, 40);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
      res.status(400).json({error: 'Username must be 3-40 letters, numbers, dots, underscores, or hyphens.'});
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({error: 'Password must be between 4 and 128 characters.'});
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);
    const record: StoredAdminAuth = {
      username,
      salt,
      hash,
      createdAt: Date.now(),
    };
    try {
      writeJsonAtomic('admin-auth.json', record, 0o600);
      const session = createAdminSession(username);
      res.status(201).json(session);
    } catch {
      res.status(500).json({error: 'Unable to save admin credentials.'});
    }
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ipKey = getClientIpKey(req);
    if (isLoginRateLimited(ipKey)) {
      res.status(429).json({error: 'Too many failed login attempts. Please wait 15 minutes.'});
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const username = cleanText(body?.username, 64);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!username || !password) {
      res.status(400).json({error: 'Enter both username and password.'});
      return;
    }

    let valid = false;
    let resolvedUsername = username;

    if (isEnvAdminConfigured()) {
      const envUser = (process.env.ADMIN_USERNAME || '').trim();
      const envPass = process.env.ADMIN_PASSWORD || '';
      const userOk = safeEqualStrings(username.toLowerCase(), envUser.toLowerCase());
      const passOk = safeEqualStrings(password, envPass);
      valid = userOk && passOk;
      resolvedUsername = envUser;
    } else {
      const claimed = loadClaimedAdmin();
      if (!claimed) {
        res.status(409).json({error: 'Admin account not set up yet. Complete first-run setup first.'});
        return;
      }
      const computed = hashPasswordScrypt(password, claimed.salt);
      const userOk = safeEqualStrings(username.toLowerCase(), claimed.username.toLowerCase());
      const passOk = safeEqualStrings(computed, claimed.hash);
      valid = userOk && passOk;
      resolvedUsername = claimed.username;
    }

    if (!valid) {
      recordLoginFailure(ipKey);
      res.status(401).json({error: 'Invalid username or password.'});
      return;
    }

    loginFailures.delete(ipKey);
    res.json(createAdminSession(resolvedUsername));
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      adminSessions.delete(header.slice(7).trim());
    }
    res.status(204).end();
  });

  app.get('/api/admin/analytics', (req: Request, res: Response) => {
    const session = verifyBearerSession(req);
    if (!session) {
      res.status(401).json({error: 'Unauthorized. Please sign in.'});
      return;
    }
    const allowedRanges = new Set<AnalyticsRange>([
      '24h',
      '3d',
      '7d',
      '1m',
      '3m',
      '6m',
      '1y',
      'all',
    ]);
    const rawRange = typeof req.query.range === 'string' ? req.query.range : '7d';
    const range: AnalyticsRange = allowedRanges.has(rawRange as AnalyticsRange)
      ? (rawRange as AnalyticsRange)
      : '7d';
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      source: 'server',
      summary: aggregateServerAnalytics(analyticsEvents, range),
    });
  });

  // Protected Adsterra Publisher API v3 proxy (strictly server-side X-API-Key)
  const adsterraStatsCache = new Map<string, {expiresAt: number; payload: Record<string, unknown>}>();
  const ADSTERRA_CACHE_TTL_MS = 2 * 60 * 1000;

  function formatUtcDate(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function rangeToAdsterraDates(range: AnalyticsRange): {startDate: string; finishDate: string} {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const finishDate = formatUtcDate(now);
    const daysBack =
      range === '24h'
        ? 1
        : range === '3d'
          ? 3
          : range === '7d'
            ? 7
            : range === '1m'
              ? 30
              : range === '3m'
                ? 90
                : range === '6m'
                  ? 180
                  : 365;
    return {
      startDate: formatUtcDate(now - daysBack * day),
      finishDate,
    };
  }

  app.get('/api/admin/adsterra/stats', async (req: Request, res: Response) => {
    const session = verifyBearerSession(req);
    if (!session) {
      res.status(401).json({error: 'Unauthorized. Please sign in.'});
      return;
    }

    const apiKey = (process.env.ADSTERRA_API_KEY || '').trim();
    res.setHeader('Cache-Control', 'no-store');
    if (!apiKey) {
      res.json({
        configured: false,
        message: 'Add ADSTERRA_API_KEY in server secrets to view live Adsterra revenue and impressions.',
      });
      return;
    }

    const allowedRanges = new Set<AnalyticsRange>([
      '24h',
      '3d',
      '7d',
      '1m',
      '3m',
      '6m',
      '1y',
      'all',
    ]);
    const rawRange = typeof req.query.range === 'string' ? req.query.range : '7d';
    const range: AnalyticsRange = allowedRanges.has(rawRange as AnalyticsRange)
      ? (rawRange as AnalyticsRange)
      : '7d';

    const cacheKey = `${range}:${(process.env.ADSTERRA_DOMAIN_ID || '').trim()}`;
    const cached = adsterraStatsCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      res.json(cached.payload);
      return;
    }

    const {startDate, finishDate} = rangeToAdsterraDates(range);
    const url = new URL('https://api3.adsterratools.com/publisher/stats.json');
    url.searchParams.set('start_date', startDate);
    url.searchParams.set('finish_date', finishDate);
    url.searchParams.set('group_by', 'date');

    const domainId = (process.env.ADSTERRA_DOMAIN_ID || '').trim();
    if (/^\d{1,12}$/.test(domainId)) {
      url.searchParams.set('domain', domainId);
    }

    try {
      const response = await fetch(url.toString(), {
        headers: {
          Accept: 'application/json',
          'X-API-Key': apiKey,
        },
        signal: AbortSignal.timeout(10000),
      });

      if (response.status === 401 || response.status === 403) {
        res.status(502).json({
          configured: true,
          error: 'Adsterra rejected the API key. Check ADSTERRA_API_KEY in your Adsterra account (Settings > API).',
        });
        return;
      }
      if (response.status === 429) {
        res.status(429).json({
          configured: true,
          error: 'Adsterra API rate limit reached. Try again in a moment.',
        });
        return;
      }
      if (!response.ok) {
        res.status(502).json({
          configured: true,
          error: 'Unable to fetch stats from Adsterra right now.',
        });
        return;
      }

      const json = (await response.json()) as {items?: Array<Record<string, unknown>>} | Array<Record<string, unknown>>;
      const rawItems = Array.isArray(json)
        ? json
        : Array.isArray(json?.items)
          ? json.items
          : [];

      let impressions = 0;
      let clicks = 0;
      let revenue = 0;

      const daily = rawItems
        .map((row) => {
          const imp = Number(row.impression ?? row.impressions ?? 0) || 0;
          const clk = Number(row.clicks ?? row.click ?? 0) || 0;
          const rev = Number(row.revenue ?? 0) || 0;
          const cpm = Number(row.cpm ?? 0) || (imp > 0 ? (rev / imp) * 1000 : 0);
          const ctr = Number(row.ctr ?? 0) || (imp > 0 ? (clk / imp) * 100 : 0);
          impressions += imp;
          clicks += clk;
          revenue += rev;
          return {
            date: String(row.date || '').slice(0, 10),
            impressions: Math.round(imp),
            clicks: Math.round(clk),
            ctr: Number(ctr.toFixed(2)),
            cpm: Number(cpm.toFixed(3)),
            revenue: Number(rev.toFixed(4)),
          };
        })
        .sort((a, b) => b.date.localeCompare(a.date));

      const payload = {
        configured: true,
        range,
        startDate,
        finishDate,
        totals: {
          impressions: Math.round(impressions),
          clicks: Math.round(clicks),
          ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          cpm: impressions > 0 ? Number(((revenue / impressions) * 1000).toFixed(3)) : 0,
          revenue: Number(revenue.toFixed(4)),
        },
        daily,
      };

      adsterraStatsCache.set(cacheKey, {
        expiresAt: Date.now() + ADSTERRA_CACHE_TTL_MS,
        payload,
      });
      res.json(payload);
    } catch {
      res.status(502).json({
        configured: true,
        error: 'Network error while connecting to Adsterra API.',
      });
    }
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
