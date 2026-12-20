import {Bookmark, BookmarkCheck, ChevronDown, ChevronUp, Info, Play} from 'lucide-react';
import {useState} from 'react';
import {REEL_HIGHLIGHTS} from '../data/catalog';
import {buildMediaPermalink} from '../lib/permalinks';
import type {MediaItem} from '../types';

interface ReelsPageProps {
  catalog: MediaItem[];
  myListIds: Set<string>;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
}

export function ReelsPage({catalog, myListIds, onNavigate, onToggleSave}: ReelsPageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = REEL_HIGHLIGHTS[activeIndex] || REEL_HIGHLIGHTS[0];
  const linkedItem = catalog.find((c) => c.id === current.mediaId);
  const isSaved = linkedItem ? myListIds.has(linkedItem.id) : false;

  const prev = () =>
    setActiveIndex((i) => (i - 1 + REEL_HIGHLIGHTS.length) % REEL_HIGHLIGHTS.length);
  const next = () => setActiveIndex((i) => (i + 1) % REEL_HIGHLIGHTS.length);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 space-y-1">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Reels Discovery
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Short-form curated spotlights linking directly to movie details and frameXTV playback.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Vertical Reel Spotlight Card */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="relative aspect-[3/4] w-full max-w-[440px] overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-black">
            <img
              src={current.image}
              alt={current.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs text-zinc-300 tabular-nums">
                <span>{current.year}</span>
                <span aria-hidden="true">·</span>
                <span>{current.genres.join(' / ')}</span>
                <span aria-hidden="true">·</span>
                <span>{current.durationLabel}</span>
              </div>

              <h2 className="font-display text-2xl font-bold leading-tight text-white">
                {current.title}
              </h2>

              <p className="text-sm leading-relaxed text-zinc-200">
                {current.caption}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      current.mediaType === 'tv'
                        ? `/watch/tv/${current.mediaId}/${current.season ?? 1}/${current.episode ?? 1}`
                        : `/watch/movie/${current.mediaId}`,
                    )
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E50914] px-5 text-xs font-semibold text-white hover:bg-[#c90812] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Watch Now
                </button>
                {linkedItem && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate(buildMediaPermalink(linkedItem))}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-500 bg-black/50 px-4 text-xs font-medium text-white hover:border-white cursor-pointer"
                    >
                      <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSave(linkedItem)}
                      aria-label={isSaved ? 'Remove from My List' : 'Save to My List'}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-500 bg-black/50 text-white hover:border-white cursor-pointer"
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
                      ) : (
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Queue & Controls */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono tabular-nums text-zinc-500">
              Spotlight {activeIndex + 1} of {REEL_HIGHLIGHTS.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous reel"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-[#E50914] cursor-pointer"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next reel"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-[#E50914] cursor-pointer"
              >
                Next
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216]">
            {REEL_HIGHLIGHTS.map((reel, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`flex w-full items-center gap-4 p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-900'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                  }`}
                >
                  <img
                    src={reel.image}
                    alt={reel.title}
                    referrerPolicy="no-referrer"
                    className="h-20 w-14 shrink-0 rounded-lg object-cover bg-zinc-800"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        active ? 'text-[#E50914]' : 'text-zinc-900 dark:text-white'
                      }`}
                    >
                      {reel.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                      {reel.caption}
                    </p>
                    <p className="text-[11px] text-zinc-500 font-mono tabular-nums">
                      TMDB {reel.mediaId} · {reel.durationLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
