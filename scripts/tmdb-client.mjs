/**
 * Shared TMDB v3 fetch helper with automatic dual-key failover.
 * Checks TMDB_API_KEY (primary) first, and automatically rotates to
 * TMDB_API_KEY_2 (or TMDB_API_KEY_BACKUP) on HTTP 429 / 401 / 403 / 5xx / timeout.
 */

const TMDB_BASE = 'https://api.themoviedb.org/3';
const RATE_LIMIT_COOLDOWN_MS = 60_000;

export function getTmdbKeys() {
  const candidates = [
    process.env.TMDB_API_KEY,
    process.env.TMDB_API_KEY_2,
    process.env.TMDB_API_KEY_BACKUP,
    process.env.VITE_TMDB_API_KEY,
  ];
  const seen = new Set();
  const keys = [];
  for (const raw of candidates) {
    const k = String(raw || '').trim();
    if (k && !seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }
  return keys;
}

const cooldownUntil = new Map();
let preferredIndex = 0;

function isSwitchableStatus(status) {
  return status === 429 || status === 401 || status === 403 || status >= 500;
}

export async function tmdbGetJson(endpoint, params = {}, timeoutMs = 12000) {
  const keys = getTmdbKeys();
  if (keys.length === 0) {
    throw new Error('TMDB_NOT_CONFIGURED');
  }

  const now = Date.now();
  const orderedIndices = [];
  for (let offset = 0; offset < keys.length; offset += 1) {
    const idx = (preferredIndex + offset) % keys.length;
    if ((cooldownUntil.get(idx) || 0) <= now) {
      orderedIndices.push(idx);
    }
  }
  // If all keys are in cooldown, still attempt them in order
  if (orderedIndices.length === 0) {
    for (let idx = 0; idx < keys.length; idx += 1) orderedIndices.push(idx);
  }

  let lastError = null;
  for (const idx of orderedIndices) {
    const url = new URL(`${TMDB_BASE}${endpoint}`);
    url.searchParams.set('api_key', keys[idx]);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v));
    }

    try {
      const res = await fetch(url.toString(), {
        headers: {Accept: 'application/json'},
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) {
        preferredIndex = idx;
        return await res.json();
      }
      lastError = new Error(`TMDB ${endpoint} HTTP ${res.status} (key #${idx + 1})`);
      if (isSwitchableStatus(res.status) && keys.length > 1) {
        cooldownUntil.set(idx, Date.now() + RATE_LIMIT_COOLDOWN_MS);
        console.warn(
          `TMDB key #${idx + 1} returned HTTP ${res.status} — failing over to next configured key.`,
        );
        continue;
      }
      throw lastError;
    } catch (err) {
      lastError = err;
      if (keys.length > 1 && idx !== orderedIndices[orderedIndices.length - 1]) {
        console.warn(`TMDB key #${idx + 1} request failed — failing over to next configured key.`);
        continue;
      }
    }
  }

  throw lastError || new Error(`TMDB ${endpoint} failed across all configured keys.`);
}
