import {ArrowLeft, ArrowRight, Film, Globe2, Languages, Search, Sparkles} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {MediaCard} from '../components/MediaCard';
import {
  INDUSTRY_REGIONS,
  WORLD_INDUSTRY_DIRECTORY,
  getIndustriesByRegion,
  getRegionDef,
  matchesIndustryEntry,
  type FilmIndustryEntry,
  type IndustryRegionId,
} from '../data/industries';
import {cachedFetchJson} from '../lib/api-cache';
import type {MediaItem} from '../types';

export function IndustriesDirectoryPage({
  catalog,
  onNavigate,
}: {
  catalog: MediaItem[];
  onNavigate: (path: string) => void;
}) {
  const [selectedRegion, setSelectedRegion] = useState<'all' | IndustryRegionId>('all');
  const [query, setQuery] = useState('');

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = {all: WORLD_INDUSTRY_DIRECTORY.length};
    for (const region of INDUSTRY_REGIONS) {
      counts[region.id] = getIndustriesByRegion(region.id).length;
    }
    return counts;
  }, []);

  const visibleRegions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const regionList =
      selectedRegion === 'all'
        ? INDUSTRY_REGIONS
        : INDUSTRY_REGIONS.filter((r) => r.id === selectedRegion);

    return regionList
      .map((region) => {
        const items = getIndustriesByRegion(region.id).filter((entry) => {
          if (!q) return true;
          return (
            entry.name.toLowerCase().includes(q) ||
            entry.shortName.toLowerCase().includes(q) ||
            entry.countryName.toLowerCase().includes(q) ||
            entry.languageName.toLowerCase().includes(q) ||
            entry.description.toLowerCase().includes(q)
          );
        });
        return {region, items};
      })
      .filter((group) => group.items.length > 0);
  }, [selectedRegion, query]);

  const totalMatching = useMemo(
    () => visibleRegions.reduce((acc, g) => acc + g.items.length, 0),
    [visibleRegions],
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-5 border-b border-slate-200 dark:border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
            <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
            {INDUSTRY_REGIONS.length} Global Regions · {WORLD_INDUSTRY_DIRECTORY.length} Film Industries
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            World Movie Industries
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
            Explore Bollywood, Tollywood, Kollywood, Hollywood, Korean Cinema, Anime, Nollywood,
            European Cinema, Middle East, Southeast Asia, Oceania, and every regional film industry
            worldwide—each with its own dedicated page and indexed sitemap URL.
          </p>
        </div>

        <label className="relative w-full lg:w-80 shrink-0">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#00E5FF]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search industry, country, language..."
            aria-label="Search world movie industries"
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] pl-10 pr-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#00E5FF]/60 focus:outline-none"
          />
        </label>
      </div>

      {/* 11-Region Filter Bar */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedRegion('all')}
          className={`h-9 rounded-xl px-3.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            selectedRegion === 'all'
              ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f]'
              : 'border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] text-slate-700 dark:text-[#AAB6C8] hover:border-[#00E5FF]/50'
          }`}
        >
          All Regions ({regionCounts.all})
        </button>
        {INDUSTRY_REGIONS.map((region) => (
          <button
            key={region.id}
            type="button"
            onClick={() => setSelectedRegion(region.id)}
            className={`h-9 rounded-xl px-3.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              selectedRegion === region.id
                ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f]'
                : 'border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1422] text-slate-700 dark:text-[#AAB6C8] hover:border-[#00E5FF]/50'
            }`}
          >
            {region.shortLabel} ({regionCounts[region.id]})
          </button>
        ))}
      </div>

      {totalMatching === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-white">
            No movie industry matches &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedRegion('all');
            }}
            className="text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
          >
            Reset search and show all regions
          </button>
        </div>
      ) : (
        <div className="space-y-12">
          {visibleRegions.map(({region, items}) => (
            <section key={region.id} className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                    {region.label}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-[#AAB6C8]">{region.description}</p>
                </div>
                <span className="text-xs font-mono text-[#20D99A] tabular-nums">
                  {items.length} {items.length === 1 ? 'category' : 'categories'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((entry) => {
                  const localMatches = catalog.filter((m) => matchesIndustryEntry(m, entry)).length;
                  return (
                    <button
                      key={`${region.id}-${entry.slug}`}
                      type="button"
                      onClick={() => onNavigate(`/industry/${entry.slug}`)}
                      className="group flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-4 text-left hover:border-[#00E5FF]/70 hover:bg-slate-50 dark:hover:bg-[#141F32] transition-all cursor-pointer"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white group-hover:text-[#00E5FF] transition-colors">
                            {entry.name}
                          </h3>
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-[#00A8FF] transition-transform group-hover:translate-x-0.5 mt-0.5"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AAB6C8] line-clamp-2">
                          {entry.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/5 pt-2.5 text-[11px] font-medium">
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-[#AAB6C8] truncate">
                          <Languages className="h-3 w-3 text-[#8758FF] shrink-0" aria-hidden="true" />
                          <span className="truncate">{entry.languageName}</span>
                        </span>
                        <span className="shrink-0 font-mono tabular-nums text-[#20D99A]">
                          {localMatches > 0 ? `${localMatches} titles` : entry.countryName}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export function IndustryDetailPage({
  industry,
  catalog,
  myListIds,
  tmdbLive,
  onNavigate,
  onToggleSave,
  onMergeCatalog,
}: {
  industry: FilmIndustryEntry;
  catalog: MediaItem[];
  myListIds: Set<string>;
  tmdbLive: boolean;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  onMergeCatalog?: (items: MediaItem[]) => void;
}) {
  const [liveItems, setLiveItems] = useState<MediaItem[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  const region = getRegionDef(industry.regionId);
  const sisterIndustries = useMemo(
    () =>
      getIndustriesByRegion(industry.regionId)
        .filter((e) => e.slug !== industry.slug)
        .slice(0, 12),
    [industry],
  );

  // Live TMDB discover fetch when backend API proxy is active
  useEffect(() => {
    setLiveItems([]);
    if (!tmdbLive) return;
    let active = true;
    const params = new URLSearchParams();
    params.set('type', industry.mediaCategory === 'anime' ? 'anime' : industry.mediaCategory === 'tv' ? 'tv' : 'movie');
    if (industry.countryCodes[0]) params.set('country', industry.countryCodes[0]);
    if (industry.languages[0] && industry.languages[0].length === 2) {
      params.set('language', industry.languages[0]);
    }
    if (industry.tmdbGenreIds?.[0]) {
      params.set('genre', String(industry.tmdbGenreIds[0]));
    }
    if (industry.maxYear) {
      params.set('maxYear', String(industry.maxYear));
    }

    setLoadingLive(true);
    cachedFetchJson<{results?: Omit<MediaItem, 'palette' | 'language'>[]}>(
      `/api/tmdb/discover?${params.toString()}`,
      {ttlMs: 10 * 60 * 1000},
    )
      .then((res) => {
        if (!active || !Array.isArray(res?.results)) return;
        const mapped: MediaItem[] = res.results.map((raw) => ({
          ...raw,
          language: industry.languages[0] || raw.country || 'en',
          palette: ['#141F32', '#070B14'],
        }));
        setLiveItems(mapped);
        if (onMergeCatalog && mapped.length > 0) {
          onMergeCatalog(mapped);
        }
      })
      .catch(() => {
        // Fallback smoothly to curated local catalog
      })
      .finally(() => {
        if (active) setLoadingLive(false);
      });

    return () => {
      active = false;
    };
  }, [industry, tmdbLive, onMergeCatalog]);

  const displayedItems = useMemo(() => {
    const localMatched = catalog.filter((m) => matchesIndustryEntry(m, industry));
    const byKey = new Map<string, MediaItem>();
    for (const item of [...localMatched, ...liveItems]) {
      const k = `${item.mediaType}:${item.id}`;
      if (!byKey.has(k)) byKey.set(k, item);
    }
    return Array.from(byKey.values()).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  }, [catalog, industry, liveItems]);

  const fallbackWorldTitles = useMemo(() => {
    if (displayedItems.length > 0) return [];
    return [...catalog]
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 14);
  }, [catalog, displayedItems.length]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Breadcrumb */}
      <div className="space-y-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#AAB6C8]">
          <button
            type="button"
            onClick={() => onNavigate('/industries')}
            className="inline-flex items-center gap-1 font-semibold text-[#00E5FF] hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All World Industries
          </button>
          <span>/</span>
          <span>{region.label}</span>
          <span>/</span>
          <span className="text-slate-800 dark:text-white font-medium">{industry.name}</span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {industry.name}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
              {industry.description}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium text-slate-600 dark:text-[#AAB6C8]">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] px-2.5 py-1">
                <Globe2 className="h-3.5 w-3.5 text-[#00A8FF]" aria-hidden="true" />
                {industry.countryName}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] px-2.5 py-1">
                <Languages className="h-3.5 w-3.5 text-[#8758FF]" aria-hidden="true" />
                {industry.languageName}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] px-2.5 py-1 font-mono tabular-nums text-[#20D99A]">
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                {displayedItems.length} {displayedItems.length === 1 ? 'title' : 'titles'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate(`/search?q=${encodeURIComponent(industry.name)}`)}
            className="btn-secondary h-10 px-4 text-xs whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
            Search {industry.shortName} Titles
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {loadingLive && displayedItems.length === 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {Array.from({length: 7}).map((_, i) => (
            <div
              key={i}
              className="aspect-[2/3] animate-pulse rounded-2xl bg-slate-200 dark:bg-[#141F32]"
            />
          ))}
        </div>
      ) : displayedItems.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {displayedItems.map((item) => (
            <MediaCard
              key={`${item.category}-${item.id}`}
              item={item}
              variant="shelf"
              isSaved={myListIds.has(item.id)}
              onNavigate={onNavigate}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {industry.name} Hub Ready for TMDB Auto-Sync
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AAB6C8] max-w-2xl">
                This industry page is live, indexed, and mapped to{' '}
                {industry.countryCodes.length > 0 ? industry.countryCodes.join(', ') : 'global'}{' '}
                / {industry.languageName} on TMDB. Use Search to query additional titles anytime, or
                explore top-rated world cinema below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/search?q=${encodeURIComponent(industry.countryName === 'Global' ? industry.name : `${industry.countryName} movies`)}`)}
              className="btn-primary h-10 px-5 text-xs whitespace-nowrap shrink-0"
            >
              Find {industry.shortName} Movies
            </button>
          </div>

          <section className="space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Popular World Cinema Picks
            </h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
              {fallbackWorldTitles.map((item) => (
                <MediaCard
                  key={`${item.category}-${item.id}`}
                  item={item}
                  variant="shelf"
                  isSaved={myListIds.has(item.id)}
                  onNavigate={onNavigate}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Sister Industries in same region */}
      {sisterIndustries.length > 0 && (
        <section className="space-y-4 border-t border-slate-200 dark:border-white/10 pt-8">
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            More in {region.label}
          </h2>
          <div className="flex flex-wrap gap-2">
            {sisterIndustries.map((entry) => (
              <button
                key={entry.slug}
                type="button"
                onClick={() => onNavigate(`/industry/${entry.slug}`)}
                className="btn-secondary h-9 px-3.5 text-xs"
              >
                {entry.name}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
