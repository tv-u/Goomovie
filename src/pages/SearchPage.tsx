import {Search, Sparkles, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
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
  const [loading, setLoading] = useState(false);
  const [remoteError, setRemoteError] = useState('');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AiSearchResult | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Live server-side TMDB proxy search when configured
  useEffect(() => {
    const trimmed = query.trim();
    if (!tmdbLive || trimmed.length < 2) {
      setRemoteResults([]);
      setRemoteError('');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setRemoteError('');
      try {
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search request failed');
        const data = (await res.json()) as {results?: Omit<MediaItem, 'palette' | 'language'>[]};
        const mapped: MediaItem[] = (data.results || []).map((r) => ({
          ...r,
          language: 'EN',
          palette: ['#1a1a22', '#09090c'],
        }));
        setRemoteResults(mapped);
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
      // If TMDB is live and AI extracted a focused search term, fetch it automatically
      const topTerm = data.searchTerms?.[0];
      if (tmdbLive && topTerm && topTerm.toLowerCase() !== trimmed.toLowerCase()) {
        const tmdbRes = await fetch(`/api/tmdb/search?q=${encodeURIComponent(topTerm)}`);
        if (tmdbRes.ok) {
          const tmdbData = (await tmdbRes.json()) as {results?: Omit<MediaItem, 'palette' | 'language'>[]};
          const mapped: MediaItem[] = (tmdbData.results || []).map((r) => ({
            ...r,
            language: 'EN',
            palette: ['#1a1a22', '#09090c'],
          }));
          if (mapped.length > 0) {
            setRemoteResults(mapped);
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
              className="h-12 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#121216] pl-11 pr-10 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setAiResult(null);
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!query.trim() || aiLoading || !aiAvailable}
            onClick={() => void handleRunAiSearch()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#E50914] px-5 text-sm font-semibold text-white hover:bg-[#c90812] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {aiLoading ? t.search.aiRunning : t.search.aiRun}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-500">{t.search.suggestions}</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="rounded-md border border-zinc-200 dark:border-zinc-800 px-2.5 py-1 text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Structured AI Search Insight Card */}
        {aiResult && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#E50914]">{t.search.aiIntent}</p>
              <p className="text-xs text-zinc-500">
                {aiResult.genres.join(' · ')}
                {aiResult.audioPreference && aiResult.audioPreference !== 'Any'
                  ? ` · Audio: ${aiResult.audioPreference}`
                  : ''}
              </p>
            </div>
            <p className="text-sm text-zinc-800 dark:text-zinc-200">{aiResult.intentSummary}</p>
            {aiResult.longTailKeywords.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-zinc-500">{t.search.longTail}</p>
                <div className="flex flex-wrap gap-1.5">
                  {aiResult.longTailKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setQuery(kw)}
                      className="rounded-md border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-600 dark:text-zinc-300 hover:border-[#E50914] cursor-pointer"
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {aiError && <p className="text-xs text-red-500">{aiError}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-[#121216] p-1">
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
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === val
                    ? 'bg-[#E50914] text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs text-zinc-500 tabular-nums">
            {loading ? t.search.aiRunning : `${results.length} ${t.search.resultsSuffix}`}
          </span>
        </div>

        {remoteError && (
          <p className="text-xs text-amber-600 dark:text-amber-400">{remoteError}</p>
        )}
      </div>

      {results.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            No matching titles found for “{query}”.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {results.map((item) => (
            <MediaCard
              key={`search-${item.mediaType}-${item.id}`}
              item={item}
              isSaved={myListIds.has(item.id)}
              onNavigate={onNavigate}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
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
