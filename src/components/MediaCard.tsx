import {Bookmark, BookmarkCheck, Info, Play, Star} from 'lucide-react';
import {buildMediaPermalink} from '../lib/permalinks';
import type {MediaItem} from '../types';
import {PosterArtwork} from './PosterArtwork';

interface MediaCardProps {
  item: MediaItem;
  isSaved: boolean;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  progressPercent?: number;
  variant?: 'default' | 'shelf' | 'top10' | 'landscape';
  rank?: number;
  subtitle?: string;
  className?: string;
  priority?: boolean;
}


const TMDB_IMG = (v?: string | null) => {
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith('/')) return `https://image.tmdb.org/t/p/w500${v}`;
  return v;
};
export function MediaCard({
  item,
  isSaved,
  onNavigate,
  onToggleSave,
  progressPercent,
  variant = 'default',
  rank,
  subtitle,
  className = '',
  priority = false,
}: MediaCardProps) {
  const detailsPath = buildMediaPermalink(item);
  const watchPath =
    item.mediaType === 'tv' ? `/watch/tv/${item.id}/1/1` : `/watch/movie/${item.id}`;
  const typeBadge =
    item.category === 'anime' ? 'Anime' : item.mediaType === 'tv' ? 'TV' : 'Movie';

  // Type C: 16:9 Landscape Card (Continue Watching / Spotlight)
  if (variant === 'landscape') {
    return (
      <article className={`group flex flex-col ${className}`}>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#141F32] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#00E5FF]/65 group-hover:shadow-[0_14px_34px_-16px_rgba(0,168,255,0.65)]">
          <button
            type="button"
            onClick={() => onNavigate(watchPath)}
            aria-label={`Play ${item.title}`}
            className="block w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]"
          >
            <PosterArtwork
              item={item}
              useBackdrop
              priority={priority}
              className="aspect-video w-full"
            />
          </button>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14]/95 via-[#070B14]/25 to-transparent" />

          <button
            type="button"
            onClick={() => onNavigate(watchPath)}
            aria-label={`Resume ${item.title}`}
            className="absolute inset-0 m-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-[#070B14]/65 text-white backdrop-blur-md opacity-90 group-hover:bg-gradient-to-br group-hover:from-[#00A8FF] group-hover:to-[#00E5FF] group-hover:text-[#04101f] group-hover:border-transparent group-hover:scale-110 transition-all cursor-pointer shadow-lg"
          >
            <Play className="h-4 w-4 fill-current ml-0.5" aria-hidden="true" />
          </button>

          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{item.title}</p>
              <p className="truncate text-[11px] text-[#AAB6C8] tabular-nums">
                {subtitle || `${item.year > 0 ? item.year : typeBadge} · ${typeBadge}`}
              </p>
            </div>
            {item.rating !== null && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#20D99A] tabular-nums">
                <Star className="h-3 w-3 fill-[#20D99A] text-[#20D99A]" aria-hidden="true" />
                {item.rating.toFixed(1)}
              </span>
            )}
          </div>

          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
              <div
                className="h-full bg-gradient-to-r from-[#00A8FF] to-[#00E5FF]"
                style={{width: `${Math.min(100, Math.max(3, progressPercent))}%`}}
              />
            </div>
          )}
        </div>
      </article>
    );
  }

  // Type B: Top 10 Ranked Card
  if (variant === 'top10' && typeof rank === 'number') {
    return (
      <article className={`group relative flex items-end ${className}`}>
        <span
          aria-hidden="true"
          className="top10-numeral select-none shrink-0 -mr-4 pb-6 text-[84px] sm:text-[104px] z-0 transition-transform duration-200 group-hover:scale-105"
        >
          {rank}
        </span>

        <div className="relative z-10 flex flex-1 min-w-0 flex-col">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#141F32] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#00E5FF]/70 group-hover:shadow-[0_16px_38px_-16px_rgba(0,168,255,0.6)]">
            <button
              type="button"
              onClick={() => onNavigate(detailsPath)}
              className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]"
              aria-label={`Rank ${rank}: ${item.title}`}
            >
              <PosterArtwork item={item} priority={priority} className="aspect-[2/3] w-full" />
            </button>

            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1.5 bg-gradient-to-t from-[#070B14]/95 via-[#070B14]/65 to-transparent p-2.5 pt-8 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={() => onNavigate(watchPath)}
                className="btn-primary h-7 px-2.5 text-[11px] whitespace-nowrap shrink-0"
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                Watch
              </button>
              <button
                type="button"
                onClick={() => onToggleSave(item)}
                aria-label={isSaved ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
                className="btn-icon h-7 w-7"
              >
                {isSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5 text-[#20D99A]" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="mt-2 space-y-0.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate(detailsPath)}
              className="block max-w-full truncate text-left text-sm font-bold text-slate-900 dark:text-white hover:text-[#00E5FF] transition-colors cursor-pointer"
            >
              {item.title}
            </button>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#AAB6C8] tabular-nums truncate">
              {item.rating !== null && (
                <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-[#20D99A]">
                  <Star className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
                  {item.rating.toFixed(1)}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span>{typeBadge}</span>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Type A: Standard 2:3 Poster Card
  return (
    <article className={`group flex flex-col ${className}`}>
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-100 dark:bg-[#141F32] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#00E5FF]/65 group-hover:shadow-[0_16px_38px_-18px_rgba(0,168,255,0.65)]">
        <button
          type="button"
          onClick={() => onNavigate(detailsPath)}
          className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]"
          aria-label={`Open details for ${item.title}`}
        >
          <PosterArtwork item={item} priority={priority} className="aspect-[2/3] w-full" />
        </button>

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1.5 bg-gradient-to-t from-[#070B14]/95 via-[#070B14]/65 to-transparent p-2.5 pt-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => onNavigate(watchPath)}
            className="btn-primary h-7 px-2.5 text-[11px] whitespace-nowrap shrink-0"
          >
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            Watch
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate(detailsPath)}
              aria-label={`More info for ${item.title}`}
              className="btn-icon h-7 w-7"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              aria-label={isSaved ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
              className="btn-icon h-7 w-7"
            >
              {isSaved ? (
                <BookmarkCheck className="h-3.5 w-3.5 text-[#20D99A]" aria-hidden="true" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
            <div
              className="h-full bg-gradient-to-r from-[#00A8FF] to-[#00E5FF]"
              style={{width: `${Math.min(100, Math.max(3, progressPercent))}%`}}
            />
          </div>
        )}
      </div>

      <div className="mt-2.5 space-y-0.5 min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#AAB6C8] tabular-nums truncate">
          {item.rating !== null && (
            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-[#20D99A] font-semibold">
              <Star className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
              {item.rating.toFixed(1)}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span>{item.year > 0 ? item.year : '—'}</span>
          <span aria-hidden="true">·</span>
          <span>{typeBadge}</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(detailsPath)}
          className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-[#00E5FF] transition-colors cursor-pointer"
        >
          {item.title}
        </button>
      </div>
    </article>
  );
}
