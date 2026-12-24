import {ArrowLeft, Bookmark, BookmarkCheck} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef} from 'react';
import {BannerAd} from '../components/BannerAd';
import {FrameXTVPlayer} from '../components/FrameXTVPlayer';
import {MediaCard} from '../components/MediaCard';
import {recordWatchTime} from '../lib/analytics';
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

  const lastProgressTimeRef = useRef<number | null>(null);
  const lastPostMessageAtRef = useRef<number>(0);

  // Reset delta tracker when switching title/episode
  useEffect(() => {
    lastProgressTimeRef.current = null;
    lastPostMessageAtRef.current = 0;
  }, [mediaType, tmdbId, season, episode]);

  // Real active-viewing heartbeat (30s) when embedded iframe does not emit postMessage progress
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastPostMessageAtRef.current < 25_000) return;
      recordWatchTime({
        mediaId: tmdbId,
        title: item?.title || `TMDB ${tmdbId}`,
        category: item?.category || mediaType,
        seconds: 30,
      });
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [mediaType, tmdbId, item]);

  const handleProgress = useCallback(
    (payload: {currentTime: number; duration: number; season?: number; episode?: number}) => {
      lastPostMessageAtRef.current = Date.now();
      const prev = lastProgressTimeRef.current;
      if (prev !== null && payload.currentTime > prev) {
        const delta = payload.currentTime - prev;
        if (delta >= 1 && delta <= 120) {
          recordWatchTime({
            mediaId: tmdbId,
            title: item?.title || `TMDB ${tmdbId}`,
            category: item?.category || mediaType,
            seconds: Math.round(delta),
          });
        }
      }
      lastProgressTimeRef.current = payload.currentTime;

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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-[#AAB6C8] hover:text-[#00E5FF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {item ? `Back to ${item.title}` : 'Back to Home'}
          </button>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {item?.title ?? `TMDB ${tmdbId}`}
            {mediaType === 'tv' && (
              <span className="ml-2 font-mono text-base font-semibold text-[#00E5FF]">
                S{season} E{episode}
              </span>
            )}
          </h1>
          {priorEntry && priorEntry.currentTime > 5 && (
            <p className="text-xs text-[#20D99A] font-mono tabular-nums">
              Resuming from saved position {formatTime(priorEntry.currentTime)}
            </p>
          )}
        </div>

        {item && (
          <button
            type="button"
            onClick={() => onToggleSave(item)}
            className="btn-secondary h-10 px-4 text-xs"
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="h-4 w-4 text-[#20D99A]" aria-hidden="true" />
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
          <aside className="xl:col-span-3 space-y-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Season {season} Episodes
              </h2>
              {item?.seasons && (
                <select
                  aria-label="Select season"
                  value={season}
                  onChange={(e) =>
                    onNavigate(`/watch/tv/${tmdbId}/${Number(e.target.value)}/1`)
                  }
                  className="rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-2 py-1 text-xs font-mono text-slate-900 dark:text-white"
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
                    className={`rounded-xl px-3 py-2 text-left text-xs font-mono tabular-nums transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f] font-bold shadow-[0_6px_16px_-6px_rgba(0,229,255,0.75)]'
                        : 'bg-slate-100 dark:bg-[#141F32] text-slate-700 dark:text-[#AAB6C8] border border-transparent hover:border-[#00A8FF]/50 hover:text-slate-900 dark:hover:text-white'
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
        <div className="max-w-3xl space-y-2 border-t border-slate-200 dark:border-white/10 pt-6">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Synopsis</h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
            {item.overview}
          </p>
          {item.animeNote && (
            <p className="pt-1 text-xs text-amber-700 dark:text-amber-300">{item.animeNote}</p>
          )}
        </div>
      )}

      <BannerAd slotId={`watch-${tmdbId}`} className="py-1" />

      {similar.length > 0 && (
        <section className="space-y-4 border-t border-slate-200 dark:border-white/10 pt-8">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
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
