const CACHE_KEY = "goomovie_tmdb_poster_cache_v1";

export type MediaKind = "movie" | "tv";

export interface PosterInput {
  title?: string;
  name?: string;
  year?: string | number;
  media_type?: string;
  type?: string;
  poster_path?: string | null;
  posterUrl?: string | null;
  poster?: string | null;
  tmdb_id?: number | string;
}

const memoryCache = new Map<string, string>();

function readStorageCache(): Record<string, string> {
  try {
    if (typeof window === "undefined") return {};
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeStorageCache(data: Record<string, string>) {
  try {
    if (typeof window === "undefined") return;
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function toTmdbImageUrl(
  raw?: string | null,
  size: "w342" | "w500" | "w780" = "w342"
): string {
  if (!raw) return "";
  const val = String(raw).trim();
  if (!val) return "";
  if (val.startsWith("https://image.tmdb.org/")) return val;
  if (val.startsWith("http://image.tmdb.org/")) {
    return val.replace("http://", "https://");
  }
  if (val.includes("/t/p/")) {
    return val.startsWith("http") ? val : `https://image.tmdb.org${val.startsWith("/") ? "" : "/"}${val}`;
  }
  if (val.startsWith("http") || val.startsWith("data:") || val.startsWith("blob:")) {
    return val;
  }
  const cleanPath = val.startsWith("/") ? val : `/${val}`;
  return `https://image.tmdb.org/t/p/${size}${cleanPath}`;
}

function getApiKey(): string {
  const envKey =
    (typeof import.meta !== "undefined" &&
      (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_TMDB_API_KEY) ||
    "";
  if (envKey) return envKey;
  if (typeof window !== "undefined") {
    return (
      localStorage.getItem("TMDB_API_KEY") ||
      localStorage.getItem("tmdb_api_key") ||
      ""
    );
  }
  return "";
}

export async function syncPosterFromTmdb(
  item: PosterInput,
  size: "w342" | "w500" = "w342"
): Promise<string> {
  const direct =
    toTmdbImageUrl(item.poster_path, size) ||
    toTmdbImageUrl(item.posterUrl, size) ||
    toTmdbImageUrl(item.poster, size);
  if (direct) return direct;

  const title = (item.title || item.name || "").trim();
  if (!title) return "";

  const kind: MediaKind =
    item.media_type === "tv" || item.type === "tv" || item.type === "anime"
      ? "tv"
      : "movie";
  const cacheKey = `${kind}:${title.toLowerCase()}:${item.year || ""}`;

  if (memoryCache.has(cacheKey)) {
    return toTmdbImageUrl(memoryCache.get(cacheKey), size);
  }

  const stored = readStorageCache();
  if (stored[cacheKey]) {
    memoryCache.set(cacheKey, stored[cacheKey]);
    return toTmdbImageUrl(stored[cacheKey], size);
  }

  const apiKey = getApiKey();
  if (!apiKey) return "";

  try {
    const params = new URLSearchParams({
      api_key: apiKey,
      query: title,
      include_adult: "false"
    });
    if (item.year) {
      params.set(kind === "tv" ? "first_air_date_year" : "year", String(item.year));
    }

    const res = await fetch(`https://api.themoviedb.org/3/search/${kind}?${params.toString()}`);
    if (!res.ok) return "";
    const json = await res.json();
    const first = Array.isArray(json?.results)
      ? json.results.find((r: { poster_path?: string }) => Boolean(r?.poster_path))
      : null;

    if (first?.poster_path) {
      memoryCache.set(cacheKey, first.poster_path);
      stored[cacheKey] = first.poster_path;
      writeStorageCache(stored);
      return toTmdbImageUrl(first.poster_path, size);
    }
  } catch {
    // keep silent fallback
  }
  return "";
}
