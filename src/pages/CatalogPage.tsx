import {Shuffle} from 'lucide-react';
import {useMemo, useState} from 'react';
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
import {buildMediaPermalink} from '../lib/permalinks';
import type {MediaItem} from '../types';

interface CatalogPageProps {
  title: string;
  description: string;
  items: MediaItem[];
  myListIds: Set<string>;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  note?: string;
}

export function CatalogPage({
  title,
  description,
  items,
  myListIds,
  onNavigate,
  onToggleSave,
  note,
}: CatalogPageProps) {
  const [genre, setGenre] = useState<string>('all');
  const [year, setYear] = useState<string>('all');
  const [country, setCountry] = useState<string>('all');
  const [industry, setIndustry] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'newest' | 'title'>('rating');

  const filtered = useMemo(() => {
    const out = items.filter((item) => {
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
      out.sort((a, b) => b.year - a.year);
    } else if (sortBy === 'title') {
      out.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      out.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    }
    return out;
  }, [items, genre, year, country, industry, sortBy]);

  const hasFilters = genre !== 'all' || year !== 'all' || country !== 'all' || industry !== 'all';

  const handleSurpriseMe = () => {
    const pool = filtered.length > 0 ? filtered : items;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onNavigate(buildMediaPermalink(pick));
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-10 sm:px-6 lg:px-8">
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
          disabled={items.length === 0}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-4 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#E50914] disabled:opacity-40 cursor-pointer whitespace-nowrap"
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          Surprise Me
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by industry"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          className="h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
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
          className="h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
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
          className="h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200 font-mono"
        >
          <option value="all">All Years</option>
          {ALL_YEARS.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
        >
          <option value="all">All Countries</option>
          {ALL_COUNTRIES.map((code) => (
            <option key={code} value={code}>
              {COUNTRY_LABELS[code] || code}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort catalog"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'rating' | 'newest' | 'title')}
          className="h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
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
            className="h-10 rounded-lg px-3 text-xs font-medium text-[#E50914] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        )}

        <span className="ml-auto text-xs text-zinc-500 tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'title' : 'titles'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            No titles match the current filter combination.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {filtered.map((item) => (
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
      )}
    </div>
  );
}
