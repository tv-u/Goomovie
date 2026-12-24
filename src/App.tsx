import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BackToTop} from './components/BackToTop';
import {BannerAd} from './components/BannerAd';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {OfflineIndicator} from './components/OfflineIndicator';
import {
  COUNTRY_LABELS,
  CURATED_CATALOG,
  findCatalogItem,
  matchesGenreFilter,
} from './data/catalog';
import {
  INDUSTRY_REGIONS,
  WORLD_INDUSTRY_DIRECTORY,
  findIndustryBySlug,
  getRegionDef,
} from './data/industries';
import {recordVisit} from './lib/analytics';
import {cachedFetchJson} from './lib/api-cache';
import {buildMediaPermalink, parseMediaFromPermalink} from './lib/permalinks';
import type {LiveHomeFeeds} from './lib/rails';
import {assetUrl, isStaticHost, parseRoute, stripBasePath, withBasePath} from './lib/router';
import {updateSEO} from './lib/seo';
import {
  loadHistory,
  loadMyList,
  loadPreferences,
  loadRecentlyViewed,
  pushRecentlyViewed,
  saveHistory,
  saveMyList,
  savePreferences,
  upsertHistoryEntry,
  type LibraryBackup,
} from './lib/storage';
import {AdminPage} from './pages/AdminPage';
import {CatalogPage} from './pages/CatalogPage';
import {DetailsPage} from './pages/DetailsPage';
import {CollectionsPage, GenresPage} from './pages/ExplorePages';
import {HelpPage} from './pages/HelpPage';
import {HomePage} from './pages/HomePage';
import {IndustriesDirectoryPage, IndustryDetailPage} from './pages/IndustriesPage';
import {
  AboutPage,
  ContactPage,
  DmcaPage,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from './pages/InfoPages';
import {HistoryPage, MyListPage} from './pages/LibraryPages';
import {ReelsPage} from './pages/ReelsPage';
import {SearchPage} from './pages/SearchPage';
import {WatchPage} from './pages/WatchPage';
import type {MediaItem, UserPreferences, WatchHistoryEntry} from './types';

export default function App() {
  const [routeUrl, setRouteUrl] = useState<string>(
    () => `${stripBasePath(window.location.pathname)}${window.location.search}`,
  );
  const [catalog, setCatalog] = useState<MediaItem[]>(CURATED_CATALOG);
  const [liveFeeds, setLiveFeeds] = useState<LiveHomeFeeds | null>(null);
  const [tmdbLive, setTmdbLive] = useState<boolean>(false);
  const [aiAvailable, setAiAvailable] = useState<boolean>(false);
  const fetchedDetailKeysRef = useRef<Set<string>>(new Set());

  const [myList, setMyList] = useState<MediaItem[]>(() => loadMyList());
  const [history, setHistory] = useState<WatchHistoryEntry[]>(() => loadHistory());
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => loadRecentlyViewed());
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences());

  // Sync Tailwind v4 `.dark` class and html lang
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = prefs.uiLang;
  }, [prefs.theme, prefs.uiLang]);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRouteUrl(`${stripBasePath(window.location.pathname)}${window.location.search}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Check server-side TMDB & Gemini AI capabilities and hydrate ALL catalog JSON feeds
  useEffect(() => {
    let active = true;
    const toMediaItem = (raw: Record<string, unknown>): MediaItem | null => {
      const rawId = String(raw.tmdb_id || raw.id || '')
        .replace(/^(movie|tv|anime)-/i, '')
        .trim();
      const title = typeof raw.title === 'string' ? raw.title : typeof raw.name === 'string' ? raw.name : '';
      if (!/^\d+$/.test(rawId) || !title) return null;
      const mediaType: 'movie' | 'tv' =
        raw.mediaType === 'tv' || raw.media_type === 'tv' || raw.category === 'tv' || raw.category === 'anime'
          ? 'tv'
          : 'movie';
      const category: 'movie' | 'tv' | 'anime' =
        raw.category === 'anime' ? 'anime' : mediaType;
      const yearNum = Number(raw.year) || 0;
      const cleanSlug =
        typeof raw.slug === 'string' && raw.slug
          ? raw.slug
              .toLowerCase()
              .replace(new RegExp(`-${rawId}$`), '')
              .replace(yearNum > 0 ? new RegExp(`-${yearNum}$`) : /$^/, '')
              .replace(/^-+|-+$/g, '') || 'title'
          : title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '') || 'title';
      const poster =
        typeof raw.poster === 'string' && /^https?:\/\//.test(raw.poster)
          ? raw.poster
          : typeof raw.poster_path === 'string' && raw.poster_path.startsWith('/')
            ? `https://image.tmdb.org/t/p/w500${raw.poster_path}`
            : '';
      const backdrop =
        typeof raw.backdrop === 'string' && /^https?:\/\//.test(raw.backdrop)
          ? raw.backdrop
          : typeof raw.backdrop_path === 'string' && raw.backdrop_path.startsWith('/')
            ? `https://image.tmdb.org/t/p/w1280${raw.backdrop_path}`
            : '';
      const country =
        typeof raw.country === 'string' && raw.country ? raw.country.toUpperCase() : 'US';
      const language =
        typeof raw.language === 'string' && raw.language
          ? raw.language.toLowerCase()
          : typeof raw.original_language === 'string' && raw.original_language
            ? raw.original_language.toLowerCase()
            : 'en';
      const ratingRaw =
        typeof raw.rating === 'number'
          ? raw.rating
          : typeof raw.vote_average === 'number'
            ? raw.vote_average
            : null;
      return {
        id: rawId,
        slug: cleanSlug,
        title,
        mediaType,
        category,
        overview:
          typeof raw.overview === 'string' && raw.overview
            ? raw.overview
            : `${title}${yearNum > 0 ? ` (${yearNum})` : ''} — TMDB ${rawId}.`,
        year: yearNum,
        releaseDate: typeof raw.releaseDate === 'string' ? raw.releaseDate : yearNum > 0 ? `${yearNum}-01-01` : '',
        rating: ratingRaw !== null ? Number(ratingRaw.toFixed(1)) : null,
        genres: Array.isArray(raw.genres) ? raw.genres.map(String) : [],
        country,
        language,
        audioTags: Array.isArray(raw.audioTags)
          ? (raw.audioTags as MediaItem['audioTags'])
          : undefined,
        poster,
        backdrop,
        palette: ['#141F32', '#070B14'],
        source: raw.source === 'curated' ? 'curated' : 'tmdb',
      };
    };

    const mergeIntoCatalog = (incoming: MediaItem[]) => {
      if (!active || incoming.length === 0) return;
      setCatalog((prev) => {
        const byKey = new Map(prev.map((i) => [`${i.mediaType}:${i.id}`, i]));
        for (const item of incoming) {
          const k = `${item.mediaType}:${item.id}`;
          const existing = byKey.get(k);
          byKey.set(
            k,
            existing
              ? {
                  ...existing,
                  poster: /^https?:\/\//.test(item.poster || '')
                    ? item.poster
                    : existing.poster,
                  backdrop: /^https?:\/\//.test(item.backdrop || '')
                    ? item.backdrop
                    : existing.backdrop,
                  genres:
                    Array.isArray(item.genres) && item.genres.length > 0
                      ? item.genres
                      : existing.genres,
                  overview:
                    item.overview && !item.overview.includes(' — TMDB ')
                      ? item.overview
                      : existing.overview,
                  rating: item.rating ?? existing.rating,
                  audioTags:
                    Array.isArray(item.audioTags) && item.audioTags.length > 0
                      ? item.audioTags
                      : existing.audioTags,
                }
              : item,
          );
        }
        return Array.from(byKey.values());
      });
    };

    (async () => {
      try {
        // Hydrate full static JSON datasets in parallel (movies, tv, anime, tmdb-catalog)
        const [moviesJson, tvJson, animeJson, tmdbCatalogJson] = await Promise.all([
          cachedFetchJson<Record<string, unknown>[]>(assetUrl('data/movies.json')).catch(() => null),
          cachedFetchJson<Record<string, unknown>[]>(assetUrl('data/tv.json')).catch(() => null),
          cachedFetchJson<Record<string, unknown>[]>(assetUrl('data/anime.json')).catch(() => null),
          cachedFetchJson<{items?: Record<string, unknown>[]}>(assetUrl('data/tmdb-catalog.json')).catch(() => null),
        ]);
        const staticExtras: MediaItem[] = [];
        for (const arr of [moviesJson, tvJson, animeJson, tmdbCatalogJson?.items]) {
          if (Array.isArray(arr)) {
            for (const row of arr) {
              if (row && typeof row === 'object') {
                const parsed = toMediaItem(row);
                if (parsed) staticExtras.push(parsed);
              }
            }
          }
        }
        mergeIntoCatalog(staticExtras);

        let payload: Record<string, unknown> | null = null;
        if (isStaticHost()) {
          payload = await cachedFetchJson<Record<string, unknown>>(assetUrl('data/home.json'));
        } else {
          const status = await cachedFetchJson<{
            configured?: boolean;
            aiConfigured?: boolean;
          }>('/api/tmdb/status', {ttlMs: 5 * 60 * 1000});

          if (!active) return;
          if (status) {
            setAiAvailable(Boolean(status.aiConfigured));
          }

          if (status?.configured) {
            setTmdbLive(true);
            payload = await cachedFetchJson<Record<string, unknown>>('/api/tmdb/home');
          } else {
            payload = await cachedFetchJson<Record<string, unknown>>(assetUrl('data/home.json'));
          }
        }

        if (!active || !payload) return;

        const feedKeys: (keyof LiveHomeFeeds)[] = [
          'trending',
          'popularMovies',
          'nowPlaying',
          'upcoming',
          'popularTv',
          'topMovies',
          'topTv',
          'hollywood',
          'bollywood',
          'indian',
          'anime',
          'kdrama',
        ];
        const parsedFeeds: LiveHomeFeeds = {};
        const flat: MediaItem[] = [];

        for (const key of feedKeys) {
          const list = payload[key];
          if (Array.isArray(list) && list.length > 0) {
            const mapped = list
              .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
              .map(toMediaItem)
              .filter((x): x is MediaItem => x !== null);
            parsedFeeds[key] = mapped;
            flat.push(...mapped);
          }
        }

        if (flat.length > 0 && active) {
          setLiveFeeds(parsedFeeds);
          mergeIntoCatalog(flat);
        }
      } catch {
        // Offline or static hosting — keep curated catalog seamlessly
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const route = useMemo(() => {
    const [pathname, search = ''] = routeUrl.split('?');
    return parseRoute(pathname || '/', search ? `?${search}` : '');
  }, [routeUrl]);

  const navigate = useCallback((path: string) => {
    const targetUrl = withBasePath(path);
    if (targetUrl === `${window.location.pathname}${window.location.search}`) return;
    window.history.pushState({}, '', targetUrl);
    setRouteUrl(path);
    window.scrollTo({top: 0, behavior: 'auto'});
  }, []);

  // Global keyboard shortcut: '/' opens Smart Search when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      navigate('/search');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  // Track real page visits (skips /admin automatically inside recordVisit)
  useEffect(() => {
    const [pathname = '/'] = routeUrl.split('?');
    const categoryMap: Record<string, string> = {
      home: 'home',
      movies: 'movie',
      tv: 'tv',
      anime: 'anime',
      kdrama: 'kdrama',
      collections: 'collections',
      industries: 'industries',
      industry: 'industries',
      genres: 'genres',
      genre: 'genres',
      search: 'search',
      reels: 'reels',
      'watch-movie': 'movie',
      'watch-tv': 'tv',
      details: route.category || 'movie',
    };
    recordVisit(pathname, categoryMap[route.name] || 'other');
  }, [routeUrl, route.name, route.category]);

  const myListIds = useMemo(() => new Set(myList.map((i) => i.id)), [myList]);

  const handleToggleSave = useCallback((item: MediaItem) => {
    setMyList((prev) => {
      const exists = prev.some((p) => p.id === item.id);
      const next = exists ? prev.filter((p) => p.id !== item.id) : [item, ...prev];
      saveMyList(next);
      return next;
    });
  }, []);

  const handleRecordProgress = useCallback((entry: WatchHistoryEntry) => {
    setHistory((prev) => upsertHistoryEntry(prev, entry));
  }, []);

  const handleRemoveHistory = useCallback((target: WatchHistoryEntry) => {
    setHistory((prev) => {
      const next = prev.filter(
        (h) =>
          !(
            h.mediaType === target.mediaType &&
            h.id === target.id &&
            (h.season ?? 0) === (target.season ?? 0) &&
            (h.episode ?? 0) === (target.episode ?? 0)
          ),
      );
      saveHistory(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    saveHistory([]);
    setHistory([]);
  }, []);

  const handleUpdatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = {...prev, ...patch};
      savePreferences(next);
      return next;
    });
  }, []);

  const handleMergeCatalog = useCallback((incoming: MediaItem[]) => {
    setCatalog((prev) => {
      const map = new Map(prev.map((i) => [`${i.mediaType}:${i.id}`, i]));
      for (const item of incoming) {
        const key = `${item.mediaType}:${item.id}`;
        if (!map.has(key)) map.set(key, item);
      }
      return Array.from(map.values());
    });
  }, []);

  const handleImportBackup = useCallback((backup: LibraryBackup) => {
    if (backup.myList.length > 0) {
      setMyList((prev) => {
        const byId = new Map(prev.map((i) => [i.id, i]));
        for (const item of backup.myList) {
          if (!byId.has(item.id)) byId.set(item.id, item);
        }
        const next = Array.from(byId.values()).slice(0, 200);
        saveMyList(next);
        return next;
      });
    }
    if (backup.history.length > 0) {
      setHistory((prev) => {
        const keyOf = (e: WatchHistoryEntry) =>
          `${e.mediaType}:${e.id}:${e.season ?? 0}:${e.episode ?? 0}`;
        const map = new Map(prev.map((h) => [keyOf(h), h]));
        for (const entry of backup.history) {
          const k = keyOf(entry);
          const existing = map.get(k);
          if (!existing || entry.updatedAt > existing.updatedAt) {
            map.set(k, entry);
          }
        }
        const next = Array.from(map.values())
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, 100);
        saveHistory(next);
        return next;
      });
    }
  }, []);

  // Hydrate full live TMDB metadata for any unbundled permalink when backend TMDB is active
  useEffect(() => {
    if (route.name !== 'details' || !route.slug || isStaticHost() || !tmdbLive) return;
    const category = route.category || 'movie';
    const existing = findCatalogItem(catalog, route.slug, category);
    const parsed = existing || parseMediaFromPermalink(category, route.slug);
    if (!parsed || !/^\d+$/.test(parsed.id)) return;

    const needsHydration =
      !existing || !existing.poster || existing.overview.includes(' — TMDB ');
    if (!needsHydration) return;

    const fetchKey = `${parsed.mediaType}:${parsed.id}`;
    if (fetchedDetailKeysRef.current.has(fetchKey)) return;
    fetchedDetailKeysRef.current.add(fetchKey);

    let active = true;
    (async () => {
      try {
        const raw = await cachedFetchJson<Record<string, unknown>>(
          `/api/tmdb/details/${parsed.mediaType}/${parsed.id}`,
          {ttlMs: 30 * 60 * 1000},
        );
        if (!active || !raw || typeof raw !== 'object') return;
        const title =
          typeof raw.title === 'string' && raw.title
            ? raw.title
            : typeof raw.name === 'string' && raw.name
              ? raw.name
              : parsed.title;
        const releaseDate =
          typeof raw.release_date === 'string' && raw.release_date
            ? raw.release_date
            : typeof raw.first_air_date === 'string' && raw.first_air_date
              ? raw.first_air_date
              : parsed.releaseDate;
        const yearNum = releaseDate ? Number(releaseDate.slice(0, 4)) || parsed.year : parsed.year;
        const genres = Array.isArray(raw.genres)
          ? raw.genres
              .map((g) => (g && typeof g === 'object' ? String((g as {name?: unknown}).name || '') : ''))
              .filter(Boolean)
          : parsed.genres;
        const isAnime =
          category === 'anime' ||
          (parsed.mediaType === 'tv' &&
            String(raw.original_language || '').toLowerCase() === 'ja' &&
            genres.some((g) => g.toLowerCase() === 'animation'));
        const originCountry =
          Array.isArray(raw.origin_country) && typeof raw.origin_country[0] === 'string'
            ? raw.origin_country[0].toUpperCase()
            : Array.isArray(raw.production_countries) &&
                raw.production_countries[0] &&
                typeof raw.production_countries[0] === 'object' &&
                typeof (raw.production_countries[0] as {iso_3166_1?: unknown}).iso_3166_1 === 'string'
              ? String((raw.production_countries[0] as {iso_3166_1: string}).iso_3166_1).toUpperCase()
              : parsed.country;
        const posterPath = typeof raw.poster_path === 'string' ? raw.poster_path : '';
        const backdropPath = typeof raw.backdrop_path === 'string' ? raw.backdrop_path : '';
        const seasons = Array.isArray(raw.seasons)
          ? raw.seasons
              .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
              .filter((s) => Number(s.season_number) > 0 && Number(s.episode_count) > 0)
              .map((s) => ({
                seasonNumber: Number(s.season_number),
                name: typeof s.name === 'string' && s.name ? s.name : `Season ${Number(s.season_number)}`,
                episodeCount: Number(s.episode_count),
              }))
          : parsed.seasons;
        const credits =
          raw.credits && typeof raw.credits === 'object'
            ? (raw.credits as {
                crew?: Array<{job?: unknown; name?: unknown}>;
              })
            : undefined;
        const director = Array.isArray(credits?.crew)
          ? credits.crew.find((c) => c?.job === 'Director')?.name
          : undefined;
        const cleanSlug =
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 72) || parsed.slug;

        const hydrated: MediaItem = {
          ...parsed,
          slug: cleanSlug,
          title,
          category: isAnime ? 'anime' : parsed.category,
          overview:
            typeof raw.overview === 'string' && raw.overview ? raw.overview : parsed.overview,
          year: yearNum,
          releaseDate,
          rating: typeof raw.vote_average === 'number' ? Number(raw.vote_average.toFixed(1)) : parsed.rating,
          runtimeMinutes:
            typeof raw.runtime === 'number' && raw.runtime > 0 ? raw.runtime : parsed.runtimeMinutes,
          genres: genres.length > 0 ? genres : parsed.genres,
          country: originCountry,
          language:
            typeof raw.original_language === 'string' && raw.original_language
              ? raw.original_language.toLowerCase()
              : parsed.language,
          poster: posterPath.startsWith('/') ? `https://image.tmdb.org/t/p/w500${posterPath}` : parsed.poster,
          backdrop: backdropPath.startsWith('/')
            ? `https://image.tmdb.org/t/p/w1280${backdropPath}`
            : parsed.backdrop,
          seasons,
          directorOrCreator: typeof director === 'string' ? director : parsed.directorOrCreator,
          source: 'tmdb',
        };

        setCatalog((prev) => {
          const map = new Map(prev.map((i) => [`${i.mediaType}:${i.id}`, i]));
          map.set(`${hydrated.mediaType}:${hydrated.id}`, hydrated);
          return Array.from(map.values());
        });
      } catch {
        // Keep clean permalink fallback item when TMDB is unreachable
      }
    })();

    return () => {
      active = false;
    };
  }, [route.name, route.slug, route.category, tmdbLive, catalog]);

  // Track recently viewed, canonicalize legacy slugs, and update dynamic per-route SEO
  useEffect(() => {
    if (route.name === 'details' && route.slug) {
      const existing = findCatalogItem(catalog, route.slug, route.category);
      const item = existing || parseMediaFromPermalink(route.category || 'movie', route.slug);
      if (item) {
        const canonicalPath = buildMediaPermalink(item);
        const fullCanonicalPath = withBasePath(canonicalPath);
        if (existing && window.location.pathname !== fullCanonicalPath) {
          window.history.replaceState({}, '', fullCanonicalPath);
          setRouteUrl(canonicalPath);
        }
        setRecentlyViewed(pushRecentlyViewed(item.slug));
        updateSEO({
          title: `${item.title} (${item.year || 'Info'}) – TMDB ${item.id}`,
          description: item.overview.slice(0, 155),
          path: canonicalPath,
          lang: prefs.uiLang,
          type: item.mediaType === 'tv' ? 'video.tv_show' : 'video.movie',
          mediaItem: item,
        });
        return;
      }
    }

    if (route.name === 'industry' && route.param) {
      const industry = findIndustryBySlug(route.param);
      if (industry) {
        const region = getRegionDef(industry.regionId);
        updateSEO({
          title: `${industry.name} – ${region.shortLabel} Movies & Cinema`,
          description: `${industry.description} Browse ${industry.countryName} (${industry.languageName}) movies mapped cleanly with TMDB metadata on GOOGOO MOVIES.`,
          keywords: `${industry.name}, ${industry.countryName} cinema, ${industry.languageName} movies, ${region.label}, world cinema`,
          path: `/industry/${industry.slug}`,
          lang: prefs.uiLang,
        });
        return;
      }
    }

    const metaByRoute: Record<string, [string, string]> = {
      home: [
        'Movies, TV Series & Anime Hub',
        'Discover movies, TV series, and anime with TMDB metadata, frameXTV playback, authorized HLS switching, and AI smart search.',
      ],
      movies: ['Movies Catalog', 'Browse curated feature films with genre, year, country filters, and canonical TMDB URLs.'],
      tv: ['TV Series Catalog', 'Explore television series with full season and episode navigation on GOOGOO MOVIES.'],
      anime: ['Anime Catalog', 'Discover anime series and films mapped cleanly via verified TMDB identifiers.'],
      industries: [
        `All ${WORLD_INDUSTRY_DIRECTORY.length} World Movie Industries`,
        `Explore ${INDUSTRY_REGIONS.length} global regions including Bollywood, Tollywood, Kollywood, Hollywood, Korean Cinema, Anime, Nollywood, European Cinema, Middle East, and more.`,
      ],
      reels: ['Reels Discovery', 'Short-form curated spotlights linking directly to full movies and episodes.'],
      search: ['AI Smart Search', 'Search worldwide movies, TV shows, and anime in any language with Gemini AI and TMDB metadata.'],
      'my-list': ['My List', 'Your locally saved watchlist of movies, TV series, and anime.'],
      history: ['Watch History', 'Resume movies and TV episodes from your locally saved watch history.'],
      about: ['About', 'Learn how GOOGOO MOVIES pairs TMDB catalog metadata with frameXTV and authorized HLS playback.'],
      contact: ['Contact', 'Send catalog corrections, playback feedback, or copyright inquiries.'],
      privacy: ['Privacy Policy', 'How GOOGOO MOVIES handles local storage, search requests, and embedded playback.'],
      terms: ['Terms of Use', 'Platform terms and authorized streaming guidelines for GOOGOO MOVIES.'],
      dmca: ['DMCA & Copyright Notice', 'Submit copyright notices or review content hosting policies.'],
      help: ['Help & Support (24-48 Hours)', 'Need assistance? Email help.wowmovies@gmail.com for support within 24 to 48 hours in English or Hindi.'],
      admin: ['Admin Analytics', 'Protected real-time visits and watch-time analytics dashboard.'],
    };

    const [t, d] = metaByRoute[route.name] || [
      'Entertainment Hub',
      'Discover movies, TV series, and anime on GOOGOO MOVIES.',
    ];
    updateSEO({
      title: t,
      description: d,
      path: stripBasePath(window.location.pathname),
      lang: prefs.uiLang,
      noindex: route.name === 'admin' || route.name === 'search',
    });
  }, [route, catalog, prefs.uiLang]);

  let content: React.ReactNode = null;

  switch (route.name) {
    case 'home':
      content = (
        <HomePage
          catalog={catalog}
          liveFeeds={liveFeeds}
          myListIds={myListIds}
          history={history}
          recentlyViewed={recentlyViewed}
          tmdbLive={tmdbLive}
          uiLang={prefs.uiLang}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
          onRemoveHistory={handleRemoveHistory}
        />
      );
      break;
    case 'movies':
      content = (
        <CatalogPage
          title="Movies"
          description="Feature films organized by canonical TMDB ID, title, and release year with unlimited pagination."
          items={catalog.filter((i) => i.category === 'movie')}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{type: 'movie'}}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'tv':
      content = (
        <CatalogPage
          title="TV Series"
          description="Multi-season television dramas and series with season/episode selectors and unlimited pagination."
          items={catalog.filter((i) => i.category === 'tv')}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{type: 'tv'}}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'anime':
      content = (
        <CatalogPage
          title="Anime"
          description="Anime series and theatrical features mapped through verified TMDB identifiers with unlimited pagination."
          note="Note: frameXTV does not document a separate anime URL structure; anime titles use standard TMDB movie or TV embed formats when supported."
          items={catalog.filter((i) => i.category === 'anime')}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{type: 'anime'}}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'kdrama':
      content = (
        <CatalogPage
          title="K-Drama & Korean Cinema"
          description="South Korean television series and acclaimed films with unlimited pagination and canonical TMDB URLs."
          items={catalog.filter((i) => i.country === 'KR' || i.language === 'ko' || i.language === 'KO')}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{type: 'tv', country: 'KR', language: 'ko'}}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'collections':
      content = <CollectionsPage catalog={catalog} onNavigate={navigate} />;
      break;
    case 'industries':
      content = <IndustriesDirectoryPage catalog={catalog} onNavigate={navigate} />;
      break;
    case 'industry': {
      const industry = route.param ? findIndustryBySlug(route.param) : undefined;
      content = industry ? (
        <IndustryDetailPage
          industry={industry}
          catalog={catalog}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
          onMergeCatalog={handleMergeCatalog}
        />
      ) : (
        <NotFoundPage onNavigate={navigate} />
      );
      break;
    }
    case 'genres':
      content = <GenresPage catalog={catalog} onNavigate={navigate} />;
      break;
    case 'genre': {
      const slug = route.param || '';
      const matched = catalog.filter((i) => matchesGenreFilter(i, slug));
      const GENRE_TMDB_IDS: Record<string, string> = {
        action: '28',
        adventure: '12',
        animation: '16',
        comedy: '35',
        crime: '80',
        documentary: '99',
        drama: '18',
        family: '10751',
        fantasy: '14',
        history: '36',
        horror: '27',
        music: '10402',
        mystery: '9648',
        romance: '10749',
        'sci-fi': '878',
        thriller: '53',
        war: '10752',
        western: '37',
        anime: '16',
      };
      const label =
        slug === 'history'
          ? 'Historical'
          : matched[0]?.genres.find((g) => g.toLowerCase().includes(slug.replace(/-/g, ' '))) ||
            slug.replace(/-/g, ' ');
      content = (
        <CatalogPage
          title={`${label} Titles`}
          description={`Movies, TV series, and anime tagged under ${label} with unlimited pagination.`}
          items={matched}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{
            type: slug === 'anime' ? 'anime' : 'movie',
            genreId: GENRE_TMDB_IDS[slug],
          }}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    }
    case 'year': {
      const yr = route.param || '';
      content = (
        <CatalogPage
          title={`${yr} Releases`}
          description={`Titles originally released in ${yr} with unlimited pagination.`}
          items={catalog.filter((i) => String(i.year) === yr)}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{type: 'movie', year: yr}}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    }
    case 'country': {
      const code = route.param || '';
      content = (
        <CatalogPage
          title={COUNTRY_LABELS[code] || code}
          description={`Catalog entries originating from ${COUNTRY_LABELS[code] || code} with unlimited pagination.`}
          items={catalog.filter((i) => i.country === code)}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          tmdbQuery={{type: 'movie', country: code}}
          onMergeCatalog={handleMergeCatalog}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    }
    case 'reels':
      content = (
        <ReelsPage
          catalog={catalog}
          myListIds={myListIds}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'details': {
      const item = route.slug
        ? findCatalogItem(catalog, route.slug, route.category) ||
          parseMediaFromPermalink(route.category || 'movie', route.slug)
        : undefined;
      content = item ? (
        <DetailsPage
          item={item}
          catalog={catalog}
          isSaved={myListIds.has(item.id)}
          myListIds={myListIds}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      ) : (
        <NotFoundPage onNavigate={navigate} />
      );
      break;
    }
    case 'watch-movie':
      content = route.id ? (
        <WatchPage
          mediaType="movie"
          tmdbId={route.id}
          catalog={catalog}
          history={history}
          myListIds={myListIds}
          prefs={prefs}
          onUpdatePrefs={handleUpdatePrefs}
          onRecordProgress={handleRecordProgress}
          onToggleSave={handleToggleSave}
          onNavigate={navigate}
        />
      ) : (
        <NotFoundPage onNavigate={navigate} />
      );
      break;
    case 'watch-tv':
      content = route.id ? (
        <WatchPage
          mediaType="tv"
          tmdbId={route.id}
          season={route.season ?? 1}
          episode={route.episode ?? 1}
          catalog={catalog}
          history={history}
          myListIds={myListIds}
          prefs={prefs}
          onUpdatePrefs={handleUpdatePrefs}
          onRecordProgress={handleRecordProgress}
          onToggleSave={handleToggleSave}
          onNavigate={navigate}
        />
      ) : (
        <NotFoundPage onNavigate={navigate} />
      );
      break;
    case 'search':
      content = (
        <SearchPage
          initialQuery={route.query || ''}
          catalog={catalog}
          recentlyViewed={recentlyViewed}
          myListIds={myListIds}
          tmdbLive={tmdbLive}
          aiAvailable={aiAvailable}
          uiLang={prefs.uiLang}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
          onMergeCatalog={handleMergeCatalog}
        />
      );
      break;
    case 'my-list':
      content = (
        <MyListPage
          items={myList}
          history={history}
          myListIds={myListIds}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
          onImportBackup={handleImportBackup}
        />
      );
      break;
    case 'history':
      content = (
        <HistoryPage
          history={history}
          myList={myList}
          onNavigate={navigate}
          onRemove={handleRemoveHistory}
          onClearAll={handleClearHistory}
          onImportBackup={handleImportBackup}
        />
      );
      break;
    case 'about':
      content = <AboutPage />;
      break;
    case 'contact':
      content = <ContactPage />;
      break;
    case 'privacy':
      content = <PrivacyPage />;
      break;
    case 'terms':
      content = <TermsPage />;
      break;
    case 'dmca':
      content = <DmcaPage onNavigate={navigate} />;
      break;
    case 'help':
      content = <HelpPage onNavigate={navigate} />;
      break;
    case 'admin':
      content = <AdminPage catalog={catalog} tmdbLive={tmdbLive} />;
      break;
    default:
      content = <NotFoundPage onNavigate={navigate} />;
  }

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-[#070B14] dark:text-white">
      <Header
        route={route}
        uiLang={prefs.uiLang}
        theme={prefs.theme}
        myListCount={myList.length}
        onNavigate={navigate}
        onToggleTheme={() =>
          handleUpdatePrefs({theme: prefs.theme === 'dark' ? 'light' : 'dark'})
        }
        onChangeLang={(uiLang) => handleUpdatePrefs({uiLang})}
      />
      <main className="flex-1">{content}</main>
      {route.name !== 'admin' && (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-4">
          <BannerAd slotId="global-footer" />
        </div>
      )}
      <Footer
        theme={prefs.theme}
        uiLang={prefs.uiLang}
        onChangeLang={(uiLang) => handleUpdatePrefs({uiLang})}
        onToggleTheme={() =>
          handleUpdatePrefs({theme: prefs.theme === 'dark' ? 'light' : 'dark'})
        }
        onNavigate={navigate}
      />
      <OfflineIndicator />
      <BackToTop />
    </div>
  );
}
