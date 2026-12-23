import {ChevronDown, Loader2, Shuffle} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {MediaCard} from '../components/MediaCard';
import {
  ALL_COUNTRIES,
  ALL_GENRES,
  ALL_YEARS,
  COUNTRY_LABELS,
  WORLD_INDUSTRIES,
  getGenreSlug,
  matchesIndustryFilter,
} from '../data/catalog';
import {cachedFetchJson} from '../lib/api-cache';
import {buildMediaPermalink} from '../lib/permalinks';
import type {MediaItem} from '../types';

export interface TmdbCatalogQuery {
  type: 'movie' | 'tv' | 'anime';
  country?: string;
  language?: string;
  genreId?: string;
  year?: string;
}

interface CatalogPageProps {
  title: string;
  description: string;
  items: MediaItem[];
  myListIds: Set<string>;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  note?: string;
  tmdbLive?: boolean;
  tmdbQuery?: TmdbCatalogQuery;
  onMergeCatalog?: (items: MediaItem[]) => void;
}

const LOCAL_PAGE_SIZE = 28;

export function CatalogPage({
  title,
  description,
  items,
  myListIds,
  onNavigate,
  onToggleSave,
  note,
  tmdbLive = false,
  tmdbQuery,
  onMergeCatalog,
}: CatalogPageProps) {
  const [genre, setGenre] = useState<string>('all');
  const [year, setYear] = useState<string>('all');
  const [country, setCountry] = useState<string>('all');
  const [industry, setIndustry] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'newest' | 'title'>('rating');

  // Client-side unlimited reveal counter (expands seamlessly with zero cap)
  const [visibleLimit, setVisibleLimit] = useState<number>(LOCAL_PAGE_SIZE);

  // Live TMDB multi-page pagination state (up to TMDB max 500 pages = 10,000 titles/category)
  const [remoteItems, setRemoteItems] = useState<MediaItem[]>([]);
  const [remotePage, setRemotePage] = useState<number>(0);
  const [remoteTotalPages, setRemoteTotalPages] = useState<number>(0);
  const [remoteTotalResults, setRemoteTotalResults] = useState<number>(0);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [autoLoadEnabled, setAutoLoadEnabled] = useState<boolean>(true);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const querySignature = useMemo(
    () =>
      JSON.stringify({
        title,
        type: tmdbQuery?.type || '',
        country: tmdbQuery?.country || '',
        language: tmdbQuery?.language || '',
        genreId: tmdbQuery?.genreId || '',
        year: tmdbQuery?.year || '',
        sortBy,
        filterCountry: country,
        filterYear: year,
      }),
    [title, tmdbQuery, sortBy, country, year],
  );

  // Reset pagination when route or primary filters change
  useEffect(() => {
    setVisibleLimit(LOCAL_PAGE_SIZE);
    setRemoteItems([]);
    setRemotePage(0);
    setRemoteTotalPages(0);
    setRemoteTotalResults(0);
  }, [querySignature]);

  const fetchRemotePage = useCallback(
    async (nextPage: number) => {
      if (!tmdbLive || !tmdbQuery) return;
      if (nextPage > 500) return;
      setLoadingMore(true);
      try {
        const params = new URLSearchParams();
        params.set('type', tmdbQuery.type);
        params.set('page', String(nextPage));
        const activeCountry = country !== 'all' ? country : tmdbQuery.country;
        const activeYear = year !== 'all' ? year : tmdbQuery.year;
        if (activeCountry) params.set('country', activeCountry);
        if (tmdbQuery.language) params.set('language', tmdbQuery.language);
        if (tmdbQuery.genreId) params.set('genre', tmdbQuery.genreId);
        if (activeYear) params.set('year', activeYear);
        params.set(
          'sort',
          sortBy === 'rating'
            ? 'vote_average.desc'
            : sortBy === 'newest'
              ? tmdbQuery.type === 'movie'
                ? 'primary_release_date.desc'
                : 'first_air_date.desc'
              : 'original_title.asc',
        );

        const data = await cachedFetchJson<{
          results?: Omit<MediaItem, 'palette' | 'language'>[];
          page?: number;
          totalPages?: number;
          totalResults?: number;
        }>(`/api/tmdb/discover?${params.toString()}`, {ttlMs: 10 * 60 * 1000});

        if (data && Array.isArray(data.results)) {
          const mapped: MediaItem[] = data.results.map((r) => ({
            ...r,
            language: tmdbQuery.language || r.country || 'en',
            palette: ['#141F32', '#070B14'],
          }));
          setRemoteItems((prev) => {
            const byKey = new Map(prev.map((i) => [`${i.mediaType}:${i.id}`, i]));
            for (const item of mapped) {
              byKey.set(`${item.mediaType}:${item.id}`, item);
            }
            return Array.from(byKey.values());
          });
          setRemotePage(Number(data.page) || nextPage);
          setRemoteTotalPages(Math.min(500, Number(data.totalPages) || nextPage));
          setRemoteTotalResults(Number(data.totalResults) || 0);
          if (onMergeCatalog && mapped.length > 0) {
            onMergeCatalog(mapped);
          }
        }
      } catch {
        // Gracefully retain local catalog results when remote paging fails
      } finally {
        setLoadingMore(false);
      }
    },
    [tmdbLive, tmdbQuery, country, year, sortBy, onMergeCatalog],
  );

  // Auto-load TMDB page 1 whenever live API is available for this category
  useEffect(() => {
    if (tmdbLive && tmdbQuery && remotePage === 0) {
      void fetchRemotePage(1);
    }
  }, [tmdbLive, tmdbQuery, remotePage, fetchRemotePage]);

  const combinedPool = useMemo(() => {
    const byKey = new Map<string, MediaItem>();
    for (const item of items) {
      byKey.set(`${item.mediaType}:${item.id}`, item);
    }
    for (const item of remoteItems) {
      const k = `${item.mediaType}:${item.id}`;
      if (!byKey.has(k)) byKey.set(k, item);
    }
    return Array.from(byKey.values());
  }, [items, remoteItems]);

  const filtered = useMemo(() => {
    const out = combinedPool.filter((item) => {
      if (genre !== 'all' && !item.genres.some((g) => getGenreSlug(g) === genre)) {
        return false;
      }
      if (year !== 'all' && String(item.year) !== year) {
        return false;
      }
      if (country !== 'all' && item.country !== country) {
        return false;
      }
      if (industry !== 'all' && !matchesIndustryFilter(item, industry)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'newest') {
      out.sort((a, b) => (b.year || 0) - (a.year || 0));
    } else if (sortBy === 'title') {
      out.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      out.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    }
    return out;
  }, [combinedPool, genre, year, country, industry, sortBy]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  );

  const hasMoreLocal = visibleLimit < filtered.length;
  const hasMoreRemote = Boolean(tmdbLive && tmdbQuery && remotePage < remoteTotalPages && remotePage < 500);
  const canLoadMore = hasMoreLocal || hasMoreRemote;

  const handleLoadMore = useCallback(() => {
    if (loadingMore) return;
    if (hasMoreLocal) {
      setVisibleLimit((prev) => prev + LOCAL_PAGE_SIZE);
    }
    if (hasMoreRemote && visibleLimit + LOCAL_PAGE_SIZE >= filtered.length) {
      void fetchRemotePage(remotePage + 1);
    }
  }, [loadingMore, hasMoreLocal, hasMoreRemote, visibleLimit, filtered.length, fetchRemotePage, remotePage]);

  // Smooth infinite scroll via IntersectionObserver (auto-loads next batch / TMDB page)
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !autoLoadEnabled || !canLoadMore || loadingMore) return;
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
  }, [autoLoadEnabled, canLoadMore, loadingMore, handleLoadMore]);

  const availableYears = useMemo(() => {
    const set = new Set<number>(ALL_YEARS);
    for (const item of combinedPool) {
      if (item.year > 0) set.add(item.year);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [combinedPool]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>(ALL_COUNTRIES);
    for (const item of combinedPool) {
      if (item.country) set.add(item.country.toUpperCase());
    }
    return Array.from(set).sort();
  }, [combinedPool]);

  const hasFilters = genre !== 'all' || year !== 'all' || country !== 'all' || industry !== 'all';

  const handleSurpriseMe = () => {
    const pool = filtered.length > 0 ? filtered : combinedPool;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onNavigate(buildMediaPermalink(pick));
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
          {note && (
            <p className="pt-1 text-xs text-amber-700 dark:text-amber-400">{note}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handleSurpriseMe}
          disabled={combinedPool.length === 0}
          className="btn-secondary h-10 px-4 text-xs disabled:opacity-40 whitespace-nowrap"
        >
          <Shuffle className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
          Surprise Me
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by industry"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] px-3 text-xs font-medium text-slate-800 dark:text-white"
        >
          {WORLD_INDUSTRIES.map((ind) => (
            <option key={ind.id} value={ind.id}>
              {ind.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by genre"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] px-3 text-xs font-medium text-slate-800 dark:text-white"
        >
          <option value="all">All Genres</option>
          {ALL_GENRES.map((g) => (
            <option key={g} value={getGenreSlug(g)}>
              {g}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by year"
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] px-3 text-xs font-medium text-slate-800 dark:text-white font-mono"
        >
          <option value="all">All Years</option>
          {availableYears.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] px-3 text-xs font-medium text-slate-800 dark:text-white"
        >
          <option value="all">All Countries</option>
          {availableCountries.map((code) => (
            <option key={code} value={code}>
              {COUNTRY_LABELS[code] || code}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort catalog"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'rating' | 'newest' | 'title')}
          className="h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] px-3 text-xs font-medium text-slate-800 dark:text-white"
        >
          <option value="rating">Highest Rated</option>
          <option value="newest">Newest First</option>
          <option value="title">A – Z</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setGenre('all');
              setYear('all');
              setCountry('all');
              setIndustry('all');
            }}
            className="h-10 rounded-xl px-3 text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        )}

        <span className="ml-auto text-xs text-slate-500 dark:text-[#AAB6C8] tabular-nums">
          Showing {visibleItems.length} of{' '}
          {remoteTotalResults > filtered.length
            ? `${remoteTotalResults.toLocaleString()}+`
            : filtered.length.toLocaleString()}{' '}
          titles
          {remoteTotalPages > 1 ? ` · Page ${remotePage}/${remoteTotalPages}` : ''}
        </span>
      </div>

      {visibleItems.length === 0 && !loadingMore ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-[#AAB6C8]">
            No titles match the current filter combination.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
            {visibleItems.map((item) => (
              <MediaCard
                key={`${item.category}-${item.mediaType}-${item.id}`}
                item={item}
                variant="shelf"
                isSaved={myListIds.has(item.id)}
                onNavigate={onNavigate}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>

          {/* Unlimited Pagination Controls + Infinite Scroll Sentinel */}
          <div ref={sentinelRef} className="flex flex-col items-center justify-center gap-3 pt-6">
            {loadingMore && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00E5FF]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading more titles...
              </div>
            )}

            {canLoadMore && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  className="btn-primary h-11 px-6 text-xs font-bold disabled:opacity-50"
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  {hasMoreRemote && !hasMoreLocal
                    ? `Load More Titles (Page ${remotePage + 1}${remoteTotalPages ? ` of ${remoteTotalPages}` : ''})`
                    : `Load More (${Math.max(0, filtered.length - visibleItems.length)} ready${hasMoreRemote ? ` + more live` : ''})`}
                </button>
                {hasMoreLocal && filtered.length - visibleItems.length > LOCAL_PAGE_SIZE && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filtered.length)}
                    className="btn-secondary h-11 px-5 text-xs font-semibold"
                  >
                    Show All {filtered.length} Loaded
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAutoLoadEnabled((v) => !v)}
                  className="text-xs font-medium text-slate-500 dark:text-[#AAB6C8] hover:text-[#00E5FF] cursor-pointer"
                >
                  Auto-scroll: {autoLoadEnabled ? 'On' : 'Off'}
                </button>
              </div>
            )}

            {!canLoadMore && visibleItems.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-[#AAB6C8] tabular-nums">
                All {visibleItems.length.toLocaleString()} available titles loaded.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
