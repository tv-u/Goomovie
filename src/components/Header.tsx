import {
  Bookmark,
  Film,
  History,
  Home,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  Tv,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {LANGUAGE_LABELS, getTranslations} from '../lib/i18n';
import type {RouteState, SiteLanguage} from '../types';

interface HeaderProps {
  route: RouteState;
  uiLang: SiteLanguage;
  theme: 'dark' | 'light';
  myListCount: number;
  onNavigate: (path: string) => void;
  onToggleTheme: () => void;
  onChangeLang: (lang: SiteLanguage) => void;
}

export function Header({
  route,
  uiLang,
  theme,
  myListCount,
  onNavigate,
  onToggleTheme,
  onChangeLang,
}: HeaderProps) {
  const t = getTranslations(uiLang);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks: {label: string; path: string; active: boolean}[] = [
    {label: t.nav.home, path: '/', active: route.name === 'home'},
    {
      label: t.nav.movies,
      path: '/movies',
      active: route.name === 'movies' || (route.name === 'details' && route.category === 'movie'),
    },
    {
      label: 'TV Shows',
      path: '/tv',
      active: route.name === 'tv' || (route.name === 'details' && route.category === 'tv'),
    },
    {
      label: t.nav.anime,
      path: '/anime',
      active: route.name === 'anime' || (route.name === 'details' && route.category === 'anime'),
    },
    {label: 'K-Drama', path: '/kdrama', active: route.name === 'kdrama'},
    {label: 'Collections', path: '/collections', active: route.name === 'collections'},
    {label: 'Genres', path: '/genres', active: route.name === 'genres' || route.name === 'genre'},
  ];

  const handleGo = (path: string) => {
    setMenuOpen(false);
    setSettingsOpen(false);
    onNavigate(path);
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-200 ${
          scrolled
            ? 'border-b border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-[#080B10]/85 backdrop-blur-xl shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]'
            : 'border-b border-zinc-200/50 dark:border-white/5 bg-white/75 dark:bg-[#080B10]/70 backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo */}
          <button
            type="button"
            onClick={() => handleGo('/')}
            className="font-display text-base sm:text-lg font-black tracking-tight text-zinc-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#00A8E1] text-[11px] font-black text-[#080B10]">
              G
            </span>
            <span>
              GOOGOO <span className="text-[#00A8E1]">MOVIES</span>
            </span>
          </button>

          {/* Center: Desktop Primary Links */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-5 xl:gap-6 text-[13px] font-medium"
          >
            {navLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => handleGo(link.path)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  link.active
                    ? 'text-zinc-900 dark:text-white font-semibold'
                    : 'text-zinc-600 dark:text-[#A7B0BD] hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {link.label}
                {link.active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-0.5 rounded-full bg-[#00A8E1]" />
                )}
              </button>
            ))}
          </nav>

          {/* Right: Smart Search + Watchlist + Settings (Desktop) / Compact Actions (Mobile) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleGo('/search')}
              aria-label="Open Smart Search"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-[#101720]/80 px-2.5 sm:px-3.5 text-xs font-medium text-zinc-700 dark:text-[#A7B0BD] hover:border-[#00A8E1] hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-[#00A8E1]" aria-hidden="true" />
              <span className="hidden sm:inline">Smart Search</span>
            </button>

            <button
              type="button"
              onClick={() => handleGo('/my-list')}
              aria-label={`Watchlist (${myListCount})`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-[#101720]/80 text-zinc-700 dark:text-white hover:border-[#00A8E1] transition-colors shrink-0 cursor-pointer"
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              {myListCount > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B8F35A] px-1 text-[10px] font-bold text-[#080B10] tabular-nums">
                  {myListCount > 99 ? '99+' : myListCount}
                </span>
              )}
            </button>

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-label="Profile and settings"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-[#101720]/80 text-zinc-700 dark:text-white hover:border-[#00A8E1] transition-colors shrink-0 cursor-pointer"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </button>

              {settingsOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101720] p-3 shadow-xl space-y-2 z-50">
                  <button
                    type="button"
                    onClick={() => handleGo('/history')}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#171F2A] cursor-pointer"
                  >
                    <History className="h-4 w-4 text-[#00A8E1]" aria-hidden="true" />
                    Watch History
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setSettingsOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#171F2A] cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="h-4 w-4 text-[#B8F35A]" aria-hidden="true" />
                        Switch to Light Mode
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 text-[#00A8E1]" aria-hidden="true" />
                        Switch to Dark Mode
                      </>
                    )}
                  </button>
                  <div className="border-t border-zinc-200 dark:border-white/10 pt-2">
                    <label className="block px-3 pb-1 text-[11px] font-medium text-zinc-500 dark:text-[#A7B0BD]">
                      Interface Language
                    </label>
                    <select
                      value={uiLang}
                      onChange={(e) => {
                        onChangeLang(e.target.value as SiteLanguage);
                        setSettingsOpen(false);
                      }}
                      className="w-full rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#171F2A] px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white focus:outline-none"
                    >
                      {(Object.keys(LANGUAGE_LABELS) as SiteLanguage[]).map((code) => (
                        <option key={code} value={code}>
                          {LANGUAGE_LABELS[code]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Open menu"
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-[#101720]/80 text-zinc-700 dark:text-white cursor-pointer"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Slide-Down Drawer */}
        {menuOpen && (
          <div className="lg:hidden border-t border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101720] px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleGo(link.path)}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                    link.active
                      ? 'bg-[#00A8E1] text-[#080B10] font-semibold'
                      : 'bg-zinc-100 dark:bg-[#171F2A] text-zinc-800 dark:text-white'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleGo('/history')}
                className="rounded-lg bg-zinc-100 dark:bg-[#171F2A] px-3 py-2 text-left text-xs font-medium text-zinc-800 dark:text-white cursor-pointer"
              >
                Watch History
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-zinc-200 dark:border-white/10 pt-3">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-white cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#B8F35A]" />
                    Light Mode
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#00A8E1]" />
                    Dark Mode
                  </>
                )}
              </button>
              <select
                value={uiLang}
                aria-label="Language"
                onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
                className="rounded-lg border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#171F2A] px-3 py-2 text-xs text-zinc-900 dark:text-white"
              >
                {(Object.keys(LANGUAGE_LABELS) as SiteLanguage[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </header>

      {/* Fixed Mobile Bottom Navigation: Home, Movies, TV, Search, My List */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-200 dark:border-white/10 bg-white/95 dark:bg-[#080B10]/95 backdrop-blur-xl md:hidden"
        style={{paddingBottom: 'env(safe-area-inset-bottom)'}}
      >
        {[
          {label: 'Home', path: '/', icon: Home, active: route.name === 'home'},
          {label: 'Movies', path: '/movies', icon: Film, active: route.name === 'movies'},
          {label: 'TV', path: '/tv', icon: Tv, active: route.name === 'tv'},
          {label: 'Search', path: '/search', icon: Search, active: route.name === 'search'},
          {label: 'My List', path: '/my-list', icon: Bookmark, active: route.name === 'my-list'},
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleGo(item.path)}
              className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                item.active ? 'text-[#00A8E1]' : 'text-zinc-500 dark:text-[#A7B0BD]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
