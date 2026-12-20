import {ArrowLeft, Bookmark, BookmarkCheck} from 'lucide-react';
import {useCallback, useMemo} from 'react';
import {FrameXTVPlayer} from '../components/FrameXTVPlayer';
import {MediaCard} from '../components/MediaCard';
import {buildMediaPermalink} from '../lib/permalinks';
import {formatTime} from '../lib/storage';
import type {MediaItem, MediaType, UserPreferences, WatchHistoryEntry} from '../types';

interface WatchPageProps {
  mediaType: MediaType;
  tmdbId: string;
  season?: number;
  episode?: number;
  catalog: MediaItem[];
  history: WatchHistoryEntry[];
  myListIds: Set<string>;
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onRecordProgress: (entry: WatchHistoryEntry) => void;
  onToggleSave: (item: MediaItem) => void;
  onNavigate: (path: string) => void;
}

export function WatchPage({
  mediaType,
  tmdbId,
  season = 1,
  episode = 1,
  catalog,
  history,
  myListIds,
  prefs,
  onUpdatePrefs,
  onRecordProgress,
  onToggleSave,
  onNavigate,
}: WatchPageProps) {
  const item = useMemo(
    () => catalog.find((c) => c.id === tmdbId),
    [catalog, tmdbId],
  );

  const priorEntry = useMemo(
    () =>
      history.find(
        (h) =>
          h.mediaType === mediaType &&
          h.id === tmdbId &&
          (mediaType === 'movie' || (h.season === season && h.episode === episode)),
      ),
    [history, mediaType, tmdbId, season, episode],
  );

  const isSaved = item ? myListIds.has(item.id) : false;
  const activeSeasonMeta = item?.seasons?.find((s) => s.seasonNumber === season);
  const episodes = activeSeasonMeta
    ? Array.from({length: activeSeasonMeta.episodeCount}, (_, i) => i + 1)
    : Array.from({length: 12}, (_, i) => i + 1);

  const similar = catalog
    .filter((c) => c.id !== tmdbId && c.mediaType === mediaType)
    .slice(0, 6);

  const handleProgress = useCallback(
    (payload: {currentTime: number; duration: number; season?: number; episode?: number}) => {
      onRecordProgress({
        mediaType,
        id: tmdbId,
        slug: item?.slug || tmdbId,
        title: item?.title || `TMDB ${tmdbId}`,
        category: item?.category || mediaType,
        poster: item?.poster || '',
        season: mediaType === 'tv' ? payload.season ?? season : undefined,
        episode: mediaType === 'tv' ? payload.episode ?? episode : undefined,
        currentTime: payload.currentTime,
        duration: payload.duration,
        updatedAt: Date.now(),
      });
    },
    [mediaType, tmdbId, item, season, episode, onRecordProgress],
  );

  const handleEpisodeChange = useCallback(
    (nextSeason: number, nextEpisode: number) => {
      if (nextSeason !== season || nextEpisode !== episode) {
        onNavigate(`/watch/tv/${tmdbId}/${nextSeason}/${nextEpisode}`);
      }
    },
    [tmdbId, season, episode, onNavigate],
  );

  return (
    <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() =>
              item ? onNavigate(buildMediaPermalink(item)) : onNavigate('/')
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-[#E50914] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {item ? `Back to ${item.title}` : 'Back to Home'}
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
            {item?.title ?? `TMDB ${tmdbId}`}
            {mediaType === 'tv' && (
              <span className="ml-2 font-mono text-base font-medium text-zinc-500 dark:text-zinc-400">
                S{season} E{episode}
              </span>
            )}
          </h1>
          {priorEntry && priorEntry.currentTime > 5 && (
            <p className="text-xs text-zinc-500 font-mono tabular-nums">
              Resuming from saved position {formatTime(priorEntry.currentTime)}
            </p>
          )}
        </div>

        {item && (
          <button
            type="button"
            onClick={() => onToggleSave(item)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:border-[#E50914] transition-colors cursor-pointer"
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
                Saved in My List
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                Add to My List
              </>
            )}
          </button>
        )}
      </div>

      {/* Main Player + Optional TV Episode Sidebar */}
      <div className={mediaType === 'tv' ? 'grid grid-cols-1 gap-6 xl:grid-cols-12' : ''}>
        <div className={mediaType === 'tv' ? 'xl:col-span-9' : ''}>
          <FrameXTVPlayer
            mediaType={mediaType}
            tmdbId={tmdbId}
            item={item}
            season={season}
            episode={episode}
            startTime={priorEntry?.currentTime ?? 0}
            prefs={prefs}
            onUpdatePrefs={onUpdatePrefs}
            onProgress={handleProgress}
            onEpisodeChange={handleEpisodeChange}
            onNavigate={onNavigate}
          />
        </div>

        {mediaType === 'tv' && (
          <aside className="xl:col-span-3 space-y-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Season {season} Episodes
              </h2>
              {item?.seasons && (
                <select
                  aria-label="Select season"
                  value={season}
                  onChange={(e) =>
                    onNavigate(`/watch/tv/${tmdbId}/${Number(e.target.value)}/1`)
                  }
                  className="rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-2 py-1 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                >
                  {item.seasons.map((s) => (
                    <option key={s.seasonNumber} value={s.seasonNumber}>
                      S{s.seasonNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="cinema-scroll grid max-h-[420px] grid-cols-3 gap-2 overflow-y-auto pr-1 xl:grid-cols-2">
              {episodes.map((ep) => {
                const active = ep === episode;
                return (
                  <button
                    key={ep}
                    type="button"
                    onClick={() => onNavigate(`/watch/tv/${tmdbId}/${season}/${ep}`)}
                    className={`rounded-lg px-3 py-2 text-left text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E50914] text-white font-semibold'
                        : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    Ep {ep}
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {item?.overview && (
        <div className="max-w-3xl space-y-2 border-t border-zinc-200 dark:border-zinc-800 pt-6">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Synopsis</h2>
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {item.overview}
          </p>
          {item.animeNote && (
            <p className="pt-1 text-xs text-amber-700 dark:text-amber-400">{item.animeNote}</p>
          )}
        </div>
      )}

      {similar.length > 0 && (
        <section className="space-y-4 border-t border-zinc-200 dark:border-zinc-800 pt-8">
          <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
            More Like This
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {similar.map((sim) => (
              <MediaCard
                key={`watch-sim-${sim.id}`}
                item={sim}
                isSaved={myListIds.has(sim.id)}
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
