import {isStaticHost} from './router';

export type AnalyticsRange = '24h' | '3d' | '7d' | '1m' | '3m' | '6m' | '1y' | 'all';
export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export interface AnalyticsEvent {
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

export interface AnalyticsSeriesBucket {
  label: string;
  visits: number;
  watchSeconds: number;
}

export interface AnalyticsCategoryBreakdown {
  category: string;
  visits: number;
  watchSeconds: number;
}

export interface AnalyticsDeviceBreakdown {
  device: DeviceType;
  visits: number;
  uniqueVisitors: number;
}

export interface AnalyticsTopTitle {
  mediaId: string;
  title: string;
  category: string;
  views: number;
  watchSeconds: number;
}

export interface AnalyticsSummary {
  range: AnalyticsRange;
  since: number;
  now: number;
  totalVisits: number;
  uniqueVisitors: number;
  totalWatchSeconds: number;
  titleViews: number;
  avgWatchSecondsPerVisit: number;
  series: AnalyticsSeriesBucket[];
  byCategory: AnalyticsCategoryBreakdown[];
  byDevice: AnalyticsDeviceBreakdown[];
  topTitles: AnalyticsTopTitle[];
  eventCount: number;
}

export const RANGE_OPTIONS: Array<{value: AnalyticsRange; label: string; shortLabel: string}> = [
  {value: '24h', label: 'Last 24 Hours', shortLabel: '24h'},
  {value: '3d', label: 'Last 3 Days', shortLabel: '3d'},
  {value: '7d', label: 'Last 7 Days', shortLabel: '7d'},
  {value: '1m', label: 'Last 1 Month', shortLabel: '1m'},
  {value: '3m', label: 'Last 3 Months', shortLabel: '3m'},
  {value: '6m', label: 'Last 6 Months', shortLabel: '6m'},
  {value: '1y', label: 'Last 1 Year', shortLabel: '1y'},
  {value: 'all', label: 'All Time', shortLabel: 'All'},
];

const VISITOR_ID_KEY = 'goomovies_visitor_id_v1';
const LOCAL_EVENTS_KEY = 'goomovies_analytics_events_v1';
const LOCAL_ADMIN_AUTH_KEY = 'goomovies_local_admin_auth_v1';
const MAX_LOCAL_EVENTS = 5000;
const MAX_RETENTION_MS = 370 * 24 * 60 * 60 * 1000;

let lastVisitKey = '';
let lastVisitAt = 0;

function generateRandomHex(bytesLen: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(bytesLen);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.slice(0, bytesLen * 2);
}

export function getVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-f0-9-]{8,64}$/i.test(existing)) return existing;
    const created = `v_${generateRandomHex(12)}`;
    window.localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return `v_${generateRandomHex(8)}`;
  }
}

export function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod|blackberry|iemobile|opera mini/.test(ua)) return 'mobile';
  if (window.innerWidth <= 640) return 'mobile';
  if (window.innerWidth <= 1024) return 'tablet';
  return 'desktop';
}

export function loadLocalEvents(): AnalyticsEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - MAX_RETENTION_MS;
    return parsed.filter(
      (e): e is AnalyticsEvent =>
        Boolean(e) &&
        typeof e === 'object' &&
        ((e as AnalyticsEvent).type === 'visit' || (e as AnalyticsEvent).type === 'watch') &&
        typeof (e as AnalyticsEvent).ts === 'number' &&
        (e as AnalyticsEvent).ts >= cutoff,
    );
  } catch {
    return [];
  }
}

function appendLocalEvent(event: AnalyticsEvent): void {
  if (typeof window === 'undefined') return;
  try {
    const current = loadLocalEvents();
    current.push(event);
    const trimmed =
      current.length > MAX_LOCAL_EVENTS
        ? current.slice(current.length - MAX_LOCAL_EVENTS)
        : current;
    window.localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function sendEventToServer(event: AnalyticsEvent): void {
  if (isStaticHost() || typeof fetch !== 'function') return;
  void fetch('/api/analytics/event', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(event),
    keepalive: true,
  }).catch(() => {
    // Never disrupt user browsing if analytics endpoint is offline
  });
}

export function recordVisit(path: string, category: string): void {
  if (typeof window === 'undefined') return;
  const cleanPath = (path || '/').slice(0, 200);
  if (cleanPath.startsWith('/admin')) return;
  const now = Date.now();
  const key = `${cleanPath}`;
  if (key === lastVisitKey && now - lastVisitAt < 10_000) return;
  lastVisitKey = key;
  lastVisitAt = now;

  const event: AnalyticsEvent = {
    type: 'visit',
    ts: now,
    visitorId: getVisitorId(),
    path: cleanPath,
    category: (category || 'other').toLowerCase().slice(0, 40),
    device: detectDeviceType(),
  };
  appendLocalEvent(event);
  sendEventToServer(event);
}

export function recordWatchTime(payload: {
  mediaId: string;
  title: string;
  category: string;
  seconds: number;
  path?: string;
}): void {
  if (typeof window === 'undefined') return;
  const safeSeconds = Math.round(Math.min(300, Math.max(0, payload.seconds)));
  if (safeSeconds < 1) return;
  const cleanId = String(payload.mediaId || '').slice(0, 40);
  if (!cleanId) return;

  const event: AnalyticsEvent = {
    type: 'watch',
    ts: Date.now(),
    visitorId: getVisitorId(),
    path: (payload.path || window.location.pathname).slice(0, 200),
    category: (payload.category || 'movie').toLowerCase().slice(0, 40),
    device: detectDeviceType(),
    mediaId: cleanId,
    title: String(payload.title || cleanId).slice(0, 120),
    seconds: safeSeconds,
  };
  appendLocalEvent(event);
  sendEventToServer(event);
}

export function rangeToSince(range: AnalyticsRange, now = Date.now()): number {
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

export function aggregateAnalytics(
  events: AnalyticsEvent[],
  range: AnalyticsRange,
  now = Date.now(),
): AnalyticsSummary {
  const since = rangeToSince(range, now);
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

  // Build time series buckets matching selected range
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

  const series: AnalyticsSeriesBucket[] = Array.from({length: bucketCount}, (_, idx) => {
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
      if (e.path.startsWith('/movie/') || e.path.startsWith('/tv/') || e.path.startsWith('/anime/') || e.path.startsWith('/watch/')) {
        titleViewSet.add(`${e.visitorId}:${e.path}:${Math.floor(e.ts / 60000)}`);
      }
    } else if (e.type === 'watch') {
      const secs = Math.max(0, Math.round(e.seconds || 0));
      totalWatchSeconds += secs;
      cat.watchSeconds += secs;
      series[bucketIdx].watchSeconds += secs;
      if (e.mediaId) {
        const key = `${e.mediaId}`;
        const existing = titleMap.get(key) || {
          mediaId: e.mediaId,
          title: e.title || `TMDB ${e.mediaId}`,
          category: catKey,
          views: 0,
          watchSeconds: 0,
        };
        existing.watchSeconds += secs;
        existing.views += 1;
        titleMap.set(key, existing);
      }
    }
    categoryMap.set(catKey, cat);
  }

  const byCategory: AnalyticsCategoryBreakdown[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({category, visits: stats.visits, watchSeconds: stats.watchSeconds}))
    .sort((a, b) => b.visits + b.watchSeconds / 60 - (a.visits + a.watchSeconds / 60));

  const byDevice: AnalyticsDeviceBreakdown[] = (['mobile', 'tablet', 'desktop'] as DeviceType[]).map(
    (device) => ({
      device,
      visits: deviceVisits.get(device) || 0,
      uniqueVisitors: deviceVisitors.get(device)?.size || 0,
    }),
  );

  const topTitles: AnalyticsTopTitle[] = Array.from(titleMap.values())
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

export function formatWatchDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const remSec = s % 60;
  if (mins < 60) return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMin = mins % 60;
  if (hours < 24) return remMin > 0 ? `${hours}h ${remMin}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHr = hours % 24;
  return remHr > 0 ? `${days}d ${remHr}h` : `${days}d`;
}

// --- Static-host local admin setup (zero hardcoded credentials!) ---
interface LocalAdminRecord {
  username: string;
  salt: string;
  hash: string;
  createdAt: number;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isLocalAdminClaimed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(LOCAL_ADMIN_AUTH_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<LocalAdminRecord>;
    return Boolean(parsed.username && parsed.salt && parsed.hash);
  } catch {
    return false;
  }
}

export async function claimLocalAdmin(username: string, password: string): Promise<void> {
  const cleanUser = username.trim();
  if (cleanUser.length < 3 || password.length < 4) {
    throw new Error('Username (3+ chars) and password (4+ chars) are required.');
  }
  const salt = generateRandomHex(16);
  const hash = await sha256Hex(`${salt}:${password}`);
  const record: LocalAdminRecord = {
    username: cleanUser,
    salt,
    hash,
    createdAt: Date.now(),
  };
  window.localStorage.setItem(LOCAL_ADMIN_AUTH_KEY, JSON.stringify(record));
}

export async function verifyLocalAdmin(username: string, password: string): Promise<boolean> {
  try {
    const raw = window.localStorage.getItem(LOCAL_ADMIN_AUTH_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as LocalAdminRecord;
    if (!parsed.username || !parsed.salt || !parsed.hash) return false;
    const expectedHash = await sha256Hex(`${parsed.salt}:${password}`);
    return (
      constantTimeEqualStr(parsed.username.toLowerCase(), username.trim().toLowerCase()) &&
      constantTimeEqualStr(parsed.hash, expectedHash)
    );
  } catch {
    return false;
  }
}
