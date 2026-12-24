import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://goomovie.pages.dev').replace(/\/+$/, '');
const DATA_DIR = path.resolve('public/data');
const TODAY = new Date().toISOString().slice(0, 10);
const MAX_URLS_PER_SITEMAP = 45000;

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
  {loc: '/genre/adventure', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/comedy', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/drama', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/sci-fi', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/horror', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/thriller', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/fantasy', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/mystery', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/romance', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/crime', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/animation', priority: '0.7', changefreq: 'weekly'},
  {loc: '/genre/documentary', priority: '0.6', changefreq: 'weekly'},
  {loc: '/country/US', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/IN', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/KR', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/JP', priority: '0.7', changefreq: 'weekly'},
  {loc: '/country/GB', priority: '0.6', changefreq: 'weekly'},
  {loc: '/country/FR', priority: '0.6', changefreq: 'weekly'},
  {loc: '/country/DE', priority: '0.6', changefreq: 'weekly'},
  {loc: '/country/ES', priority: '0.6', changefreq: 'weekly'},
  {loc: '/country/TR', priority: '0.6', changefreq: 'weekly'},
  {loc: '/help', priority: '0.6', changefreq: 'monthly'},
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
    return null;
  }
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function normalizeNumericId(row) {
  const raw = String(row.tmdb_id || row.id || '').replace(/^(movie|tv|anime)-/i, '').trim();
  return /^\d+$/.test(raw) ? raw : '';
}

function classifyRow(row) {
  if (row.category === 'anime') return 'anime';
  if (row.category === 'tv' || row.mediaType === 'tv' || row.media_type === 'tv') return 'tv';
  return 'movie';
}

function toPermalink(row) {
  const numId = normalizeNumericId(row);
  if (!numId) return '';
  const category = classifyRow(row);
  let clean = slugify(row.slug || row.title || row.name) || 'title';
  const year = Number(row.year) || 0;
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
  if (!row || typeof row !== 'object') return null;
  const title = row.title || row.name || '';
  if (!title) return null;
  const loc = toPermalink(row);
  if (!loc) return null;
  const category = classifyRow(row);
  const image =
    typeof row.poster === 'string' && /^https?:\/\//.test(row.poster)
      ? row.poster
      : typeof row.poster_path === 'string' && row.poster_path.startsWith('/')
        ? `https://image.tmdb.org/t/p/w500${row.poster_path}`
        : typeof row.backdrop === 'string' && /^https?:\/\//.test(row.backdrop)
          ? row.backdrop
          : '';
  const rawDate = String(row.updatedAt || row.updated_at || '').slice(0, 10);
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : TODAY;
  return {
    category,
    numId: normalizeNumericId(row),
    loc,
    lastmod,
    changefreq: 'weekly',
    priority: '0.8',
    image,
    imageTitle: Number(row.year) > 0 ? `${title} (${row.year})` : title,
  };
}

function dedupeEntries(entries) {
  const byKey = new Map();
  for (const e of entries) {
    if (!e || !e.loc) continue;
    const dedupeKey = e.numId ? `${e.category}:${e.numId}` : e.loc;
    const existing = byKey.get(dedupeKey);
    if (!existing) {
      byKey.set(dedupeKey, e);
    } else if (!existing.image && e.image) {
      byKey.set(dedupeKey, {...existing, image: e.image, imageTitle: e.imageTitle || existing.imageTitle});
    }
  }
  return Array.from(byKey.values());
}

function writeShardedUrlSet(baseName, entries) {
  const deduped = dedupeEntries(entries);
  const generatedFiles = [];

  const writeOne = (filename, slice) => {
    const hasImages = slice.some((u) => Boolean(u.image));
    const rootAttrs = hasImages
      ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
      : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${rootAttrs}>\n${slice
      .map((u) => {
        const fullLoc = `${SITE_URL}${u.loc === '/' ? '/' : u.loc}`;
        const imageTag = u.image
          ? `\n    <image:image><image:loc>${escapeXml(u.image)}</image:loc><image:title>${escapeXml(u.imageTitle || '')}</image:title></image:image>`
          : '';
        return `  <url>\n    <loc>${escapeXml(fullLoc)}</loc>\n    <lastmod>${u.lastmod || TODAY}</lastmod>\n    <changefreq>${u.changefreq || 'weekly'}</changefreq>\n    <priority>${u.priority || '0.8'}</priority>${imageTag}\n  </url>`;
      })
      .join('\n')}\n</urlset>\n`;
    fs.writeFileSync(path.resolve('public', filename), xml);
    generatedFiles.push(filename);
  };

  if (deduped.length <= MAX_URLS_PER_SITEMAP) {
    writeOne(baseName, deduped);
  } else {
    const stem = baseName.replace(/\.xml$/, '');
    let part = 1;
    for (let i = 0; i < deduped.length; i += MAX_URLS_PER_SITEMAP) {
      writeOne(`${stem}-${part}.xml`, deduped.slice(i, i + MAX_URLS_PER_SITEMAP));
      part += 1;
    }
  }
  return {count: deduped.length, files: generatedFiles};
}

// Collect EVERY single media item from ALL JSON files in public/data/ (zero skipped files!)
const collectedMedia = [];
const pushArray = (arr) => {
  if (!Array.isArray(arr)) return;
  for (const row of arr) {
    const mapped = mapMediaRow(row);
    if (mapped) collectedMedia.push(mapped);
  }
};

pushArray(readJsonSafe('movies.json'));
pushArray(readJsonSafe('tv.json'));
pushArray(readJsonSafe('anime.json'));
pushArray(readJsonSafe('latest.json'));
pushArray(readJsonSafe('trending.json'));
pushArray(readJsonSafe('search-index.json'));

const tmdbCatalog = readJsonSafe('tmdb-catalog.json');
pushArray(Array.isArray(tmdbCatalog) ? tmdbCatalog : tmdbCatalog?.items);

const homeJson = readJsonSafe('home.json');
if (homeJson && typeof homeJson === 'object') {
  for (const val of Object.values(homeJson)) {
    if (Array.isArray(val)) pushArray(val);
  }
}

const dedupedMedia = dedupeEntries(collectedMedia);
const allMovieRows = dedupedMedia.filter((r) => r.category === 'movie');
const allTvRows = dedupedMedia.filter((r) => r.category === 'tv');
const allAnimeRows = dedupedMedia.filter((r) => r.category === 'anime');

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

const mainRes = writeShardedUrlSet('sitemap.xml', [
  ...staticRoutes,
  ...industryRows,
  ...allMovieRows,
  ...allTvRows,
  ...allAnimeRows,
]);
const moviesRes = writeShardedUrlSet('sitemap-movies.xml', allMovieRows);
const tvRes = writeShardedUrlSet('sitemap-tv.xml', allTvRows);
const animeRes = writeShardedUrlSet('sitemap-anime.xml', allAnimeRows);
const industriesRes = writeShardedUrlSet('sitemap-industries.xml', industryRows);

const bulkShardFiles = fs
  .readdirSync(path.resolve('public'))
  .filter((name) => /^sitemap-(movies|tv|anime)-bulk-\d+\.xml$/.test(name))
  .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));

const indexFiles = Array.from(
  new Set([
    ...mainRes.files,
    ...moviesRes.files,
    ...tvRes.files,
    ...animeRes.files,
    ...industriesRes.files,
    ...bulkShardFiles,
  ]),
);

const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexFiles
  .map(
    (name) =>
      `  <sitemap><loc>${escapeXml(`${SITE_URL}/${name}`)}</loc><lastmod>${TODAY}</lastmod></sitemap>`,
  )
  .join('\n')}\n</sitemapindex>\n`;

fs.writeFileSync(path.resolve('public/sitemap-index.xml'), indexXml);
const imgCount = dedupedMedia.filter((r) => r.image).length;
console.log(
  `Generated ADVANCED Google-friendly sitemaps for ${SITE_URL}: ${mainRes.count} core unique URLs across ${indexFiles.length} sitemaps (movies=${moviesRes.count}, tv=${tvRes.count}, anime=${animeRes.count}, industries=${industriesRes.count}, static=${staticRoutes.length}, withImages=${imgCount}, bulkShards=${bulkShardFiles.length}).`,
);
