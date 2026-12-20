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
    <footer className="mt-20 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#080B10] pb-24 md:pb-10">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-lg font-black tracking-tight text-zinc-900 dark:text-white cursor-pointer flex items-center gap-1.5"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#00A8E1] text-[11px] font-black text-[#080B10]">
                G
              </span>
              <span>
                GOOGOO <span className="text-[#00A8E1]">MOVIES</span>
              </span>
            </button>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-600 dark:text-[#A7B0BD]">
              {t.footer.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 dark:border-white/10 bg-white dark:bg-[#101720] px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-white hover:border-[#00A8E1] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#B8F35A]" aria-hidden="true" />
                    {t.footer.lightMode}
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#00A8E1]" aria-hidden="true" />
                    {t.footer.darkMode}
                  </>
                )}
              </button>

              <label className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 dark:border-white/10 bg-white dark:bg-[#101720] px-3 py-1.5 text-xs text-zinc-800 dark:text-white">
                <Globe className="h-3.5 w-3.5 text-[#00A8E1]" aria-hidden="true" />
                <span className="sr-only">{t.footer.language}</span>
                <select
                  value={uiLang}
                  onChange={(e) => onChangeLang(e.target.value as SiteLanguage)}
                  aria-label={t.footer.language}
                  className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
                >
                  {(Object.keys(LANGUAGE_LABELS) as SiteLanguage[]).map((code) => (
                    <option key={code} value={code} className="bg-white dark:bg-[#101720]">
                      {LANGUAGE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </label>

              <PWAInstallButton />
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-white">
              {t.footer.browse}
            </h3>
            <ul className="space-y-2 text-zinc-600 dark:text-[#A7B0BD]">
              {[
                ['Movies', '/movies'],
                ['TV Shows', '/tv'],
                ['Anime', '/anime'],
                ['K-Drama', '/kdrama'],
                ['Collections', '/collections'],
                ['Genres', '/genres'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="hover:text-[#00A8E1] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-white">
              {t.footer.library}
            </h3>
            <ul className="space-y-2 text-zinc-600 dark:text-[#A7B0BD]">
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
                    className="hover:text-[#00A8E1] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-white">
              Legal & Attribution
            </h3>
            <ul className="space-y-2 text-zinc-600 dark:text-[#A7B0BD]">
              {[
                ['About GOOGOO MOVIES', '/about'],
                ['Contact', '/contact'],
                ['Privacy Policy', '/privacy'],
                ['Terms of Service', '/terms'],
                ['DMCA / Copyright Contact', '/dmca'],
              ].map(([label, path]) => (
                <li key={path}>
                  <button
                    type="button"
                    onClick={() => onNavigate(path)}
                    className="hover:text-[#00A8E1] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
            <p className="pt-2 text-xs leading-relaxed text-zinc-500 dark:text-[#A7B0BD]/80">
              This product uses the TMDB API but is not endorsed or certified by TMDB.
              TMDB metadata does not grant streaming rights; access only authorized media.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-zinc-200 dark:border-white/10 pt-6 text-xs text-zinc-500 dark:text-[#A7B0BD] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} GOOGOO MOVIES. Content Disclaimer: Metadata index & authorized player hub.</p>
          <p>16-Server Switching · frameXTV Embed · Daily GitHub Actions Catalog Sync</p>
        </div>
      </div>
    </footer>
  );
}
