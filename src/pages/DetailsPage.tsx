import {Bookmark, BookmarkCheck, ChevronRight, Play} from 'lucide-react';
import {useState} from 'react';
import {BannerAd} from '../components/BannerAd';
import {MediaCard} from '../components/MediaCard';
import {PosterArtwork} from '../components/PosterArtwork';
import {COUNTRY_LABELS, getGenreSlug} from '../data/catalog';
import {buildFrameXTVEmbedUrl} from '../lib/framextv';
import {buildMediaLongTailKeywords} from '../lib/seoKeywords';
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
    color: '00a8ff',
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
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-[#141F32] shadow-2xl">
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
                className="btn-secondary h-8 px-3 text-xs"
              >
                {g}
              </button>
            ))}
            {item.year > 0 && (
              <button
                type="button"
                onClick={() => onNavigate(`/year/${item.year}`)}
                className="btn-secondary h-8 px-3 font-mono text-xs"
              >
                {item.year}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(watchUrl)}
              className="btn-primary h-11 px-6 text-sm"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {item.mediaType === 'tv' ? `Watch S${selectedSeason} E1` : 'Watch Now'}
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(item)}
              className="btn-secondary h-11 px-5 text-sm"
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4 text-[#20D99A]" aria-hidden="true" />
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
            <p className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0D1422] p-3.5 text-xs leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
              {item.animeNote}
            </p>
          )}

          {/* Transparent Embed Endpoint Reference */}
          {documentedEmbed && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#00A8FF]/20 bg-white dark:bg-[#0D1422] p-4 space-y-1.5">
              <p className="text-xs font-bold text-slate-700 dark:text-white">
                frameXTV Embed Format
              </p>
              <p className="break-all font-mono text-[11px] text-[#00E5FF]">
                {documentedEmbed}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#AAB6C8]">
                Presence in TMDB metadata does not guarantee stream availability on frameXTV.
              </p>
            </div>
          )}

          <BannerAd slotId={`details-${item.id}`} className="mx-0 max-w-[500px] items-start px-0" />
        </div>
      </div>

      {/* Season & Episode Selector for TV / Anime */}
      {item.mediaType === 'tv' && item.seasons && item.seasons.length > 0 && (
        <section className="space-y-5 border-t border-slate-200 dark:border-white/10 pt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Seasons & Episodes
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {item.seasons.map((season) => (
                <button
                  key={season.seasonNumber}
                  type="button"
                  onClick={() => setSelectedSeason(season.seasonNumber)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    selectedSeason === season.seasonNumber
                      ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f]'
                      : 'bg-slate-100 dark:bg-[#141F32] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#AAB6C8] hover:border-[#00A8FF]/50'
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
                className="flex flex-col items-start rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-3 text-left hover:border-[#00E5FF]/70 hover:bg-[#141F32] transition-all cursor-pointer"
              >
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  Episode {ep}
                </span>
                <span className="mt-1 text-[11px] text-slate-500 dark:text-[#AAB6C8]">
                  S{selectedSeason} · E{ep}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Similar Titles */}
      {similar.length > 0 && (
        <section className="space-y-5 border-t border-slate-200 dark:border-white/10 pt-10">
          <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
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
      {/* Related Long-Tail Topics (SEO Crawlability) */}
      <section className="space-y-3 border-t border-slate-200 dark:border-white/10 pt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AAB6C8]">
          Related Search Topics
        </h2>
        <div className="flex flex-wrap gap-2">
          {buildMediaLongTailKeywords(item).map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => onNavigate(`/search?q=${encodeURIComponent(item.title)}`)}
              className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-[#0D1422] px-2.5 py-1 text-[11px] text-slate-600 dark:text-[#AAB6C8] hover:border-[#00E5FF]/50 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {kw}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
