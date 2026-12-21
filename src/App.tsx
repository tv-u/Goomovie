import {useCallback, useEffect, useMemo, useState} from 'react';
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
import {cachedFetchJson} from './lib/api-cache';
import {buildMediaPermalink} from './lib/permalinks';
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
import {CatalogPage} from './pages/CatalogPage';
import {DetailsPage} from './pages/DetailsPage';
import {CollectionsPage, GenresPage} from './pages/ExplorePages';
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

  // Check server-side TMDB & Gemini AI capabilities and hydrate 15-min cached homepage feeds
  useEffect(() => {
    let active = true;
    const toMediaItem = (raw: Omit<MediaItem, 'palette' | 'language'>): MediaItem => ({
      ...raw,
      language: raw.country || 'EN',
      palette: ['#141F32', '#070B14'],
    });

    (async () => {
      try {
        let payload: Record<string, unknown> | null = null;
        if (isStaticHost()) {
          // Pure static hosting (e.g. GitHub Pages): skip /api/* calls to avoid 404 console errors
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
            // Optional static GitHub Actions snapshot fallback (public/data/home.json)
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
              .filter((r): r is Omit<MediaItem, 'palette' | 'language'> =>
                Boolean(r && typeof r === 'object' && 'id' in r && 'title' in r),
              )
              .map(toMediaItem);
            parsedFeeds[key] = mapped;
            flat.push(...mapped);
          }
        }

        if (flat.length > 0 && active) {
          setLiveFeeds(parsedFeeds);
          setCatalog((prev) => {
            const byKey = new Map(prev.map((i) => [`${i.mediaType}:${i.id}`, i]));
            for (const item of flat) {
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
                      overview: item.overview || existing.overview,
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

  // Track recently viewed, canonicalize legacy slugs, and update dynamic per-route SEO
  useEffect(() => {
    if (route.name === 'details' && route.slug) {
      const item = findCatalogItem(catalog, route.slug);
      if (item) {
        const canonicalPath = buildMediaPermalink(item);
        const fullCanonicalPath = withBasePath(canonicalPath);
        if (window.location.pathname !== fullCanonicalPath) {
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
          description="Feature films organized by canonical TMDB ID, title, and release year with instant filtering."
          items={catalog.filter((i) => i.category === 'movie')}
          myListIds={myListIds}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'tv':
      content = (
        <CatalogPage
          title="TV Series"
          description="Multi-season television dramas and series with season/episode selectors and next-episode controls."
          items={catalog.filter((i) => i.category === 'tv')}
          myListIds={myListIds}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'anime':
      content = (
        <CatalogPage
          title="Anime"
          description="Anime series and theatrical features mapped through verified TMDB identifiers."
          note="Note: frameXTV does not document a separate anime URL structure; anime titles use standard TMDB movie or TV embed formats when supported."
          items={catalog.filter((i) => i.category === 'anime')}
          myListIds={myListIds}
          onNavigate={navigate}
          onToggleSave={handleToggleSave}
        />
      );
      break;
    case 'kdrama':
      content = (
        <CatalogPage
          title="K-Drama & Korean Cinema"
          description="South Korean television series and acclaimed films with canonical TMDB URLs."
          items={catalog.filter((i) => i.country === 'KR' || i.language === 'KO')}
          myListIds={myListIds}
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
      const label =
        slug === 'history'
          ? 'Historical'
          : matched[0]?.genres.find((g) => g.toLowerCase().includes(slug.replace(/-/g, ' '))) ||
            slug.replace(/-/g, ' ');
      content = (
        <CatalogPage
          title={`${label} Titles`}
          description={`Movies, TV series, and anime tagged under ${label}.`}
          items={matched}
          myListIds={myListIds}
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
          description={`Titles originally released in ${yr}.`}
          items={catalog.filter((i) => String(i.year) === yr)}
          myListIds={myListIds}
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
          description={`Catalog entries originating from ${COUNTRY_LABELS[code] || code}.`}
          items={catalog.filter((i) => i.country === code)}
          myListIds={myListIds}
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
      const item = route.slug ? findCatalogItem(catalog, route.slug) : undefined;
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
    default:
      content = <NotFoundPage onNavigate={navigate} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#070B14] dark:text-white">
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
    </div>
  );
}
