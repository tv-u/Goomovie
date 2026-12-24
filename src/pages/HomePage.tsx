import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Star,
} from 'lucide-react';
import {Fragment, useEffect, useMemo, useState} from 'react';
import {BannerAd} from '../components/BannerAd';
import {LazyRail} from '../components/LazyRail';
import {MediaCard} from '../components/MediaCard';
import {HERO_BACKDROP} from '../data/catalog';
import {buildMediaPermalink} from '../lib/permalinks';
import {
  PROMO_BANNERS,
  buildThirtyRails,
  type LiveHomeFeeds,
  type PromoBannerDef,
} from '../lib/rails';
import {formatTime} from '../lib/storage';
import type {MediaItem, SiteLanguage, WatchHistoryEntry} from '../types';

interface HomePageProps {
  catalog: MediaItem[];
  liveFeeds: LiveHomeFeeds | null;
  myListIds: Set<string>;
  history: WatchHistoryEntry[];
  recentlyViewed: string[];
  tmdbLive: boolean;
  uiLang: SiteLanguage;
  onNavigate: (path: string) => void;
  onToggleSave: (item: MediaItem) => void;
  onRemoveHistory: (entry: WatchHistoryEntry) => void;
}

function PromoBannerCard({
  banner,
  mediaItem,
  onNavigate,
}: {
  banner: PromoBannerDef;
  mediaItem?: MediaItem;
  onNavigate: (path: string) => void;
}) {
  const isSuccess = banner.accent === 'lime';
  const bgImage = mediaItem?.backdrop || mediaItem?.poster || HERO_BACKDROP;

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-[#00A8FF]/25 bg-[#0D1422] shadow-[0_20px_60px_-28px_rgba(0,168,255,0.5)]"
      aria-label={banner.title}
    >
      <img
        src={bgImage}
        alt={`${banner.title} spotlight`}
        referrerPolicy="no-referrer"
        loading="eager"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-35"
      />
      <div
        className={`absolute inset-0 ${
          isSuccess
            ? 'bg-gradient-to-r from-[#070B14] via-[#070B14]/85 to-[#20D99A]/15'
            : 'bg-gradient-to-r from-[#070B14] via-[#070B14]/85 to-[#8758FF]/25'
        }`}
      />

      <div className="relative flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8 lg:px-10">
        <div className="max-w-2xl space-y-2">
          <p
            className={`text-xs font-bold uppercase tracking-wider ${
              isSuccess ? 'text-[#20D99A]' : 'text-[#00E5FF]'
            }`}
          >
            {banner.eyebrow}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {banner.title}
          </h3>
          <p className="text-sm leading-relaxed text-[#AAB6C8]">{banner.description}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(banner.ctaPath)}
          className={`${isSuccess ? 'btn-success' : 'btn-primary'} h-11 shrink-0 px-5 text-sm whitespace-nowrap`}
        >
          {banner.ctaLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

export function HomePage({
  catalog,
  liveFeeds,
  myListIds,
  history,
  recentlyViewed,
  onNavigate,
  onToggleSave,
}: HomePageProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // 5–8 real featured TMDB titles for the Hero Banner
  const heroSlides = useMemo(() => {
    const preferredIds = [
      '693134',
      '157336',
      '1399',
      '1396',
      '85937',
      '93405',
      '579974',
      '872585',
    ];
    const fromLive = (liveFeeds?.trending || []).filter((i) => i.backdrop);
    if (fromLive.length >= 5) return fromLive.slice(0, 7);

    const curated = preferredIds
      .map((id) => catalog.find((item) => item.id === id))
      .filter((item): item is MediaItem => Boolean(item));
    return curated.length >= 5 ? curated : catalog.slice(0, 6);
  }, [catalog, liveFeeds]);

  const activeSlide = heroSlides[slideIndex % Math.max(1, heroSlides.length)];
  const heroSaved = activeSlide ? myListIds.has(activeSlide.id) : false;

  // Automatic rotating slider respecting prefers-reduced-motion
  useEffect(() => {
    if (heroSlides.length <= 1 || paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % heroSlides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, paused]);

  const historyMap = useMemo(() => {
    const map = new Map<string, WatchHistoryEntry>();
    for (const h of history) {
      if (!map.has(h.id)) map.set(h.id, h);
    }
    return map;
  }, [history]);

  const rails = useMemo(
    () =>
      buildThirtyRails({
        catalog,
        history,
        recentlyViewed,
        liveFeeds,
      }),
    [catalog, history, recentlyViewed, liveFeeds],
  );

  const byId = useMemo(() => new Map(catalog.map((i) => [i.id, i])), [catalog]);
  const promoByRail = useMemo(
    () => new Map(PROMO_BANNERS.map((b) => [b.afterRailNumber, b])),
    [],
  );

  const posterCardWidth =
    'w-[43%] min-w-[144px] sm:w-[29%] md:w-[21%] lg:w-[calc((100%-80px)/6)] xl:w-[calc((100%-96px)/7)] shrink-0 snap-start';
  const top10CardWidth =
    'w-[62%] min-w-[200px] sm:w-[40%] md:w-[30%] lg:w-[23%] xl:w-[19%] shrink-0 snap-start';
  const landscapeCardWidth =
    'w-[78%] min-w-[240px] sm:w-[46%] md:w-[32%] lg:w-[24%] shrink-0 snap-start';

  return (
    <div className="space-y-10 pb-6">
      {/* Cinematic Full-Bleed Hero Banner (5–8 Rotating Slides) */}
      {activeSlide && (
        <section
          className="relative overflow-hidden border-b border-white/10 bg-[#070B14]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          aria-label="Featured spotlight"
        >
          <img
            key={activeSlide.id}
            src={activeSlide.backdrop || activeSlide.poster || HERO_BACKDROP}
            alt={`${activeSlide.title} widescreen backdrop`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-75 transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/45 to-[#070B14]/25" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/95 via-[#070B14]/65 to-[#8758FF]/15" />
          <div className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-[#00A8FF]/15 blur-3xl" />

          <div className="relative mx-auto flex min-h-[430px] sm:min-h-[500px] lg:min-h-[560px] max-w-[1440px] flex-col justify-end px-4 pb-12 pt-20 sm:px-6 lg:px-8 lg:pb-16">
            <div className="max-w-2xl space-y-4">
              {/* Metadata Row */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#AAB6C8] tabular-nums">
                <span className="rounded-md bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#04101f]">
                  {activeSlide.category === 'anime'
                    ? 'Anime'
                    : activeSlide.mediaType === 'tv'
                      ? 'TV Series'
                      : 'Movie'}
                </span>
                {activeSlide.year > 0 && <span className="text-white">{activeSlide.year}</span>}
                {activeSlide.rating !== null && (
                  <span className="inline-flex items-center gap-1 text-[#20D99A] font-bold">
                    <Star className="h-3.5 w-3.5 fill-[#20D99A]" aria-hidden="true" />
                    {activeSlide.rating.toFixed(1)} TMDB
                  </span>
                )}
                {activeSlide.runtimeMinutes && (
                  <span>
                    {Math.floor(activeSlide.runtimeMinutes / 60)}h {activeSlide.runtimeMinutes % 60}m
                  </span>
                )}
                {activeSlide.seasons && activeSlide.seasons.length > 0 && (
                  <span>
                    {activeSlide.seasons.length}{' '}
                    {activeSlide.seasons.length === 1 ? 'Season' : 'Seasons'}
                  </span>
                )}
                {activeSlide.genres.length > 0 && (
                  <span className="text-[#c4b0ff]">{activeSlide.genres.slice(0, 3).join(' · ')}</span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.05] drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
                {activeSlide.title}
              </h1>

              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-200 line-clamp-3">
                {activeSlide.overview}
              </p>

              {/* Hero Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      activeSlide.mediaType === 'tv'
                        ? `/watch/tv/${activeSlide.id}/1/1`
                        : `/watch/movie/${activeSlide.id}`,
                    )
                  }
                  className="btn-primary h-11 px-6 text-sm whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Watch Now
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(buildMediaPermalink(activeSlide))}
                  className="btn-secondary h-11 px-5 text-sm whitespace-nowrap"
                >
                  <Info className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
                  More Info
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSave(activeSlide)}
                  className="btn-secondary h-11 px-4 text-sm whitespace-nowrap"
                >
                  {heroSaved ? (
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
            </div>

            {/* Slide Controls & Pagination */}
            <div className="mt-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2" role="tablist" aria-label="Featured slides">
                {heroSlides.map((slide, idx) => {
                  const isActive = idx === slideIndex % heroSlides.length;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Slide ${idx + 1}: ${slide.title}`}
                      onClick={() => setSlideIndex(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        isActive
                          ? 'w-9 bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF]'
                          : 'w-2.5 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                  }
                  aria-label="Previous hero slide"
                  className="btn-icon h-9 w-9 rounded-full"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIndex((prev) => (prev + 1) % heroSlides.length)}
                  aria-label="Next hero slide"
                  className="btn-icon h-9 w-9 rounded-full"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 30 Configurable OTT Rails + 6 Promotional Spotlight Banners */}
      <div className="mx-auto max-w-[1440px] space-y-10 px-4 sm:px-6 lg:px-8">
        {rails.map((rail) => {
          const banner = promoByRail.get(rail.number);
          return (
            <Fragment key={rail.id}>
              <LazyRail
                id={rail.id}
                title={rail.title}
                itemCount={rail.items.length}
                eager={rail.eager}
                skeletonType={rail.cardKind}
                viewAllLabel="View All"
                onViewAll={rail.viewAllPath ? () => onNavigate(rail.viewAllPath!) : undefined}
              >
                {rail.items.map((item, idx) => {
                  const hist = historyMap.get(item.id);
                  const pct =
                    hist && hist.duration > 0
                      ? Math.min(100, Math.round((hist.currentTime / hist.duration) * 100))
                      : undefined;
                  const subtitle =
                    rail.cardKind === 'landscape' && hist
                      ? hist.mediaType === 'tv'
                        ? `S${hist.season ?? 1} · E${hist.episode ?? 1}${
                            hist.currentTime > 0 ? ` · ${formatTime(hist.currentTime)}` : ''
                          }`
                        : hist.currentTime > 0
                          ? `Paused at ${formatTime(hist.currentTime)}`
                          : 'Resume Movie'
                      : undefined;

                  return (
                    <MediaCard
                      key={`${rail.id}-${item.mediaType}-${item.id}`}
                      item={item}
                      variant={
                        rail.cardKind === 'top10'
                          ? 'top10'
                          : rail.cardKind === 'landscape'
                            ? 'landscape'
                            : 'shelf'
                      }
                      rank={rail.cardKind === 'top10' ? idx + 1 : undefined}
                      subtitle={subtitle}
                      progressPercent={pct}
                      priority={Boolean(rail.eager && idx < 4)}
                      className={
                        rail.cardKind === 'top10'
                          ? top10CardWidth
                          : rail.cardKind === 'landscape'
                            ? landscapeCardWidth
                            : posterCardWidth
                      }
                      isSaved={myListIds.has(item.id)}
                      onNavigate={onNavigate}
                      onToggleSave={onToggleSave}
                    />
                  );
                })}
              </LazyRail>

              {banner && (
                <PromoBannerCard
                  banner={banner}
                  mediaItem={byId.get(banner.mediaId)}
                  onNavigate={onNavigate}
                />
              )}

              {(rail.number === '02' || rail.number === '08') && (
                <BannerAd slotId={`home-rail-${rail.number}`} className="my-2" />
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
