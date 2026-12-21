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
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Reels Discovery
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#AAB6C8]">
          Short-form curated spotlights linking directly to movie details and frameXTV playback.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Vertical Reel Spotlight Card */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="relative aspect-[3/4] w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#00A8FF]/30 bg-[#070B14] shadow-[0_24px_70px_-24px_rgba(0,168,255,0.45)]">
            <img
              src={current.image}
              alt={current.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/40 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#AAB6C8] tabular-nums">
                <span className="text-white font-semibold">{current.year}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#c4b0ff]">{current.genres.join(' / ')}</span>
                <span aria-hidden="true">·</span>
                <span>{current.durationLabel}</span>
              </div>

              <h2 className="font-display text-2xl font-extrabold leading-tight text-white">
                {current.title}
              </h2>

              <p className="text-sm leading-relaxed text-slate-200">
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
                  className="btn-primary h-10 px-5 text-xs"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Watch Now
                </button>
                {linkedItem && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate(buildMediaPermalink(linkedItem))}
                      className="btn-secondary h-10 px-4 text-xs"
                    >
                      <Info className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSave(linkedItem)}
                      aria-label={isSaved ? 'Remove from My List' : 'Save to My List'}
                      className="btn-icon h-10 w-10"
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4 text-[#20D99A]" aria-hidden="true" />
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
            <span className="text-xs font-mono tabular-nums text-[#00E5FF]">
              Spotlight {activeIndex + 1} of {REEL_HIGHLIGHTS.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous reel"
                className="btn-secondary h-9 px-3 text-xs"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next reel"
                className="btn-secondary h-9 px-3 text-xs"
              >
                Next
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] overflow-hidden">
            {REEL_HIGHLIGHTS.map((reel, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`flex w-full items-center gap-4 p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#00A8FF]/12 border-l-2 border-[#00E5FF]'
                      : 'hover:bg-slate-50 dark:hover:bg-[#141F32]'
                  }`}
                >
                  <img
                    src={reel.image}
                    alt={reel.title}
                    referrerPolicy="no-referrer"
                    className="h-20 w-14 shrink-0 rounded-xl object-cover bg-[#141F32]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className={`truncate text-sm font-bold ${
                        active ? 'text-[#00E5FF]' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {reel.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-[#AAB6C8]">
                      {reel.caption}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AAB6C8]/75 font-mono tabular-nums">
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
