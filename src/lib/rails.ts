import {matchesGenreFilter} from '../data/catalog';
import type {MediaItem, WatchHistoryEntry} from '../types';

export type RailCardKind = 'poster' | 'top10' | 'landscape';

export interface HomepageRailDef {
  id: string;
  number: string;
  title: string;
  cardKind: RailCardKind;
  viewAllPath?: string;
  eager?: boolean;
  items: MediaItem[];
}

export interface PromoBannerDef {
  afterRailNumber: string;
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaPath: string;
  mediaId: string;
  accent: 'blue' | 'lime';
}

export function dedupeMedia(items: MediaItem[]): MediaItem[] {
  const seen = new Set<string>();
  const out: MediaItem[] = [];
  for (const item of items) {
    const key = `${item.mediaType}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export const PROMO_BANNERS: PromoBannerDef[] = [
  {
    afterRailNumber: '05',
    id: 'promo-trending-week',
    eyebrow: 'Spotlight',
    title: 'Trending This Week',
    description:
      'Explore the highest-momentum films and series synced from TMDB metadata with direct watch links and canonical pages.',
    ctaLabel: 'Explore Movies',
    ctaPath: '/movies',
    mediaId: '693134',
    accent: 'blue',
  },
  {
    afterRailNumber: '10',
    id: 'promo-anime-universe',
    eyebrow: 'Collection',
    title: 'Anime Universe',
    description:
      'Jump into critically acclaimed Japanese animation series and theatrical features with verified TMDB episode mapping.',
    ctaLabel: 'Browse Anime',
    ctaPath: '/anime',
    mediaId: '85937',
    accent: 'lime',
  },
  {
    afterRailNumber: '15',
    id: 'promo-kdrama',
    eyebrow: 'Regional Spotlight',
    title: 'Korean Drama Collection',
    description:
      'Global thrillers, dramas, and award-honored Korean cinema and television with multi-language audio tags.',
    ctaLabel: 'Open K-Drama',
    ctaPath: '/kdrama',
    mediaId: '93405',
    accent: 'blue',
  },
  {
    afterRailNumber: '20',
    id: 'promo-hollywood',
    eyebrow: 'World Cinema',
    title: 'Hollywood Spotlight',
    description:
      'Large-scale sci-fi, modern noir, and iconic multi-season dramas curated for widescreen streaming.',
    ctaLabel: 'View Hollywood',
    ctaPath: '/country/US',
    mediaId: '157336',
    accent: 'lime',
  },
  {
    afterRailNumber: '25',
    id: 'promo-bollywood',
    eyebrow: 'Indian Cinema',
    title: 'Bollywood Specials',
    description:
      'Discover popular Hindi, Telugu, and pan-Indian blockbusters paired with Hindi audio tags and canonical URLs.',
    ctaLabel: 'Explore India',
    ctaPath: '/country/IN',
    mediaId: '579974',
    accent: 'blue',
  },
  {
    afterRailNumber: '29',
    id: 'promo-critics',
    eyebrow: 'Curated Selection',
    title: 'Critically Acclaimed Cinema',
    description:
      'Timeless classics and top-rated modern storytelling spanning five decades across global film industries.',
    ctaLabel: 'Browse Collections',
    ctaPath: '/collections',
    mediaId: '238',
    accent: 'lime',
  },
];

export interface LiveHomeFeeds {
  trending?: MediaItem[];
  popularMovies?: MediaItem[];
  nowPlaying?: MediaItem[];
  upcoming?: MediaItem[];
  popularTv?: MediaItem[];
  topMovies?: MediaItem[];
  topTv?: MediaItem[];
  hollywood?: MediaItem[];
  bollywood?: MediaItem[];
  indian?: MediaItem[];
  anime?: MediaItem[];
  kdrama?: MediaItem[];
}

export function buildThirtyRails(params: {
  catalog: MediaItem[];
  history: WatchHistoryEntry[];
  recentlyViewed: string[];
  liveFeeds: LiveHomeFeeds | null;
}): HomepageRailDef[] {
  const {catalog, history, recentlyViewed, liveFeeds} = params;
  const byRating = (list: MediaItem[]) =>
    [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  const byNewest = (list: MediaItem[]) =>
    [...list].sort((a, b) =>
      (b.releaseDate || String(b.year)).localeCompare(a.releaseDate || String(a.year)),
    );

  const movies = catalog.filter((i) => i.mediaType === 'movie');
  const tv = catalog.filter((i) => i.mediaType === 'tv');
  const byId = new Map(catalog.map((i) => [i.id, i]));

  // Rail 01: Continue Watching (strictly real LocalStorage history)
  const continueItems: MediaItem[] = [];
  for (const h of history) {
    const match = byId.get(h.id);
    if (match) {
      continueItems.push(match);
    } else {
      continueItems.push({
        id: h.id,
        slug: h.slug,
        title: h.title,
        mediaType: h.mediaType,
        category: h.category,
        overview: '',
        year: 0,
        releaseDate: '',
        rating: null,
        genres: [],
        country: '',
        language: 'EN',
        poster: h.poster,
        backdrop: h.poster,
        palette: ['#141F32', '#070B14'],
        source: 'curated',
      });
    }
  }

  // Rail 30: Recently Viewed (strictly real LocalStorage slugs)
  const recentItems: MediaItem[] = recentlyViewed
    .map((slug) => catalog.find((c) => c.slug === slug))
    .filter((i): i is MediaItem => Boolean(i));

  const mergeWithFallback = (live: MediaItem[] | undefined, fallback: MediaItem[]) =>
    dedupeMedia(live && live.length > 0 ? [...live, ...fallback] : fallback).slice(0, 30);

  const trendingAll = mergeWithFallback(
    liveFeeds?.trending,
    [...catalog].sort((a, b) => {
      const score = (x: MediaItem) => (x.rating ?? 7) + (x.year >= 2022 ? 0.8 : x.year >= 2016 ? 0.3 : 0);
      return score(b) - score(a);
    }),
  );

  const trendingMovies = dedupeMedia(
    (liveFeeds?.trending || []).filter((i) => i.mediaType === 'movie').concat(byNewest(movies)),
  ).slice(0, 10);

  const currentYear = new Date().getFullYear();

  return [
    {
      id: 'continue-watching',
      number: '01',
      title: 'Continue Watching',
      cardKind: 'landscape',
      viewAllPath: '/history',
      eager: true,
      items: dedupeMedia(continueItems).slice(0, 12),
    },
    {
      id: 'trending-worldwide',
      number: '02',
      title: 'Trending Worldwide',
      cardKind: 'poster',
      viewAllPath: '/movies',
      eager: true,
      items: trendingAll,
    },
    {
      id: 'top-10-movies',
      number: '03',
      title: 'Top 10 Movies',
      cardKind: 'top10',
      viewAllPath: '/movies',
      eager: true,
      items: trendingMovies,
    },
    {
      id: 'featured-movies',
      number: '04',
      title: 'Featured Movies',
      cardKind: 'poster',
      viewAllPath: '/movies',
      eager: true,
      items: dedupeMedia(movies.filter((m) => (m.rating ?? 0) >= 8.0)).slice(0, 16),
    },
    {
      id: 'popular-movies',
      number: '05',
      title: 'Popular Movies',
      cardKind: 'poster',
      viewAllPath: '/movies',
      items: mergeWithFallback(liveFeeds?.popularMovies, byRating(movies)),
    },
    {
      id: 'latest-releases',
      number: '06',
      title: 'Latest Movie Releases',
      cardKind: 'poster',
      viewAllPath: '/movies',
      items: mergeWithFallback(liveFeeds?.nowPlaying, byNewest(movies)),
    },
    {
      id: 'upcoming-movies',
      number: '07',
      title: 'Upcoming Movies',
      cardKind: 'poster',
      viewAllPath: '/movies',
      items: mergeWithFallback(
        liveFeeds?.upcoming,
        byNewest(movies.filter((m) => m.year >= currentYear - 2)),
      ),
    },
    {
      id: 'popular-tv',
      number: '08',
      title: 'Popular TV Shows',
      cardKind: 'poster',
      viewAllPath: '/tv',
      items: mergeWithFallback(liveFeeds?.popularTv, byRating(tv.filter((s) => s.category !== 'anime'))),
    },
    {
      id: 'top-rated-movies',
      number: '09',
      title: 'Top Rated Movies',
      cardKind: 'poster',
      viewAllPath: '/movies',
      items: mergeWithFallback(liveFeeds?.topMovies, byRating(movies)),
    },
    {
      id: 'top-rated-tv',
      number: '10',
      title: 'Top Rated TV Shows',
      cardKind: 'poster',
      viewAllPath: '/tv',
      items: mergeWithFallback(liveFeeds?.topTv, byRating(tv)),
    },
    {
      id: 'hollywood-movies',
      number: '11',
      title: 'Hollywood Movies',
      cardKind: 'poster',
      viewAllPath: '/country/US',
      items: mergeWithFallback(
        liveFeeds?.hollywood,
        byRating(movies.filter((m) => m.country === 'US')),
      ),
    },
    {
      id: 'bollywood-movies',
      number: '12',
      title: 'Bollywood Movies',
      cardKind: 'poster',
      viewAllPath: '/country/IN',
      items: mergeWithFallback(
        liveFeeds?.bollywood,
        byRating(movies.filter((m) => m.country === 'IN' && m.language === 'HI')),
      ),
    },
    {
      id: 'indian-cinema',
      number: '13',
      title: 'Indian Cinema',
      cardKind: 'poster',
      viewAllPath: '/country/IN',
      items: mergeWithFallback(
        liveFeeds?.indian,
        byRating(catalog.filter((m) => m.country === 'IN')),
      ),
    },
    {
      id: 'anime-collection',
      number: '14',
      title: 'Anime Collection',
      cardKind: 'poster',
      viewAllPath: '/anime',
      items: mergeWithFallback(
        liveFeeds?.anime,
        byRating(catalog.filter((m) => m.category === 'anime')),
      ),
    },
    {
      id: 'kdrama-collection',
      number: '15',
      title: 'K-Drama Collection',
      cardKind: 'poster',
      viewAllPath: '/kdrama',
      items: mergeWithFallback(
        liveFeeds?.kdrama,
        byRating(catalog.filter((m) => m.country === 'KR' || m.language === 'KO')),
      ),
    },
    {
      id: 'action-adventure',
      number: '16',
      title: 'Action & Adventure',
      cardKind: 'poster',
      viewAllPath: '/genre/action',
      items: dedupeMedia(
        catalog.filter((i) => matchesGenreFilter(i, 'action') || matchesGenreFilter(i, 'adventure')),
      ).slice(0, 16),
    },
    {
      id: 'horror-collection',
      number: '17',
      title: 'Horror Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/horror',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'horror'))).slice(0, 16),
    },
    {
      id: 'thriller-collection',
      number: '18',
      title: 'Thriller Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/thriller',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'thriller'))).slice(0, 16),
    },
    {
      id: 'scifi-collection',
      number: '19',
      title: 'Sci-Fi Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/sci-fi',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'sci-fi'))).slice(0, 16),
    },
    {
      id: 'fantasy-collection',
      number: '20',
      title: 'Fantasy Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/fantasy',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'fantasy'))).slice(0, 16),
    },
    {
      id: 'comedy-collection',
      number: '21',
      title: 'Comedy Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/comedy',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'comedy'))).slice(0, 16),
    },
    {
      id: 'romance-collection',
      number: '22',
      title: 'Romance Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/romance',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'romance'))).slice(0, 16),
    },
    {
      id: 'crime-collection',
      number: '23',
      title: 'Crime Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/crime',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'crime'))).slice(0, 16),
    },
    {
      id: 'mystery-collection',
      number: '24',
      title: 'Mystery Collection',
      cardKind: 'poster',
      viewAllPath: '/genre/mystery',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'mystery'))).slice(0, 16),
    },
    {
      id: 'documentary',
      number: '25',
      title: 'Documentary',
      cardKind: 'poster',
      viewAllPath: '/genre/documentary',
      items: dedupeMedia(catalog.filter((i) => matchesGenreFilter(i, 'documentary'))).slice(0, 16),
    },
    {
      id: 'family-kids',
      number: '26',
      title: 'Family & Kids',
      cardKind: 'poster',
      viewAllPath: '/genre/family',
      items: dedupeMedia(
        catalog.filter(
          (i) => matchesGenreFilter(i, 'family') || matchesGenreFilter(i, 'animation'),
        ),
      ).slice(0, 16),
    },
    {
      id: 'hidden-gems',
      number: '27',
      title: 'Hidden Gems',
      cardKind: 'poster',
      viewAllPath: '/collections',
      items: dedupeMedia(
        byRating(catalog.filter((i) => i.country !== 'US' && (i.rating ?? 0) >= 7.8)),
      ).slice(0, 16),
    },
    {
      id: 'popular-this-month',
      number: '28',
      title: 'Popular This Month',
      cardKind: 'poster',
      viewAllPath: '/movies',
      items: dedupeMedia([...trendingAll].reverse()).slice(0, 16),
    },
    {
      id: 'classic-movies',
      number: '29',
      title: 'Classic Movies',
      cardKind: 'poster',
      viewAllPath: '/collections',
      items: dedupeMedia(
        byRating(movies.filter((m) => m.year > 0 && m.year <= 2006)),
      ).slice(0, 16),
    },
    {
      id: 'recently-viewed',
      number: '30',
      title: 'Recently Viewed',
      cardKind: 'poster',
      viewAllPath: '/history',
      items: dedupeMedia(recentItems).slice(0, 12),
    },
  ];
}
