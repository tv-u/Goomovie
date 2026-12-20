import type {RouteState} from '../types';

export function parseRoute(pathname: string, search: string): RouteState {
  const clean = pathname.replace(/\/+$/, '') || '/';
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
  if (clean === '/genres') return {name: 'genres'};
  if (clean === '/reels') return {name: 'reels'};
  if (clean === '/my-list') return {name: 'my-list'};
  if (clean === '/history') return {name: 'history'};
  if (clean === '/about') return {name: 'about'};
  if (clean === '/contact') return {name: 'contact'};
  if (clean === '/privacy') return {name: 'privacy'};
  if (clean === '/terms') return {name: 'terms'};
  if (clean === '/dmca') return {name: 'dmca'};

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

  return {name: 'not-found'};
}
