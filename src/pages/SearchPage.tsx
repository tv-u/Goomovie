import {ChevronDown, Loader2, Search, Sparkles, X} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {MediaCard} from '../components/MediaCard';
import {getTranslations} from '../lib/i18n';
import type {AiSearchResult, MediaItem, SiteLanguage} from '../types';

interface SearchPageProps {
  initialQuery: string;
  catalog: MediaItem[];
  recentlyViewed: string[];
  myListIds: Set<string>;
  tmdbLive: boolean;
  aiAvailable: boolean;
  uiLang: SiteLanguage;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  onMergeCatalog: (items: MediaItem[]) => void;
}

const LOCAL_SEARCH_BATCH = 28;

export function SearchPage({
  initialQuery,
  catalog,
  recentlyViewed,
  myListIds,
  tmdbLive,
  aiAvailable,
  uiLang,
  onNavigate,
  onToggleSave,
  onMergeCatalog,
}: SearchPageProps) {
  const t = getTranslations(uiLang);
  const [query, setQuery] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'movie' | 'tv' | 'anime'>('all');
  const [remoteResults, setRemoteResults] = useState<MediaItem[]>([]);
  const [remotePage, setRemotePage] = useState(0);
  const [remoteTotalPages, setRemoteTotalPages] = useState(0);
  const [remoteTotalResults, setRemoteTotalResults] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(LOCAL_SEARCH_BATCH);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [remoteError, setRemoteError] = useState('');
  const [activeRemoteQuery, setActiveRemoteQuery] = useState('');
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AiSearchResult | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Live server-side TMDB proxy search (page 1)
  useEffect(() => {
    const trimmed = query.trim();
    setVisibleLimit(LOCAL_SEARCH_BATCH);
    if (!tmdbLive || trimmed.length < 2) {
      setRemoteResults([]);
      setRemotePage(0);
      setRemoteTotalPages(0);
      setRemoteTotalResults(0);
      setActiveRemoteQuery('');
      setRemoteError('');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setRemoteError('');
      try {
        const res = await fetch(
          `/api/tmdb/search?q=${encodeURIComponent(trimmed)}&page=1`,
          {signal: controller.signal},
        );
        if (!res.ok) throw new Error('Search request failed');
        const data = (await res.json()) as {
          results?: Omit<MediaItem, 'palette' | 'language'>[];
          page?: number;
          totalPages?: number;
          totalResults?: number;
        };
        const mapped: MediaItem[] = (data.results || []).map((r) => ({
          ...r,
          language: r.country || 'EN',
          palette: ['#1a1a22', '#09090c'],
        }));
        setRemoteResults(mapped);
        setRemotePage(Number(data.page) || 1);
        setRemoteTotalPages(Math.min(500, Number(data.totalPages) || 1));
        setRemoteTotalResults(Number(data.totalResults) || mapped.length);
        setActiveRemoteQuery(trimmed);
        if (mapped.length > 0) onMergeCatalog(mapped);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setRemoteError('Unable to reach live TMDB search. Showing local catalog matches.');
        }
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, tmdbLive, onMergeCatalog]);

  const fetchNextRemotePage = useCallback(async () => {
    if (!tmdbLive || !activeRemoteQuery || loadingMore) return;
    if (remotePage >= remoteTotalPages || remotePage >= 500) return;
    setLoadingMore(true);
    try {
      const nextPage = remotePage + 1;
      const res = await fetch(
        `/api/tmdb/search?q=${encodeURIComponent(activeRemoteQuery)}&page=${nextPage}`,
      );
      if (!res.ok) throw new Error('Search page failed');
      const data = (await res.json()) as {
        results?: Omit<MediaItem, 'palette' | 'language'>[];
        page?: number;
        totalPages?: number;
        totalResults?: number;
      };
      const mapped: MediaItem[] = (data.results || []).map((r) => ({
        ...r,
        language: r.country || 'EN',
        palette: ['#1a1a22', '#09090c'],
      }));
      setRemoteResults((prev) => {
        const byKey = new Map(prev.map((i) => [`${i.mediaType}:${i.id}`, i]));
        for (const item of mapped) byKey.set(`${item.mediaType}:${item.id}`, item);
        return Array.from(byKey.values());
      });
      setRemotePage(Number(data.page) || nextPage);
      setRemoteTotalPages(Math.min(500, Number(data.totalPages) || nextPage));
      setRemoteTotalResults(Number(data.totalResults) || 0);
      if (mapped.length > 0) onMergeCatalog(mapped);
    } catch {
      // Keep existing loaded results intact
    } finally {
      setLoadingMore(false);
    }
  }, [tmdbLive, activeRemoteQuery, loadingMore, remotePage, remoteTotalPages, onMergeCatalog]);

  const handleRunAiSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setAiLoading(true);
    setAiError('');
    setAiResult(null);

    try {
      const res = await fetch('/api/ai/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: trimmed,
          uiLang,
          catalog: catalog.map((c) => ({
            id: c.id,
            title: c.title,
            category: c.category,
            year: c.year,
            genres: c.genres,
            country: c.country,
          })),
        }),
      });
      const data = (await res.json()) as AiSearchResult & {error?: string};
      if (!res.ok) {
        throw new Error(data.error || 'AI search unavailable.');
      }
      setAiResult(data);
      if (data.mediaType && data.mediaType !== 'all') {
        setCategoryFilter(data.mediaType);
      }
      const topTerm = data.searchTerms?.[0];
      if (tmdbLive && topTerm && topTerm.toLowerCase() !== trimmed.toLowerCase()) {
        const tmdbRes = await fetch(`/api/tmdb/search?q=${encodeURIComponent(topTerm)}&page=1`);
        if (tmdbRes.ok) {
          const tmdbData = (await tmdbRes.json()) as {
            results?: Omit<MediaItem, 'palette' | 'language'>[];
            page?: number;
            totalPages?: number;
            totalResults?: number;
          };
          const mapped: MediaItem[] = (tmdbData.results || []).map((r) => ({
            ...r,
            language: r.country || 'EN',
            palette: ['#1a1a22', '#09090c'],
          }));
          if (mapped.length > 0) {
            setRemoteResults(mapped);
            setRemotePage(Number(tmdbData.page) || 1);
            setRemoteTotalPages(Math.min(500, Number(tmdbData.totalPages) || 1));
            setRemoteTotalResults(Number(tmdbData.totalResults) || mapped.length);
            setActiveRemoteQuery(topTerm);
            onMergeCatalog(mapped);
          }
        }
      }
    } catch (err) {
      setAiError((err as Error).message || 'AI Smart Search failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const matchedAiIds = new Set(aiResult?.matchedIds || []);
    const pool = [...remoteResults];
    const seen = new Set(pool.map((p) => `${p.mediaType}:${p.id}`));

    for (const local of catalog) {
      const key = `${local.mediaType}:${local.id}`;
      if (seen.has(key)) continue;
      const matchesAi = matchedAiIds.has(local.id);
      const matchesText =
        !trimmed ||
        local.title.toLowerCase().includes(trimmed) ||
        local.genres.some((g) => g.toLowerCase().includes(trimmed)) ||
        local.id === trimmed ||
        String(local.year) === trimmed;
      if (matchesAi || matchesText) {
        pool.push(local);
        seen.add(key);
      }
    }

    if (matchedAiIds.size > 0) {
      pool.sort((a, b) => Number(matchedAiIds.has(b.id)) - Number(matchedAiIds.has(a.id)));
    }

    return pool.filter((item) => categoryFilter === 'all' || item.category === categoryFilter);
  }, [query, remoteResults, catalog, categoryFilter, aiResult]);

  const visibleResults = useMemo(
    () => results.slice(0, visibleLimit),
    [results, visibleLimit],
  );

  const hasMoreLocal = visibleLimit < results.length;
  const hasMoreRemote = Boolean(tmdbLive && activeRemoteQuery && remotePage < remoteTotalPages && remotePage < 500);
  const canLoadMore = hasMoreLocal || hasMoreRemote;

  const handleLoadMore = useCallback(() => {
    if (loadingMore) return;
    if (hasMoreLocal) {
      setVisibleLimit((prev) => prev + LOCAL_SEARCH_BATCH);
    }
    if (hasMoreRemote && visibleLimit + LOCAL_SEARCH_BATCH >= results.length) {
      void fetchNextRemotePage();
    }
  }, [loadingMore, hasMoreLocal, hasMoreRemote, visibleLimit, results.length, fetchNextRemotePage]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !canLoadMore || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMore();
        }
      },
      {rootMargin: '420px'},
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [canLoadMore, loadingMore, handleLoadMore]);

  const recentItems = useMemo(
    () =>
      recentlyViewed
        .map((slug) => catalog.find((c) => c.slug === slug))
        .filter((v): v is MediaItem => Boolean(v)),
    [recentlyViewed, catalog],
  );

  const suggestions = [
    'mind-bending sci-fi movies like Interstellar',
    'Breaking Bad',
    'Demon Slayer',
    'dark thriller drama 2019',
    '157336',
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    onNavigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {t.search.title}
        </h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row max-w-3xl">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setAiResult(null);
              }}
              placeholder={aiAvailable ? t.search.aiPlaceholder : t.search.placeholder}
              aria-label={t.search.placeholder}
              className="h-12 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D1422] pl-11 pr-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-[#AAB6C8]/70 focus:border-[#00E5FF]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setAiResult(null);
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!query.trim() || aiLoading || !aiAvailable}
            onClick={() => void handleRunAiSearch()}
            className="btn-primary h-12 px-5 text-sm whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {aiLoading ? t.search.aiRunning : t.search.aiRun}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-[#AAB6C8]">{t.search.suggestions}</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="btn-secondary h-7 px-2.5 text-xs"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Structured AI Search Insight Card */}
        {aiResult && (
          <div className="rounded-2xl border border-[#8758FF]/35 bg-white dark:bg-[#0D1422] p-5 space-y-3 shadow-[0_12px_36px_-18px_rgba(135,88,255,0.45)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#00E5FF] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#8758FF]" aria-hidden="true" />
                {t.search.aiIntent}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#AAB6C8]">
                {aiResult.genres.join(' · ')}
                {aiResult.audioPreference && aiResult.audioPreference !== 'Any'
                  ? ` · Audio: ${aiResult.audioPreference}`
                  : ''}
              </p>
            </div>
            <p className="text-sm text-slate-800 dark:text-white">{aiResult.intentSummary}</p>
            {aiResult.longTailKeywords.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-[#AAB6C8]">{t.search.longTail}</p>
                <div className="flex flex-wrap gap-1.5">
                  {aiResult.longTailKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setQuery(kw)}
                      className="btn-secondary h-7 px-2.5 text-[11px]"
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {aiError && <p className="text-xs font-medium text-[#F044A4]">{aiError}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0D1422] p-1">
            {(
              [
                ['all', t.search.all],
                ['movie', t.search.movies],
                ['tv', t.search.tv],
                ['anime', t.search.anime],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setCategoryFilter(val)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  categoryFilter === val
                    ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f]'
                    : 'text-slate-600 dark:text-[#AAB6C8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 dark:text-[#AAB6C8] tabular-nums">
            {loading
              ? t.search.aiRunning
              : `Showing ${visibleResults.length} of ${
                  remoteTotalResults > results.length
                    ? `${remoteTotalResults.toLocaleString()}+`
                    : results.length.toLocaleString()
                } ${t.search.resultsSuffix}${
                  remoteTotalPages > 1 ? ` · Page ${remotePage}/${remoteTotalPages}` : ''
                }`}
          </span>
        </div>

        {remoteError && (
          <p className="text-xs text-amber-600 dark:text-amber-300">{remoteError}</p>
        )}
      </div>

      {visibleResults.length === 0 && !loading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-[#AAB6C8]">
            No matching titles found for “{query}”.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {visibleResults.map((item) => (
              <MediaCard
                key={`search-${item.mediaType}-${item.id}`}
                item={item}
                isSaved={myListIds.has(item.id)}
                onNavigate={onNavigate}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>

          <div ref={sentinelRef} className="flex flex-col items-center justify-center gap-3 pt-6">
            {loadingMore && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00E5FF]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading more results...
              </div>
            )}
            {canLoadMore && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="btn-primary h-11 px-6 text-xs font-bold disabled:opacity-50"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                Load More Results
                {hasMoreRemote && !hasMoreLocal
                  ? ` (Page ${remotePage + 1} of ${remoteTotalPages})`
                  : ''}
              </button>
            )}
          </div>
        </>
      )}

      {recentItems.length > 0 && (
        <section className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-10">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
            {t.search.recentlyViewed}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {recentItems.slice(0, 6).map((item) => (
              <MediaCard
                key={`recent-${item.id}`}
                item={item}
                isSaved={myListIds.has(item.id)}
                onNavigate={onNavigate}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
