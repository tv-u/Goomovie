import type {MediaItem} from '../types';
import {buildMediaLongTailKeywords} from './seoKeywords';
import {withBasePath} from './router';

export const PRIMARY_SITE_ORIGIN = 'https://goomovie.pages.dev';

function resolveCanonicalOrigin(): string {
  if (typeof window === 'undefined') return PRIMARY_SITE_ORIGIN;
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('.github.io')) {
    return window.location.origin;
  }
  return PRIMARY_SITE_ORIGIN;
}

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setJsonLd(data: Record<string, unknown>) {
  const id = 'googoo-route-jsonld';
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = id;
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

export function updateSEO(params: {
  title: string;
  description: string;
  keywords?: string;
  path?: string;
  image?: string;
  lang?: string;
  type?: 'website' | 'video.movie' | 'video.tv_show';
  mediaItem?: MediaItem;
  breadcrumbs?: {name: string; url: string}[];
  noindex?: boolean;
}) {
  const origin = resolveCanonicalOrigin();
  const isLegacySubpath =
    typeof window !== 'undefined' && window.location.hostname.toLowerCase().endsWith('.github.io');
  const cleanAppPath = (params.path || (typeof window !== 'undefined' ? window.location.pathname : '/')).replace(/\/+$/, '') || '/';
  const siteRoot = isLegacySubpath ? `${origin}${withBasePath('/')}`.replace(/\/+$/, '') : PRIMARY_SITE_ORIGIN;
  const fullUrl = isLegacySubpath
    ? `${origin}${withBasePath(cleanAppPath)}`
    : `${PRIMARY_SITE_ORIGIN}${cleanAppPath === '/' ? '/' : cleanAppPath}`;
  const fullTitle = `${params.title} | GOOGOO MOVIES`;

  if (params.lang) {
    document.documentElement.lang = params.lang;
  }

  document.title = fullTitle;
  setMeta('meta[name="description"]', 'name', 'description', params.description);
  setMeta(
    'meta[name="robots"]',
    'name',
    'robots',
    params.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
  );
  setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', params.description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', params.type ?? 'website');
  setMeta('meta[property="og:url"]', 'property', 'og:url', fullUrl);
  setMeta('meta[name="twitter:url"]', 'name', 'twitter:url', fullUrl);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', params.description);
  setCanonical(fullUrl);

  const kwList = params.mediaItem ? buildMediaLongTailKeywords(params.mediaItem) : [];
  const kw = params.keywords || kwList.join(', ');
  if (kw) {
    setMeta('meta[name="keywords"]', 'name', 'keywords', kw);
  }

  const ogImage = params.image || params.mediaItem?.backdrop || params.mediaItem?.poster || '';
  if (ogImage && /^https?:\/\//.test(ogImage)) {
    setMeta('meta[property="og:image"]', 'property', 'og:image', ogImage);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);
  }

  if (params.mediaItem) {
    const item = params.mediaItem;
    setJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': item.mediaType === 'tv' ? 'TVSeries' : 'Movie',
          name: item.title,
          description: item.overview,
          datePublished: item.releaseDate || (item.year > 0 ? String(item.year) : undefined),
          genre: item.genres,
          keywords: kwList.join(', '),
          inLanguage: item.language || 'en',
          countryOfOrigin: item.country ? {'@type': 'Country', name: item.country} : undefined,
          image: ogImage || undefined,
          identifier: `TMDB:${item.id}`,
          url: fullUrl,
          ...(item.rating !== null
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: item.rating,
                  bestRating: 10,
                  ratingCount: 1000,
                },
              }
            : {}),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: `${siteRoot}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name:
                item.category === 'anime'
                  ? 'Anime'
                  : item.mediaType === 'tv'
                    ? 'TV Series'
                    : 'Movies',
              item: `${siteRoot}/${item.category === 'anime' ? 'anime' : item.mediaType === 'tv' ? 'tv' : 'movies'}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: item.title,
              item: fullUrl,
            },
          ],
        },
      ],
    });
  } else if (!params.noindex) {
    setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'GOOGOO MOVIES',
      url: `${siteRoot}/`,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${siteRoot}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    });
  }
}
