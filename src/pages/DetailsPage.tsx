import {Bookmark, BookmarkCheck, ChevronRight, Play} from 'lucide-react';
import {useState} from 'react';
import {MediaCard} from '../components/MediaCard';
import {PosterArtwork} from '../components/PosterArtwork';
import {COUNTRY_LABELS, getGenreSlug} from '../data/catalog';
import {buildFrameXTVEmbedUrl} from '../lib/framextv';
import type {MediaItem} from '../types';

interface DetailsPageProps {
  item: MediaItem;
  catalog: MediaItem[];
  isSaved: boolean;
  myListIds: Set<string>;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
}

export function DetailsPage({
  item,
  catalog,
  isSaved,
  myListIds,
  onNavigate,
  onToggleSave,
}: DetailsPageProps) {
  const [selectedSeason, setSelectedSeason] = useState<number>(
    item.seasons?.[0]?.seasonNumber ?? 1,
  );

  const activeSeason = item.seasons?.find((s) => s.seasonNumber === selectedSeason);
  const episodes = activeSeason
    ? Array.from({length: activeSeason.episodeCount}, (_, i) => i + 1)
    : [];

  const similar = catalog
    .filter(
      (candidate) =>
        candidate.id !== item.id &&
        (candidate.category === item.category ||
          candidate.genres.some((g) => item.genres.includes(g))),
    )
    .slice(0, 6);

  const watchUrl =
    item.mediaType === 'tv'
      ? `/watch/tv/${item.id}/${selectedSeason}/1`
      : `/watch/movie/${item.id}`;

  const documentedEmbed = buildFrameXTVEmbedUrl({
    mediaType: item.mediaType,
    tmdbId: item.id,
    season: item.mediaType === 'tv' ? selectedSeason : undefined,
    episode: item.mediaType === 'tv' ? 1 : undefined,
    autoplay: true,
    muted: false,
    progress: true,
    skipIntro: true,
    episodeSelector: item.mediaType === 'tv',
    nextEpisode: item.mediaType === 'tv',
    color: 'e50914',
  });

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
        <button type="button" onClick={() => onNavigate('/')} className="hover:text-zinc-900 dark:hover:text-white cursor-pointer">
          Home
        </button>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <button
          type="button"
          onClick={() =>
            onNavigate(item.category === 'anime' ? '/anime' : item.mediaType === 'tv' ? '/tv' : '/movies')
          }
          className="hover:text-zinc-900 dark:hover:text-white cursor-pointer"
        >
          {item.category === 'anime' ? 'Anime' : item.mediaType === 'tv' ? 'TV Series' : 'Movies'}
        </button>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-zinc-900 dark:text-zinc-200">{item.title}</span>
      </nav>

      {/* Main Details Split */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
        <div className="md:col-span-4 lg:col-span-3">
          <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#121216]">
            <PosterArtwork item={item} priority className="aspect-[3/4] w-full" />
          </div>
        </div>

        <div className="md:col-span-8 lg:col-span-9 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              <span>{item.year > 0 ? item.year : 'Release date TBC'}</span>
              <span aria-hidden="true">·</span>
              <span>{COUNTRY_LABELS[item.country] || item.country}</span>
              {item.runtimeMinutes && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {Math.floor(item.runtimeMinutes / 60)}h {item.runtimeMinutes % 60}m
                  </span>
                </>
              )}
              {item.rating !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>TMDB {item.rating.toFixed(1)} / 10</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono">ID {item.id}</span>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
              {item.title}
            </h1>

            {item.directorOrCreator && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {item.mediaType === 'tv' ? 'Created by' : 'Directed by'}{' '}
                <span className="text-zinc-800 dark:text-zinc-200">{item.directorOrCreator}</span>
              </p>
            )}
          </div>

          <p className="max-w-3xl text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 sm:text-base">
            {item.overview}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {item.genres.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onNavigate(`/genre/${getGenreSlug(g)}`)}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] transition-colors cursor-pointer"
              >
                {g}
              </button>
            ))}
            {item.year > 0 && (
              <button
                type="button"
                onClick={() => onNavigate(`/year/${item.year}`)}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-mono text-zinc-700 dark:text-zinc-300 hover:border-[#E50914] transition-colors cursor-pointer"
              >
                {item.year}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(watchUrl)}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#00A8E1] px-6 text-sm font-bold text-[#080B10] hover:bg-[#0092c4] transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {item.mediaType === 'tv' ? `Watch S${selectedSeason} E1` : 'Watch Now'}
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#101720] px-5 text-sm font-medium text-zinc-900 dark:text-white hover:border-[#00A8E1] transition-colors cursor-pointer"
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4 text-[#B8F35A]" aria-hidden="true" />
                  In Watchlist
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  Add to Watchlist
                </>
              )}
            </button>
          </div>

          {item.animeNote && (
            <p className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#121216] p-3.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {item.animeNote}
            </p>
          )}

          {/* Transparent Embed Endpoint Reference */}
          {documentedEmbed && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-1.5">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                frameXTV Embed Format
              </p>
              <p className="break-all font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {documentedEmbed}
              </p>
              <p className="text-[11px] text-zinc-500">
                Presence in TMDB metadata does not guarantee stream availability on frameXTV.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Season & Episode Selector for TV / Anime */}
      {item.mediaType === 'tv' && item.seasons && item.seasons.length > 0 && (
        <section className="space-y-5 border-t border-zinc-200 dark:border-zinc-800 pt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Seasons & Episodes
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {item.seasons.map((season) => (
                <button
                  key={season.seasonNumber}
                  type="button"
                  onClick={() => setSelectedSeason(season.seasonNumber)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedSeason === season.seasonNumber
                      ? 'bg-[#E50914] text-white'
                      : 'bg-zinc-100 dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                  }`}
                >
                  S{season.seasonNumber}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {episodes.map((ep) => (
              <button
                key={ep}
                type="button"
                onClick={() => onNavigate(`/watch/tv/${item.id}/${selectedSeason}/${ep}`)}
                className="flex flex-col items-start rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 text-left hover:border-[#E50914] transition-colors cursor-pointer"
              >
                <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-white tabular-nums">
                  Episode {ep}
                </span>
                <span className="mt-1 text-[11px] text-zinc-500">
                  S{selectedSeason} · E{ep}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Similar Titles */}
      {similar.length > 0 && (
        <section className="space-y-5 border-t border-zinc-200 dark:border-zinc-800 pt-10">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Similar Titles
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {similar.map((sim) => (
              <MediaCard
                key={`sim-${sim.id}`}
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
