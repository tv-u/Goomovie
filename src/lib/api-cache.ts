/**
 * Client-side 15-minute configurable API cache + concurrency-limited request queue (max 4).
 * Prevents hammering TMDB proxy endpoints and provides graceful retry/fallback on transient errors.
 */

export const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const STORAGE_PREFIX = 'googoo_cache_v1:';
const MAX_CONCURRENT = 4;

interface CacheEnvelope<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();
let activeCount = 0;
const queue: Array<() => void> = [];

function runNext(): void {
  if (activeCount >= MAX_CONCURRENT) return;
  const task = queue.shift();
  if (!task) return;
  activeCount += 1;
  task();
}

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      fn()
        .then(resolve, reject)
        .finally(() => {
          activeCount = Math.max(0, activeCount - 1);
          runNext();
        });
    };
    if (activeCount < MAX_CONCURRENT) {
      activeCount += 1;
      start();
    } else {
      queue.push(start);
    }
  });
}

function readFromStorage<T>(key: string): CacheEnvelope<T> | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number') return null;
    if (Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToStorage<T>(key: string, envelope: CacheEnvelope<T>): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function getCachedValue<T>(key: string): T | null {
  const mem = memoryCache.get(key) as CacheEnvelope<T> | undefined;
  if (mem && Date.now() <= mem.expiresAt) {
    return mem.value;
  }
  const stored = readFromStorage<T>(key);
  if (stored) {
    memoryCache.set(key, stored);
    return stored.value;
  }
  return null;
}

export function setCachedValue<T>(
  key: string,
  value: T,
  ttlMs: number = DEFAULT_CACHE_TTL_MS,
): void {
  const envelope: CacheEnvelope<T> = {
    value,
    expiresAt: Date.now() + Math.max(1000, ttlMs),
  };
  memoryCache.set(key, envelope);
  writeToStorage(key, envelope);
}

export function clearApiCache(): void {
  memoryCache.clear();
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) keysToRemove.push(k);
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore
  }
}

export async function cachedFetchJson<T>(
  url: string,
  options: {ttlMs?: number; retries?: number; cacheKey?: string} = {},
): Promise<T | null> {
  const ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const retries = options.retries ?? 1;
  const key = options.cacheKey ?? url;

  const hit = getCachedValue<T>(key);
  if (hit !== null) return hit;

  return enqueue(async () => {
    let attempt = 0;
    while (attempt <= retries) {
      try {
        const res = await fetch(url, {headers: {Accept: 'application/json'}});
        if (!res.ok) {
          if (res.status >= 400 && res.status < 500) return null;
          throw new Error(`HTTP_${res.status}`);
        }
        const data = (await res.json()) as T;
        setCachedValue(key, data, ttlMs);
        return data;
      } catch {
        attempt += 1;
        if (attempt > retries) return null;
        await new Promise((r) => window.setTimeout(r, 350 * attempt));
      }
    }
    return null;
  });
}
