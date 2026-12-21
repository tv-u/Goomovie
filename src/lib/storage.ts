import type {MediaItem, UserPreferences, WatchHistoryEntry} from '../types';

const KEYS = {
  myList: 'googoo_movies_mylist_v1',
  history: 'googoo_movies_history_v1',
  recent: 'googoo_movies_recent_v1',
  prefs: 'googoo_movies_prefs_v1',
  issues: 'googoo_movies_issue_reports_v1',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  uiLang: 'en',
  defaultProvider: 'auto',
  defaultSub: 'en',
  autoSkipIntro: false,
  autoFailover: true,
  autoplay: true,
  muted: false,
  accentColor: '00a8ff',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function loadMyList(): MediaItem[] {
  const data = safeRead<unknown>(KEYS.myList, []);
  return Array.isArray(data) ? (data as MediaItem[]) : [];
}

export function saveMyList(items: MediaItem[]): void {
  safeWrite(KEYS.myList, items.slice(0, 200));
}

export function loadHistory(): WatchHistoryEntry[] {
  const data = safeRead<unknown>(KEYS.history, []);
  if (!Array.isArray(data)) return [];
  return (data as WatchHistoryEntry[])
    .filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        (item.mediaType === 'movie' || item.mediaType === 'tv') &&
        typeof item.updatedAt === 'number',
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveHistory(entries: WatchHistoryEntry[]): void {
  safeWrite(KEYS.history, entries.slice(0, 100));
}

export function upsertHistoryEntry(
  current: WatchHistoryEntry[],
  entry: WatchHistoryEntry,
): WatchHistoryEntry[] {
  const key = (e: WatchHistoryEntry) =>
    `${e.mediaType}:${e.id}:${e.season ?? 0}:${e.episode ?? 0}`;
  const filtered = current.filter((item) => key(item) !== key(entry));
  const next = [entry, ...filtered].slice(0, 100);
  saveHistory(next);
  return next;
}

export function loadRecentlyViewed(): string[] {
  const data = safeRead<unknown>(KEYS.recent, []);
  return Array.isArray(data) ? data.filter((v): v is string => typeof v === 'string') : [];
}

export function pushRecentlyViewed(slug: string): string[] {
  const prev = loadRecentlyViewed().filter((item) => item !== slug);
  const next = [slug, ...prev].slice(0, 16);
  safeWrite(KEYS.recent, next);
  return next;
}

export function loadPreferences(): UserPreferences {
  const raw = safeRead<Partial<UserPreferences>>(KEYS.prefs, {});
  const validLang = raw.uiLang && ['en', 'hi', 'es', 'fr'].includes(raw.uiLang) ? raw.uiLang : 'en';
  return {
    theme: raw.theme === 'light' ? 'light' : 'dark',
    uiLang: validLang,
    defaultProvider:
      raw.defaultProvider && ['auto', 'vega', 'nebula', 'sirius', 'solis'].includes(raw.defaultProvider)
        ? raw.defaultProvider
        : 'auto',
    defaultSub: typeof raw.defaultSub === 'string' ? raw.defaultSub.slice(0, 8) : 'en',
    autoSkipIntro: Boolean(raw.autoSkipIntro),
    autoFailover: raw.autoFailover !== false,
    autoplay: raw.autoplay !== false,
    muted: Boolean(raw.muted),
    accentColor: '00a8ff',
  };
}

export function savePreferences(prefs: UserPreferences): void {
  safeWrite(KEYS.prefs, prefs);
}

export interface IssueReport {
  id: string;
  mediaType: string;
  mediaId: string;
  title: string;
  season?: number;
  episode?: number;
  provider: string;
  reason: string;
  notes: string;
  createdAt: string;
}

export function saveIssueReport(report: Omit<IssueReport, 'id' | 'createdAt'>): IssueReport {
  const existing = safeRead<IssueReport[]>(KEYS.issues, []);
  const entry: IssueReport = {
    ...report,
    id: `rep_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
  safeWrite(KEYS.issues, next);
  return entry;
}

export interface LibraryBackup {
  version: 1;
  exportedAt: string;
  myList: MediaItem[];
  history: WatchHistoryEntry[];
}

export function exportLibraryBackup(
  myList: MediaItem[],
  history: WatchHistoryEntry[],
): string {
  const payload: LibraryBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    myList: myList.slice(0, 200),
    history: history.slice(0, 100),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseLibraryBackup(rawJson: string): LibraryBackup | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<LibraryBackup>;
    if (!parsed || typeof parsed !== 'object') return null;
    const myList = Array.isArray(parsed.myList)
      ? parsed.myList.filter(
          (i): i is MediaItem =>
            Boolean(i) &&
            typeof i.id === 'string' &&
            /^\d+$/.test(i.id) &&
            typeof i.title === 'string' &&
            (i.mediaType === 'movie' || i.mediaType === 'tv'),
        )
      : [];
    const history = Array.isArray(parsed.history)
      ? parsed.history.filter(
          (h): h is WatchHistoryEntry =>
            Boolean(h) &&
            typeof h.id === 'string' &&
            /^\d+$/.test(h.id) &&
            typeof h.title === 'string' &&
            (h.mediaType === 'movie' || h.mediaType === 'tv') &&
            typeof h.updatedAt === 'number',
        )
      : [];
    if (myList.length === 0 && history.length === 0) return null;
    return {
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      myList: myList.slice(0, 200),
      history: history.slice(0, 100),
    };
  } catch {
    return null;
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}
