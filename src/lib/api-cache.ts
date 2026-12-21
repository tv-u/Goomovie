/**
 * Client-side 15-minute configurable API cache with:
 * - In-memory fast cache
 * - sessionStorage fast persistence across soft navigations
 * - localStorage 15-minute fallback persistence
 * - In-flight request deduplication (prevents duplicate concurrent fetches)
 * - Concurrency-limited request queue (max 4 simultaneous requests)
 * - Optional AbortSignal pass-through
 */

export const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const STORAGE_PREFIX = 'googoo_cache_v1:';
const MAX_CONCURRENT = 4;

interface CacheEnvelope<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();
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

function readFromStore<T>(store: Storage, key: string): CacheEnvelope<T> | null {
  try {
    const raw = store.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number') return null;
    if (Date.now() > parsed.expiresAt) {
      store.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToStore<T>(store: Storage, key: string, envelope: CacheEnvelope<T>): void {
  try {
    store.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(envelope));
  } catch {
    // Ignore quota or private-mode failures
  }
}

export function getCachedValue<T>(key: string): T | null {
  const mem = memoryCache.get(key) as CacheEnvelope<T> | undefined;
  if (mem && Date.now() <= mem.expiresAt) {
    return mem.value;
  }
  try {
    const sess = readFromStore<T>(window.sessionStorage, key);
    if (sess) {
      memoryCache.set(key, sess);
      return sess.value;
    }
  } catch {
    // Ignore
  }
  try {
    const local = readFromStore<T>(window.localStorage, key);
    if (local) {
      memoryCache.set(key, local);
      writeToStore(window.sessionStorage, key, local);
      return local.value;
    }
  } catch {
    // Ignore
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
  try {
    writeToStore(window.sessionStorage, key, envelope);
  } catch {
    // Ignore
  }
  try {
    writeToStore(window.localStorage, key, envelope);
  } catch {
    // Ignore
  }
}

export function clearApiCache(): void {
  memoryCache.clear();
  inFlight.clear();
  for (const getStore of [() => window.sessionStorage, () => window.localStorage]) {
    try {
      const store = getStore();
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) keysToRemove.push(k);
      }
      for (const k of keysToRemove) {
        store.removeItem(k);
      }
    } catch {
      // Ignore
    }
  }
}

export async function cachedFetchJson<T>(
  url: string,
  options: {ttlMs?: number; retries?: number; cacheKey?: string; signal?: AbortSignal} = {},
): Promise<T | null> {
  const ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const retries = options.retries ?? 1;
  const key = options.cacheKey ?? url;

  const hit = getCachedValue<T>(key);
  if (hit !== null) return hit;

  if (!options.signal) {
    const existing = inFlight.get(key) as Promise<T | null> | undefined;
    if (existing) return existing;
  }

  const task = enqueue(async () => {
    let attempt = 0;
    while (attempt <= retries) {
      if (options.signal?.aborted) return null;
      try {
        const res = await fetch(url, {
          headers: {Accept: 'application/json'},
          signal: options.signal,
        });
        if (!res.ok) {
          if (res.status >= 400 && res.status < 500) return null;
          throw new Error(`HTTP_${res.status}`);
        }
        const data = (await res.json()) as T;
        setCachedValue(key, data, ttlMs);
        return data;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return null;
        if (options.signal?.aborted) return null;
        attempt += 1;
        if (attempt > retries) return null;
        await new Promise((r) => window.setTimeout(r, 320 * attempt));
      }
    }
    return null;
  });

  if (!options.signal) {
    inFlight.set(key, task);
    task.finally(() => {
      if (inFlight.get(key) === task) inFlight.delete(key);
    });
  }

  return task;
}
