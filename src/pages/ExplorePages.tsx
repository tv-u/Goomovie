import {ArrowRight, Film, Globe2, Sparkles} from 'lucide-react';
import {
  ALL_COUNTRIES,
  COUNTRY_LABELS,
  GENRE_QUICK_LIST,
  HERO_BACKDROP,
  WORLD_INDUSTRIES,
  matchesGenreFilter,
  matchesIndustryFilter,
} from '../data/catalog';
import {
  INDUSTRY_REGIONS,
  WORLD_INDUSTRY_DIRECTORY,
  getIndustriesByRegion,
} from '../data/industries';
import type {MediaItem} from '../types';

export function CollectionsPage({
  catalog,
  onNavigate,
}: {
  catalog: MediaItem[];
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Collections
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-[#AAB6C8]">
            Curated regional cinema hubs and themed collections spanning {INDUSTRY_REGIONS.length} global regions and {WORLD_INDUSTRY_DIRECTORY.length} world movie industries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/industries')}
          className="btn-primary h-10 px-5 text-xs whitespace-nowrap"
        >
          <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
          Browse All {WORLD_INDUSTRY_DIRECTORY.length} Industries
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {WORLD_INDUSTRIES.filter((ind) => ind.id !== 'all').map((ind) => {
          const matched = catalog.filter((item) => matchesIndustryFilter(item, ind.id));
          const featured = matched.find((m) => m.backdrop || m.poster);
          const targetPath =
            ind.id === 'anime'
              ? '/anime'
              : ind.id === 'korean'
                ? '/kdrama'
                : ind.countries[0]
                  ? `/country/${ind.countries[0]}`
                  : '/movies';
          return (
            <button
              key={ind.id}
              type="button"
              onClick={() => onNavigate(targetPath)}
              className="group relative flex h-44 flex-col justify-end overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-[#0D1422] p-5 text-left hover:border-[#00E5FF]/70 hover:shadow-[0_18px_40px_-20px_rgba(0,168,255,0.6)] transition-all cursor-pointer"
            >
              <img
                src={featured?.backdrop || featured?.poster || HERO_BACKDROP}
                alt={ind.label}
                referrerPolicy="no-referrer"
                loading="eager"
                className="absolute inset-0 h-full w-full object-cover opacity-35 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/65 to-[#8758FF]/10" />
              <div className="relative space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#20D99A]">
                  <Globe2 className="h-3 w-3" aria-hidden="true" />
                  {matched.length} titles
                </span>
                <h2 className="font-display text-lg font-extrabold text-white flex items-center justify-between gap-2">
                  <span>{ind.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#00E5FF] group-hover:translate-x-0.5 transition-transform" />
                </h2>
              </div>
            </button>
          );
        })}
      </div>

      <section className="space-y-4 border-t border-slate-200 dark:border-white/10 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
            All {INDUSTRY_REGIONS.length} World Movie Industry Regions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/industries')}
            className="text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
          >
            Open full directory →
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {INDUSTRY_REGIONS.map((region) => {
            const count = getIndustriesByRegion(region.id).length;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => onNavigate('/industries')}
                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-4 text-left hover:border-[#00E5FF]/65 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-[#00E5FF]">
                    {region.label}
                  </span>
                  <span className="text-[11px] font-mono text-[#20D99A] tabular-nums">
                    {count}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#AAB6C8] line-clamp-2">
                  {region.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4 border-t border-slate-200 dark:border-white/10 pt-8">
        <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
          Browse by Country
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {ALL_COUNTRIES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onNavigate(`/country/${code}`)}
              className="btn-secondary h-9 px-4 text-xs"
            >
              {COUNTRY_LABELS[code] || code}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function GenresPage({
  catalog,
  onNavigate,
}: {
  catalog: MediaItem[];
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-slate-200 dark:border-white/10 pb-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Genres
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-[#AAB6C8]">
          Jump directly into Action, Sci-Fi, Historical, Thriller, Anime, Comedy, Documentary, and more.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {GENRE_QUICK_LIST.map((genre) => {
          const count = catalog.filter((item) => matchesGenreFilter(item, genre.slug)).length;
          return (
            <button
              key={genre.slug}
              type="button"
              onClick={() => onNavigate(`/genre/${genre.slug}`)}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-5 text-left hover:border-[#00E5FF]/65 hover:bg-[#141F32] transition-all cursor-pointer"
            >
              <div className="space-y-1 min-w-0">
                <p className="font-display text-base font-extrabold text-slate-900 dark:text-white group-hover:text-[#00E5FF] truncate">
                  {genre.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#AAB6C8] tabular-nums">
                  {count} {count === 1 ? 'title' : 'titles'}
                </p>
              </div>
              {genre.slug === 'anime' || genre.slug === 'fantasy' ? (
                <Sparkles className="h-5 w-5 text-[#8758FF] shrink-0" aria-hidden="true" />
              ) : (
                <Film className="h-5 w-5 text-[#00A8FF] shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
