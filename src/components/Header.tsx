import {
  Bookmark,
  Film,
  HelpCircle,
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
import {PWAInstallButton} from './PWAInstallButton';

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
    {
      label: 'Industries',
      path: '/industries',
      active: route.name === 'industries' || route.name === 'industry',
    },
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
            ? 'border-b border-slate-200/80 dark:border-[#00A8FF]/20 bg-white/90 dark:bg-[#070B14]/90 backdrop-blur-xl shadow-sm dark:shadow-[0_12px_40px_-14px_rgba(0,168,255,0.35)]'
            : 'border-b border-slate-200/50 dark:border-white/5 bg-white/80 dark:bg-[#070B14]/75 backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-1.5 sm:gap-4 px-2 sm:px-6 lg:px-8">
          {/* Left: Brand Logo */}
          <button
            type="button"
            onClick={() => handleGo('/')}
            className="font-display text-[13px] sm:text-lg font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 sm:gap-2 group"
          >
            <span className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#00A8FF] via-[#00E5FF] to-[#8758FF] text-xs font-black text-[#04101f] shadow-[0_6px_20px_-6px_rgba(0,229,255,0.75)] transition-transform group-hover:scale-105">
              G
            </span>
            <span>
              GOOGOO{' '}
              <span className="hidden min-[440px]:inline bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF] bg-clip-text text-transparent">
                MOVIES
              </span>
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
                    ? 'text-slate-900 dark:text-white font-bold'
                    : 'text-slate-600 dark:text-[#AAB6C8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {link.label}
                {link.active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[3px] rounded-full bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF]" />
                )}
              </button>
            ))}
          </nav>

          {/* Right: Smart Search + 3D Green HELP + 3D Red Install App + Settings */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleGo('/search')}
              aria-label="Open Smart Search"
              className="btn-secondary h-9 w-9 p-0 sm:w-auto sm:px-3.5 text-xs whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
              <span className="hidden sm:inline">Smart Search</span>
            </button>

            <button
              type="button"
              onClick={() => handleGo('/help')}
              aria-label="Open Help & Support"
              title="Help & Support"
              className="relative inline-flex h-9 w-9 min-[420px]:w-auto items-center justify-center gap-1 rounded-xl border-t border-emerald-200/70 border-b-[3px] border-b-[#064e3b] bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] px-0 min-[420px]:px-2.5 sm:px-3 text-[11px] sm:text-xs font-extrabold tracking-wide text-white whitespace-nowrap shrink-0 cursor-pointer shadow-[0_3px_0_#053e2f,0_8px_20px_-4px_rgba(16,185,129,0.72),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-150 hover:from-[#4ade80] hover:via-[#16c98e] hover:to-[#058a65] active:translate-y-[2px] active:border-b active:shadow-[0_1px_0_#053e2f,0_3px_10px_-2px_rgba(16,185,129,0.6)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1 top-0.5 h-[42%] rounded-t-lg bg-gradient-to-b from-white/30 to-transparent"
              />
              <HelpCircle
                className="relative h-3.5 w-3.5 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <span className="hidden min-[420px]:inline relative drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]">
                HELP
              </span>
            </button>

            <PWAInstallButton variant="header3d" />

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-label="Profile and settings"
                className="btn-icon h-9 w-9 shrink-0"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </button>

              {settingsOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 dark:border-[#00A8FF]/25 bg-white dark:bg-[#0D1422] p-3 shadow-2xl space-y-2 z-50 backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => handleGo('/my-list')}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-[#141F32] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bookmark className="h-4 w-4 text-[#20D99A]" aria-hidden="true" />
                      My List
                    </span>
                    {myListCount > 0 && (
                      <span className="rounded-full bg-[#20D99A]/20 px-2 py-0.5 text-[10px] font-bold text-[#20D99A] tabular-nums">
                        {myListCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('/history')}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-[#141F32] cursor-pointer"
                  >
                    <History className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
                    Watch History
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setSettingsOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-[#141F32] cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="h-4 w-4 text-[#20D99A]" aria-hidden="true" />
                        Switch to Light Mode
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 text-[#00A8FF]" aria-hidden="true" />
                        Switch to Dark Mode
                      </>
                    )}
                  </button>
                  <div className="border-t border-slate-200 dark:border-white/10 pt-2">
                    <label className="block px-3 pb-1 text-[11px] font-medium text-slate-500 dark:text-[#AAB6C8]">
                      Interface Language
                    </label>
                    <select
                      value={uiLang}
                      onChange={(e) => {
                        onChangeLang(e.target.value as SiteLanguage);
                        setSettingsOpen(false);
                      }}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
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
              className="btn-icon lg:hidden h-9 w-9"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Slide-Down Drawer */}
        {menuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleGo(link.path)}
                  className={`rounded-xl px-3 py-2.5 text-left text-xs font-semibold cursor-pointer transition-all ${
                    link.active
                      ? 'bg-gradient-to-r from-[#00A8FF] to-[#00E5FF] text-[#04101f]'
                      : 'bg-slate-100 dark:bg-[#141F32] text-slate-800 dark:text-white'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleGo('/history')}
                className="rounded-xl bg-slate-100 dark:bg-[#141F32] px-3 py-2.5 text-left text-xs font-medium text-slate-800 dark:text-white cursor-pointer"
              >
                Watch History
              </button>
              <button
                type="button"
                onClick={() => handleGo('/help')}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-left text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                Help &amp; Support
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 dark:border-white/10 pt-3">
              <button
                type="button"
                onClick={onToggleTheme}
                className="btn-secondary h-9 px-3 text-xs"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#20D99A]" />
                    Light Mode
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#00A8FF]" />
                    Dark Mode
                  </>
                )}
              </button>
              <select
                value={uiLang}
                aria-label="Language"
                onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
                className="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#141F32] px-3 py-2 text-xs text-slate-900 dark:text-white"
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

      {/* Fixed Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 dark:border-[#00A8FF]/20 bg-white/95 dark:bg-[#070B14]/95 backdrop-blur-xl md:hidden"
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
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                item.active ? 'text-[#00E5FF]' : 'text-slate-500 dark:text-[#AAB6C8]'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 h-[2px] w-8 rounded-full bg-gradient-to-r from-[#00A8FF] to-[#8758FF]" />
              )}
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
