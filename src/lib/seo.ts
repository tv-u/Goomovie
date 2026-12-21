import type {MediaItem} from '../types';
import {withBasePath} from './router';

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

function buildLongTailKeywords(item: MediaItem): string {
  const base = [
    `${item.title} ${item.year || ''} TMDB ${item.id}`.trim(),
    `${item.title} ${item.mediaType === 'tv' ? 'episodes season guide' : 'movie details'}`,
    ...item.genres.slice(0, 3).map((g) => `${g.toLowerCase()} ${item.category} ${item.year || ''}`.trim()),
    `${item.country} ${item.category} catalog`,
    ...(item.audioTags || []).map((a) => `${item.title} ${a} audio info`),
  ];
  return base.filter(Boolean).join(', ');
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
}) {
  const origin = window.location.origin;
  const siteRoot = `${origin}${withBasePath('/')}`.replace(/\/+$/, '');
  const fullUrl = params.path
    ? `${origin}${withBasePath(params.path)}`
    : `${origin}${window.location.pathname}`;
  const fullTitle = `${params.title} | GOOGOO MOVIES`;

  if (params.lang) {
    document.documentElement.lang = params.lang;
  }

  document.title = fullTitle;
  setMeta('meta[name="description"]', 'name', 'description', params.description);
  setMeta('meta[name="robots"]', 'name', 'robots', 'index, follow, max-image-preview:large');
  setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', params.description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', params.type ?? 'website');
  setMeta('meta[property="og:url"]', 'property', 'og:url', fullUrl);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', params.description);
  setCanonical(fullUrl);

  const kw = params.keywords || (params.mediaItem ? buildLongTailKeywords(params.mediaItem) : '');
  if (kw) {
    setMeta('meta[name="keywords"]', 'name', 'keywords', kw);
  }

  if (params.image && /^https?:\/\//.test(params.image)) {
    setMeta('meta[property="og:image"]', 'property', 'og:image', params.image);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', params.image);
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
          datePublished: item.releaseDate || String(item.year),
          genre: item.genres,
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
              name: item.category === 'anime' ? 'Anime' : item.mediaType === 'tv' ? 'TV Series' : 'Movies',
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
  } else {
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
