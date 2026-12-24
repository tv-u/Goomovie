import type {RouteState} from '../types';

const RAW_BASE = (import.meta.env?.BASE_URL || '/').replace(/\/+$/, '');
export const BASE_PATH = RAW_BASE === '/' ? '' : RAW_BASE;

/** Removes the configured Vite base prefix (e.g. /Goomovie) from a browser pathname */
export function stripBasePath(pathname: string): string {
  if (!BASE_PATH) return pathname || '/';
  if (pathname === BASE_PATH || pathname === `${BASE_PATH}/`) return '/';
  if (pathname.startsWith(`${BASE_PATH}/`)) {
    return pathname.slice(BASE_PATH.length) || '/';
  }
  return pathname || '/';
}

/** Prepends the configured Vite base prefix (e.g. /Goomovie) to an app-internal path */
export function withBasePath(appPath: string): string {
  const clean = appPath.startsWith('/') ? appPath : `/${appPath}`;
  if (!BASE_PATH) return clean;
  if (clean === '/') return `${BASE_PATH}/`;
  return `${BASE_PATH}${clean}`;
}

/** Resolves a public/ static asset path relative to the active base URL */
export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return BASE_PATH ? `${BASE_PATH}/${clean}` : `/${clean}`;
}

export function isStaticHost(): boolean {
  if (import.meta.env?.VITE_STATIC_HOST === 'true') return true;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
    return true;
  }
  return false;
}

export function parseRoute(pathname: string, search: string): RouteState {
  const stripped = stripBasePath(pathname);
  const clean = stripped.replace(/\/+$/, '') || '/';
  const parts = clean.split('/').filter(Boolean);
  const queryParams = new URLSearchParams(search);

  if (clean === '/' || clean === '/index.html') {
    return {name: 'home'};
  }
  if (clean === '/movies') return {name: 'movies'};
  if (clean === '/tv') return {name: 'tv'};
  if (clean === '/anime') return {name: 'anime'};
  if (clean === '/kdrama') return {name: 'kdrama'};
  if (clean === '/collections') return {name: 'collections'};
  if (clean === '/industries') return {name: 'industries'};
  if (clean === '/genres') return {name: 'genres'};
  if (clean === '/reels') return {name: 'reels'};
  if (clean === '/my-list') return {name: 'my-list'};
  if (clean === '/history') return {name: 'history'};
  if (clean === '/about') return {name: 'about'};
  if (clean === '/contact') return {name: 'contact'};
  if (clean === '/privacy') return {name: 'privacy'};
  if (clean === '/terms') return {name: 'terms'};
  if (clean === '/dmca') return {name: 'dmca'};
  if (clean === '/help') return {name: 'help'};
  if (clean === '/admin') return {name: 'admin'};

  if (clean === '/search') {
    return {name: 'search', query: queryParams.get('q') || ''};
  }

  if (parts[0] === 'movie' && parts[1]) {
    return {name: 'details', category: 'movie', slug: decodeURIComponent(parts[1])};
  }
  if (parts[0] === 'tv' && parts[1]) {
    return {name: 'details', category: 'tv', slug: decodeURIComponent(parts[1])};
  }
  if (parts[0] === 'anime' && parts[1]) {
    return {name: 'details', category: 'anime', slug: decodeURIComponent(parts[1])};
  }

  if (parts[0] === 'watch' && parts[1] === 'movie' && parts[2] && /^\d+$/.test(parts[2])) {
    return {name: 'watch-movie', id: parts[2]};
  }
  if (
    parts[0] === 'watch' &&
    parts[1] === 'tv' &&
    parts[2] &&
    /^\d+$/.test(parts[2]) &&
    parts[3] &&
    /^\d+$/.test(parts[3]) &&
    parts[4] &&
    /^\d+$/.test(parts[4])
  ) {
    return {
      name: 'watch-tv',
      id: parts[2],
      season: Number(parts[3]),
      episode: Number(parts[4]),
    };
  }

  if (parts[0] === 'genre' && parts[1]) {
    return {name: 'genre', param: decodeURIComponent(parts[1])};
  }
  if (parts[0] === 'year' && parts[1] && /^\d{4}$/.test(parts[1])) {
    return {name: 'year', param: parts[1]};
  }
  if (parts[0] === 'country' && parts[1]) {
    return {name: 'country', param: decodeURIComponent(parts[1]).toUpperCase()};
  }
  if (parts[0] === 'industry' && parts[1]) {
    return {name: 'industry', param: decodeURIComponent(parts[1]).toLowerCase()};
  }

  return {name: 'not-found'};
}
