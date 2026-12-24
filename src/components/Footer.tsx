import {Globe, Moon, Sun} from 'lucide-react';
import {LANGUAGE_LABELS, getTranslations} from '../lib/i18n';
import type {SiteLanguage} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface FooterProps {
  theme: 'dark' | 'light';
  uiLang: SiteLanguage;
  onChangeLang: (lang: SiteLanguage) => void;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export function Footer({
  theme,
  uiLang,
  onChangeLang,
  onToggleTheme,
  onNavigate,
}: FooterProps) {
  const t = getTranslations(uiLang);

  return (
    <footer className="mt-20 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070B14] pb-24 md:pb-10">
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#00A8FF]/50 to-transparent" />
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-lg font-black tracking-tight text-slate-900 dark:text-white cursor-pointer flex items-center gap-2"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#00A8FF] via-[#00E5FF] to-[#8758FF] text-xs font-black text-[#04101f]">
                G
              </span>
              <span>
                GOOGOO{' '}
                <span className="bg-gradient-to-r from-[#00A8FF] via-[#00E5FF] to-[#8758FF] bg-clip-text text-transparent">
                  MOVIES
                </span>
              </span>
            </button>
            <p className="max-w-sm text-sm leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
              {t.footer.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleTheme}
                className="btn-secondary h-9 px-3.5 text-xs"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#20D99A]" aria-hidden="true" />
                    {t.footer.lightMode}
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#00A8FF]" aria-hidden="true" />
                    {t.footer.darkMode}
                  </>
                )}
              </button>

              <label className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141F32] px-3 text-xs text-slate-800 dark:text-white">
                <Globe className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden="true" />
                <span className="sr-only">{t.footer.language}</span>
                <select
                  value={uiLang}
                  onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
                  aria-label={t.footer.language}
                  className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
                >
                  {(Object.keys(LANGUAGE_LABELS) as SiteLanguage[]).map((code) => (
                    <option key={code} value={code} className="bg-white dark:bg-[#0D1422]">
                      {LANGUAGE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </label>

              <PWAInstallButton />
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              {t.footer.browse}
            </h3>
            <ul className="space-y-2 text-slate-600 dark:text-[#AAB6C8]">
              {[
                ['Movies', '/movies'],
                ['TV Shows', '/tv'],
                ['Anime', '/anime'],
                ['K-Drama', '/kdrama'],
                ['Collections', '/collections'],
                ['All World Industries', '/industries'],
                ['Genres', '/genres'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="hover:text-[#00E5FF] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              {t.footer.library}
            </h3>
            <ul className="space-y-2 text-slate-600 dark:text-[#AAB6C8]">
              {[
                ['Watchlist', '/my-list'],
                ['Watch History', '/history'],
                ['Smart Search', '/search'],
                ['Quick Reels', '/reels'],
                ['Hollywood', '/country/US'],
                ['India & Bollywood', '/country/IN'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="hover:text-[#00E5FF] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Legal & Attribution
            </h3>
            <ul className="space-y-2 text-slate-600 dark:text-[#AAB6C8]">
              {[
                ['About GOOGOO MOVIES', '/about'],
                ['Help & Support', '/help'],
                ['Contact', '/contact'],
                ['Privacy Policy', '/privacy'],
                ['Terms of Service', '/terms'],
                ['DMCA / Copyright Contact', '/dmca'],
                ['Admin Analytics', '/admin'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="hover:text-[#00E5FF] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
            <p className="pt-2 text-xs leading-relaxed text-slate-500 dark:text-[#AAB6C8]/80">
              This product uses the TMDB API but is not endorsed or certified by TMDB.
              TMDB metadata does not grant streaming rights; access only authorized media.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200 dark:border-white/10 pt-6 text-xs text-slate-500 dark:text-[#AAB6C8] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} GOOGOO MOVIES. Content Disclaimer: Metadata index & authorized player hub.</p>
          <p>5s Smart Failover · frameXTV Embed · Daily Catalog Sync</p>
        </div>
      </div>
    </footer>
  );
}
