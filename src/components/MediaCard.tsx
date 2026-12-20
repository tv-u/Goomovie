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
        <div className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-[#171F2A] transition-all duration-200 group-hover:border-[#00A8E1]/60">
          <button
            type="button"
            onClick={() => onNavigate(watchPath)}
            aria-label={`Play ${item.title}`}
            className="block w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E1]"
          >
            <PosterArtwork
              item={item}
              useBackdrop
              priority={priority}
              className="aspect-video w-full"
            />
          </button>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B10]/90 via-[#080B10]/20 to-transparent" />

          <button
            type="button"
            onClick={() => onNavigate(watchPath)}
            aria-label={`Resume ${item.title}`}
            className="absolute inset-0 m-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-[#080B10]/60 text-white backdrop-blur-md opacity-90 group-hover:bg-[#00A8E1] group-hover:border-[#00A8E1] group-hover:scale-105 transition-all cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current ml-0.5" aria-hidden="true" />
          </button>

          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{item.title}</p>
              <p className="truncate text-[11px] text-[#A7B0BD] tabular-nums">
                {subtitle || `${item.year > 0 ? item.year : typeBadge} · ${typeBadge}`}
              </p>
            </div>
            {item.rating !== null && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#B8F35A] tabular-nums">
                <Star className="h-3 w-3 fill-[#B8F35A] text-[#B8F35A]" aria-hidden="true" />
                {item.rating.toFixed(1)}
              </span>
            )}
          </div>

          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
              <div
                className="h-full bg-[#00A8E1]"
                style={{width: `${Math.min(100, Math.max(3, progressPercent))}%`}}
              />
            </div>
          )}
        </div>
      </article>
    );
  }

  // Type B: Top 10 Ranked Card (Netflix-style big numeral + 2:3 poster)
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
          <div className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-[#171F2A] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#00A8E1]/60">
            <button
              type="button"
              onClick={() => onNavigate(detailsPath)}
              className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E1]"
              aria-label={`Rank ${rank}: ${item.title}`}
            >
              <PosterArtwork item={item} priority={priority} className="aspect-[2/3] w-full" />
            </button>

            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1.5 bg-gradient-to-t from-[#080B10]/95 via-[#080B10]/60 to-transparent p-2.5 pt-8 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={() => onNavigate(watchPath)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#00A8E1] px-2.5 py-1.5 text-[11px] font-semibold text-[#080B10] hover:bg-[#0092c4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                Watch
              </button>
              <button
                type="button"
                onClick={() => onToggleSave(item)}
                aria-label={isSaved ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#101720]/90 text-white hover:bg-[#171F2A] transition-colors cursor-pointer"
              >
                {isSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5 text-[#B8F35A]" aria-hidden="true" />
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
              className="block max-w-full truncate text-left text-sm font-semibold text-zinc-900 dark:text-white hover:text-[#00A8E1] transition-colors cursor-pointer"
            >
              {item.title}
            </button>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-[#A7B0BD] tabular-nums truncate">
              {item.rating !== null && (
                <span className="inline-flex items-center gap-0.5 font-medium text-zinc-700 dark:text-[#B8F35A]">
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

  // Type A: Standard 2:3 Poster Card (default & shelf)
  return (
    <article className={`group flex flex-col ${className}`}>
      <div className="relative overflow-hidden rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-100 dark:bg-[#171F2A] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#00A8E1]/60">
        <button
          type="button"
          onClick={() => onNavigate(detailsPath)}
          className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E1]"
          aria-label={`Open details for ${item.title}`}
        >
          <PosterArtwork item={item} priority={priority} className="aspect-[2/3] w-full" />
        </button>

        {/* Bottom quick actions visible on hover/focus */}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1.5 bg-gradient-to-t from-[#080B10]/95 via-[#080B10]/65 to-transparent p-2.5 pt-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => onNavigate(watchPath)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#00A8E1] px-2.5 py-1.5 text-[11px] font-semibold text-[#080B10] hover:bg-[#0092c4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            Watch
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigate(detailsPath)}
              aria-label={`More info for ${item.title}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#101720]/90 text-white hover:bg-[#171F2A] transition-colors cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              aria-label={isSaved ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#101720]/90 text-white hover:bg-[#171F2A] transition-colors cursor-pointer"
            >
              {isSaved ? (
                <BookmarkCheck className="h-3.5 w-3.5 text-[#B8F35A]" aria-hidden="true" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {typeof progressPercent === 'number' && progressPercent > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
            <div
              className="h-full bg-[#00A8E1]"
              style={{width: `${Math.min(100, Math.max(3, progressPercent))}%`}}
            />
          </div>
        )}
      </div>

      <div className="mt-2.5 space-y-0.5 min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-[#A7B0BD] tabular-nums truncate">
          {item.rating !== null && (
            <span className="inline-flex items-center gap-0.5 text-zinc-700 dark:text-[#B8F35A] font-medium">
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
          className="block max-w-full truncate text-left text-sm font-medium text-zinc-900 dark:text-white hover:text-[#00A8E1] dark:hover:text-[#00A8E1] transition-colors cursor-pointer"
        >
          {item.title}
        </button>
      </div>
    </article>
  );
}
