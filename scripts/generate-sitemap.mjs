import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://tv-u.github.io/Goomovie').replace(/\/+$/, '');
const DATA_DIR = path.resolve('public/data');
const TODAY = new Date().toISOString().slice(0, 10);

const staticRoutes = [
  {loc: '/', priority: '1.0', changefreq: 'daily'},
  {loc: '/movies', priority: '0.9', changefreq: 'daily'},
  {loc: '/tv', priority: '0.9', changefreq: 'daily'},
  {loc: '/anime', priority: '0.9', changefreq: 'daily'},
  {loc: '/kdrama', priority: '0.8', changefreq: 'daily'},
  {loc: '/collections', priority: '0.8', changefreq: 'weekly'},
  {loc: '/industries', priority: '0.9', changefreq: 'weekly'},
  {loc: '/genres', priority: '0.8', changefreq: 'weekly'},
  {loc: '/reels', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/action', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/comedy', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/drama', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/sci-fi', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/horror', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/thriller', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/fantasy', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/romance', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/crime', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/animation', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/documentary', priority: '0.6', changefreq: 'weekly'},
  {loc: '/country/US', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/IN', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/KR', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/JP', priority: '0.7', changefreq: 'weekly'},
  {loc: '/about', priority: '0.4', changefreq: 'yearly'},
  {loc: '/contact', priority: '0.4', changefreq: 'yearly'},
  {loc: '/privacy', priority: '0.3', changefreq: 'yearly'},
  {loc: '/terms', priority: '0.3', changefreq: 'yearly'},
  {loc: '/dmca', priority: '0.4', changefreq: 'yearly'},
];

function readJsonSafe(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  } catch {
    return [];
  }
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function normalizeNumericId(row) {
  const raw = String(row.tmdb_id || row.id || '').replace(/^(movie|tv|anime)-/i, '').trim();
  return /^\d+$/.test(raw) ? raw : '';
}

function toPermalink(row) {
  const numId = normalizeNumericId(row);
  if (!numId) return '';
  const category =
    row.category === 'anime'
      ? 'anime'
      : row.category === 'tv' || row.mediaType === 'tv' || row.media_type === 'tv'
        ? 'tv'
        : 'movie';
  let clean = slugify(row.slug || row.title) || 'title';
  const year = Number(row.year) || 0;
  // Strip duplicated trailing tmdb id or year from pre-built slugs
  clean = clean.replace(new RegExp(`-${numId}$`), '');
  if (year > 0) {
    clean = clean.replace(new RegExp(`-${year}$`), '');
  }
  clean = clean.replace(/^-+|-+$/g, '') || 'title';
  const yearSuffix = year > 0 ? `-${year}` : '';
  return `/${category}/${numId}-${clean}${yearSuffix}`;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function mapMediaRow(row) {
  const loc = toPermalink(row);
  if (!loc) return null;
  const image =
    typeof row.poster === 'string' && /^https?:\/\//.test(row.poster)
      ? row.poster
      : typeof row.backdrop === 'string' && /^https?:\/\//.test(row.backdrop)
        ? row.backdrop
        : '';
  return {
    loc,
    lastmod: row.updatedAt || TODAY,
    changefreq: 'weekly',
    priority: '0.8',
    image,
    imageTitle: Number(row.year) > 0 ? `${row.title} (${row.year})` : row.title,
  };
}

function writeUrlSet(filename, entries) {
  const seen = new Set();
  const deduped = entries.filter((e) => {
    if (!e || !e.loc || seen.has(e.loc)) return false;
    seen.add(e.loc);
    return true;
  });

  const hasImages = deduped.some((u) => Boolean(u.image));
  const rootAttrs = hasImages
    ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
    : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${rootAttrs}>\n${deduped
    .map((u) => {
      const fullLoc = `${SITE_URL}${u.loc === '/' ? '/' : u.loc}`;
      const imageTag = u.image
        ? `\n    <image:image><image:loc>${escapeXml(u.image)}</image:loc><image:title>${escapeXml(u.imageTitle || '')}</image:title></image:image>`
        : '';
      return `  <url>\n    <loc>${escapeXml(fullLoc)}</loc>\n    <lastmod>${u.lastmod || TODAY}</lastmod>\n    <changefreq>${u.changefreq || 'weekly'}</changefreq>\n    <priority>${u.priority || '0.8'}</priority>${imageTag}\n  </url>`;
    })
    .join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.resolve('public', filename), xml);
  return deduped.length;
}

const movieRows = readJsonSafe('movies.json').map(mapMediaRow).filter(Boolean);
const tvRows = readJsonSafe('tv.json').map(mapMediaRow).filter(Boolean);
const animeRows = readJsonSafe('anime.json').map(mapMediaRow).filter(Boolean);

// Also support optional expanded catalog from tmdb-catalog.json if present (zero duplicates)
const extraCatalogPayload = readJsonSafe('tmdb-catalog.json');
const extraMovieRows = [];
const extraTvRows = [];
const extraAnimeRows = [];
if (extraCatalogPayload && Array.isArray(extraCatalogPayload.items)) {
  for (const row of extraCatalogPayload.items) {
    if (!row || !row.title) continue;
    const mapped = mapMediaRow(row);
    if (!mapped) continue;
    if (row.category === 'anime') extraAnimeRows.push(mapped);
    else if (row.category === 'tv' || row.mediaType === 'tv' || row.media_type === 'tv')
      extraTvRows.push(mapped);
    else extraMovieRows.push(mapped);
  }
}

const allMovieRows = [...movieRows, ...extraMovieRows];
const allTvRows = [...tvRows, ...extraTvRows];
const allAnimeRows = [...animeRows, ...extraAnimeRows];

const industriesPayload = readJsonSafe('industries.json');
const industryEntries =
  industriesPayload && Array.isArray(industriesPayload.industries)
    ? industriesPayload.industries
        .filter((entry) => entry && entry.slug)
        .map((entry) => ({
          loc: entry.permalink || `/industry/${slugify(entry.slug)}`,
          lastmod: TODAY,
          changefreq: 'weekly',
          priority: '0.7',
        }))
    : [];
const industryRows = [
  {loc: '/industries', lastmod: TODAY, changefreq: 'weekly', priority: '0.9'},
  ...industryEntries,
];

const mainCount = writeUrlSet('sitemap.xml', [
  ...staticRoutes,
  ...industryRows,
  ...allMovieRows,
  ...allTvRows,
  ...allAnimeRows,
]);
const moviesCount = writeUrlSet('sitemap-movies.xml', allMovieRows);
const tvCount = writeUrlSet('sitemap-tv.xml', allTvRows);
const animeCount = writeUrlSet('sitemap-anime.xml', allAnimeRows);
const industriesCount = writeUrlSet('sitemap-industries.xml', industryRows);

const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
  'sitemap.xml',
  'sitemap-movies.xml',
  'sitemap-tv.xml',
  'sitemap-anime.xml',
  'sitemap-industries.xml',
]
  .map(
    (name) =>
      `  <sitemap><loc>${escapeXml(`${SITE_URL}/${name}`)}</loc><lastmod>${TODAY}</lastmod></sitemap>`,
  )
  .join('\n')}\n</sitemapindex>\n`;

fs.writeFileSync(path.resolve('public/sitemap-index.xml'), indexXml);
const imgCount = [...allMovieRows, ...allTvRows, ...allAnimeRows].filter((r) => r.image).length;
console.log(
  `Generated Google-friendly sitemaps: ${mainCount} total unique URLs (movies=${moviesCount}, tv=${tvCount}, anime=${animeCount}, industries=${industriesCount}, withImages=${imgCount}).`,
);
