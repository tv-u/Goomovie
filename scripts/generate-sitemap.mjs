import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://tv-u.github.io/Goomovie').replace(/\/+$/, '');
const DATA_DIR = path.resolve('public/data');
const TODAY = new Date().toISOString().slice(0, 10);

const staticRoutes = [
  {loc: '/', priority: '1.0', changefreq: 'daily'},
  {loc: '/movies', priority: '0.9', changefreq: 'daily'},
  {loc: '/tv', priority: '0.9', changefreq: 'daily'},
  {loc: '/anime', priority: '0.8', changefreq: 'daily'},
  {loc: '/kdrama', priority: '0.8', changefreq: 'daily'},
  {loc: '/collections', priority: '0.8', changefreq: 'weekly'},
  {loc: '/genres', priority: '0.8', changefreq: 'weekly'},
  {loc: '/reels', priority: '0.7', changefreq: 'weekly'},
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

function toPermalink(row) {
  if (row.permalink) return row.permalink;
  const clean = String(row.slug || row.title || 'title')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const yearSuffix = row.year > 0 ? `-${row.year}` : '';
  return `/${row.category}/${row.id}-${clean}${yearSuffix}`;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function writeUrlSet(filename, entries) {
  const seen = new Set();
  const deduped = entries.filter((e) => {
    if (seen.has(e.loc)) return false;
    seen.add(e.loc);
    return true;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${deduped
    .map(
      (u) =>
        `  <url><loc>${escapeXml(`${SITE_URL}${u.loc}`)}</loc><lastmod>${u.lastmod || TODAY}</lastmod><changefreq>${u.changefreq || 'weekly'}</changefreq><priority>${u.priority || '0.8'}</priority></url>`,
    )
    .join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.resolve('public', filename), xml);
  return deduped.length;
}

const movieRows = readJsonSafe('movies.json').map((row) => ({
  loc: toPermalink(row),
  lastmod: row.updatedAt || TODAY,
  changefreq: 'weekly',
  priority: '0.8',
}));

const tvRows = readJsonSafe('tv.json').map((row) => ({
  loc: toPermalink(row),
  lastmod: row.updatedAt || TODAY,
  changefreq: 'weekly',
  priority: '0.8',
}));

const animeRows = readJsonSafe('anime.json').map((row) => ({
  loc: toPermalink(row),
  lastmod: row.updatedAt || TODAY,
  changefreq: 'weekly',
  priority: '0.8',
}));

const mainCount = writeUrlSet('sitemap.xml', [...staticRoutes, ...movieRows, ...tvRows, ...animeRows]);
writeUrlSet('sitemap-movies.xml', movieRows);
writeUrlSet('sitemap-tv.xml', tvRows);
writeUrlSet('sitemap-anime.xml', animeRows);

const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
  'sitemap.xml',
  'sitemap-movies.xml',
  'sitemap-tv.xml',
  'sitemap-anime.xml',
]
  .map(
    (name) =>
      `  <sitemap><loc>${escapeXml(`${SITE_URL}/${name}`)}</loc><lastmod>${TODAY}</lastmod></sitemap>`,
  )
  .join('\n')}\n</sitemapindex>\n`;

fs.writeFileSync(path.resolve('public/sitemap-index.xml'), indexXml);
console.log(`Generated sitemap-index.xml and sitemap.xml with ${mainCount} unique canonical URLs.`);
