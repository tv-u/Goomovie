import { useEffect, useRef, useState } from "react";

export interface SearchResult {
  id: number;
  title: string;
  year: string;
  popularity: number;
  media_type: "movie" | "tv";
  rating: number;
  poster_path: string | null;
  source: "local" | "live";
}

const TTL_MS = 15 * 60 * 1000;

export function useHybridSearch(query: string) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setLoading(false);
      return;
    }

    const cacheKey = `goomovie_search_${q.toLowerCase()}`;
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (Date.now() - parsed.ts < TTL_MS) {
          setResults(parsed.data);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);

      try {
        const res = await fetch(`/api/tmdb/search/multi?query=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const qLower = q.toLowerCase();
          const ranked: SearchResult[] = (data.results || [])
            .filter((r: any) => r.media_type === "movie" || r.media_type === "tv")
            .map((r: any) => ({
              id: r.id,
              title: r.title || r.name || "Untitled",
              year: String(r.release_date || r.first_air_date || "").slice(0, 4),
              popularity: Number(r.popularity || 0),
              media_type: r.media_type,
              rating: Number(r.vote_average || 0),
              poster_path: r.poster_path || null,
              source: "live" as const,
            }))
            .sort((a: SearchResult, b: SearchResult) => {
              const aExact = a.title.toLowerCase() === qLower ? 1 : 0;
              const bExact = b.title.toLowerCase() === qLower ? 1 : 0;
              return bExact - aExact || b.popularity - a.popularity;
            })
            .slice(0, 30);

          setResults(ranked);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: ranked }));
          } catch {
            // ignore quota errors
          }
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  return { results, loading };
}
