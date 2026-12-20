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
      <div className="space-y-2 border-b border-zinc-200 dark:border-white/10 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
          Collections
        </h1>
        <p className="max-w-2xl text-sm text-zinc-600 dark:text-[#A7B0BD]">
          Curated regional cinema hubs and themed collections spanning global film industries.
        </p>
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
              className="group relative flex h-44 flex-col justify-end overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/10 bg-[#101720] p-5 text-left hover:border-[#00A8E1] transition-all cursor-pointer"
            >
              <img
                src={featured?.backdrop || featured?.poster || HERO_BACKDROP}
                alt={ind.label}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-35 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080B10] via-[#080B10]/65 to-transparent" />
              <div className="relative space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#B8F35A]">
                  <Globe2 className="h-3 w-3" aria-hidden="true" />
                  {matched.length} titles
                </span>
                <h2 className="font-display text-lg font-bold text-white flex items-center justify-between gap-2">
                  <span>{ind.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#00A8E1] group-hover:translate-x-0.5 transition-transform" />
                </h2>
              </div>
            </button>
          );
        })}
      </div>

      <section className="space-y-4 border-t border-zinc-200 dark:border-white/10 pt-8">
        <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
          Browse by Country
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {ALL_COUNTRIES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onNavigate(`/country/${code}`)}
              className="rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101720] px-4 py-2 text-xs font-medium text-zinc-800 dark:text-white hover:border-[#00A8E1] transition-colors cursor-pointer"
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
      <div className="space-y-2 border-b border-zinc-200 dark:border-white/10 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
          Genres
        </h1>
        <p className="max-w-2xl text-sm text-zinc-600 dark:text-[#A7B0BD]">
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
              className="group flex items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101720] p-5 text-left hover:border-[#00A8E1] transition-colors cursor-pointer"
            >
              <div className="space-y-1 min-w-0">
                <p className="font-display text-base font-bold text-zinc-900 dark:text-white group-hover:text-[#00A8E1] truncate">
                  {genre.label}
                </p>
                <p className="text-xs text-zinc-500 dark:text-[#A7B0BD] tabular-nums">
                  {count} {count === 1 ? 'title' : 'titles'}
                </p>
              </div>
              {genre.slug === 'anime' || genre.slug === 'fantasy' ? (
                <Sparkles className="h-5 w-5 text-[#B8F35A] shrink-0" aria-hidden="true" />
              ) : (
                <Film className="h-5 w-5 text-[#00A8E1] shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
