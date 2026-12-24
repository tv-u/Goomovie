import fs from 'node:fs';
import path from 'node:path';
import {getTmdbKeys, tmdbGetJson} from './tmdb-client.mjs';

const SITE_URL = (process.env.SITE_URL || 'https://goomovie.pages.dev').replace(/\/+$/, '');
const DATA_DIR = path.resolve('public/data');
const PUBLIC_DIR = path.resolve('public');
const BULK_CATALOG_FILE = path.join(DATA_DIR, 'bulk-sitemap-catalog.json');
const BULK_STATE_FILE = path.join(DATA_DIR, 'tmdb-bulk-state.json');

const TODAY = new Date().toISOString().slice(0, 10);
const MAX_URLS_PER_SITEMAP = 45000;

const RAW_TARGET = Number(process.env.TARGET_URLS || 100000);
const TARGET_URLS = Number.isFinite(RAW_TARGET)
  ? Math.min(200000, Math.max(50000, Math.floor(RAW_TARGET)))
  : 100000;

const RAW_MAX_REQ = Number(process.env.MAX_REQUESTS_PER_RUN || 800);
const MAX_REQUESTS_PER_RUN = Number.isFinite(RAW_MAX_REQ)
  ? Math.min(3000, Math.max(10, Math.floor(RAW_MAX_REQ)))
  : 800;

const RAW_MAX_PAGES = Number(process.env.MAX_PAGES_PER_SLICE || 12);
const MAX_PAGES_PER_SLICE = Number.isFinite(RAW_MAX_PAGES)
  ? Math.min(500, Math.max(1, Math.floor(RAW_MAX_PAGES)))
  : 12;

const WORLD_LANGUAGES = [
  'en', 'hi', 'te', 'ta', 'ml', 'kn', 'ko', 'ja', 'zh', 'es', 'fr', 'de',
  'it', 'tr', 'pt', 'ru', 'ar', 'th', 'id', 'pa', 'mr', 'bn', 'gu',
];

const YEARS = [];
for (let y = 2026; y >= 1980; y -= 1) YEARS.push(y);

// Deterministic list of (type, year, language) slices across movies and TV/drama/anime
const SLICES = [];
for (const year of YEARS) {
  for (const lang of WORLD_LANGUAGES) {
    SLICES.push({type: 'movie', year, lang});
    SLICES.push({type: 'tv', year, lang});
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function categoryCodeToName(code) {
  if (code === 'a') return 'anime';
  if (code === 't') return 'tv';
  return 'movie';
}

function toPermalinkFromCompact(row) {
  const [code, rawId, title, year] = row;
  const numId = String(rawId || '').trim();
  if (!/^\d+$/.test(numId)) return '';
  const category = categoryCodeToName(code);
  const y = Number(year) || 0;
  let clean = slugify(title) || 'title';
  clean = clean.replace(new RegExp(`-${numId}$`), '');
  if (y > 0) clean = clean.replace(new RegExp(`-${y}$`), '');
  clean = clean.replace(/^-+|-+$/g, '') || 'title';
  return `/${category}/${numId}-${clean}${y > 0 ? `-${y}` : ''}`;
}

function writeBulkShards(rows) {
  const byCategory = {movie: [], tv: [], anime: []};
  for (const row of rows) {
    const cat = categoryCodeToName(row[0]);
    byCategory[cat].push(row);
  }

  // Clean old bulk shard XMLs so stale high-number shards never linger
  const existingFiles = fs.readdirSync(PUBLIC_DIR);
  for (const name of existingFiles) {
    if (/^sitemap-(movies|tv|anime)-bulk-\d+\.xml$/.test(name)) {
      fs.unlinkSync(path.join(PUBLIC_DIR, name));
    }
  }

  const createdFiles = [];
  const shardConfig = [
    ['movies', byCategory.movie],
    ['tv', byCategory.tv],
    ['anime', byCategory.anime],
  ];

  for (const [label, list] of shardConfig) {
    if (list.length === 0) continue;
    let part = 1;
    for (let i = 0; i < list.length; i += MAX_URLS_PER_SITEMAP) {
      const slice = list.slice(i, i + MAX_URLS_PER_SITEMAP);
      const filename = `sitemap-${label}-bulk-${part}.xml`;
      const hasImages = slice.some((r) => typeof r[4] === 'string' && r[4].startsWith('/'));
      const rootAttrs = hasImages
        ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
        : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

      const body = slice
        .map((r) => {
          const loc = toPermalinkFromCompact(r);
          if (!loc) return '';
          const fullLoc = `${SITE_URL}${loc}`;
          const posterPath = typeof r[4] === 'string' && r[4].startsWith('/') ? r[4] : '';
          const title = String(r[2] || '').trim();
          const year = Number(r[3]) || 0;
          const imageTag = posterPath
            ? `\n    <image:image><image:loc>${escapeXml(`https://image.tmdb.org/t/p/w500${posterPath}`)}</image:loc><image:title>${escapeXml(year > 0 ? `${title} (${year})` : title)}</image:title></image:image>`
            : '';
          return `  <url>\n    <loc>${escapeXml(fullLoc)}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>${imageTag}\n  </url>`;
        })
        .filter(Boolean)
        .join('\n');

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${rootAttrs}>\n${body}\n</urlset>\n`;
      fs.writeFileSync(path.join(PUBLIC_DIR, filename), xml);
      createdFiles.push(filename);
      part += 1;
    }
  }

  return createdFiles;
}

function updateSitemapIndex(bulkShardFiles) {
  const indexPath = path.join(PUBLIC_DIR, 'sitemap-index.xml');
  const baseFiles = [
    'sitemap.xml',
    'sitemap-movies.xml',
    'sitemap-tv.xml',
    'sitemap-anime.xml',
    'sitemap-industries.xml',
  ].filter((name) => fs.existsSync(path.join(PUBLIC_DIR, name)));

  const allFiles = Array.from(new Set([...baseFiles, ...bulkShardFiles])).sort((a, b) => {
    if (a === 'sitemap.xml') return -1;
    if (b === 'sitemap.xml') return 1;
    return a.localeCompare(b, undefined, {numeric: true});
  });

  const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allFiles
    .map(
      (name) =>
        `  <sitemap><loc>${escapeXml(`${SITE_URL}/${name}`)}</loc><lastmod>${TODAY}</lastmod></sitemap>`,
    )
    .join('\n')}\n</sitemapindex>\n`;
  fs.writeFileSync(indexPath, indexXml);
}

async function main() {
  const keys = getTmdbKeys();
  if (keys.length === 0) {
    console.log(
      `[bulk-sitemap] No TMDB_API_KEY configured — skipping real bulk harvest. Add TMDB_API_KEY (and optional TMDB_API_KEY_2) in GitHub Secrets to grow sitemaps automatically from 50,000 up to 200,000 real TMDB URLs.`,
    );
    return;
  }

  fs.mkdirSync(DATA_DIR, {recursive: true});

  // Compact row tuple: [categoryCode ('m'|'t'|'a'), id, title, year, posterPath]
  const existingPayload = readJsonSafe(BULK_CATALOG_FILE, null);
  const existingRows = Array.isArray(existingPayload?.items) ? existingPayload.items : [];
  const state = readJsonSafe(BULK_STATE_FILE, {
    sliceIndex: 0,
    page: 1,
    totalRequests: 0,
    completed: false,
  });

  const byKey = new Map();
  for (const row of existingRows) {
    if (Array.isArray(row) && row.length >= 3 && /^\d+$/.test(String(row[1]))) {
      const key = `${row[0]}:${row[1]}`;
      byKey.set(key, row);
    }
  }

  if (byKey.size >= TARGET_URLS) {
    console.log(
      `[bulk-sitemap] Already indexed ${byKey.size.toLocaleString()} real TMDB URLs (target=${TARGET_URLS.toLocaleString()}). Refreshing shard XMLs only.`,
    );
    const shards = writeBulkShards(Array.from(byKey.values()));
    updateSitemapIndex(shards);
    return;
  }

  let sliceIndex = Number(state.sliceIndex) || 0;
  let page = Number(state.page) || 1;
  let requestsUsed = 0;
  let added = 0;

  while (
    sliceIndex < SLICES.length &&
    requestsUsed < MAX_REQUESTS_PER_RUN &&
    byKey.size < TARGET_URLS
  ) {
    const slice = SLICES[sliceIndex];
    const endpoint = slice.type === 'movie' ? '/discover/movie' : '/discover/tv';
    const params =
      slice.type === 'movie'
        ? {
            primary_release_year: slice.year,
            with_original_language: slice.lang,
            sort_by: 'popularity.desc',
            include_adult: 'false',
            page,
          }
        : {
            first_air_date_year: slice.year,
            with_original_language: slice.lang,
            sort_by: 'popularity.desc',
            include_adult: 'false',
            page,
          };

    try {
      const data = await tmdbGetJson(endpoint, params, 15000);
      requestsUsed += 1;
      const results = Array.isArray(data?.results) ? data.results : [];
      const totalPages = Math.min(Number(data?.total_pages) || 1, MAX_PAGES_PER_SLICE, 500);

      for (const item of results) {
        if (!item || typeof item !== 'object') continue;
        const id = Number(item.id);
        if (!Number.isInteger(id) || id <= 0) continue;
        const title = String(item.title || item.name || '').trim();
        if (!title) continue;
        const rawDate = String(item.release_date || item.first_air_date || '');
        const year = /^\d{4}/.test(rawDate) ? Number(rawDate.slice(0, 4)) : slice.year;
        const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : [];
        const isAnime = slice.lang === 'ja' && genreIds.includes(16);
        const code = isAnime ? 'a' : slice.type === 'tv' ? 't' : 'm';
        const posterPath =
          typeof item.poster_path === 'string' && item.poster_path.startsWith('/')
            ? item.poster_path
            : '';

        const key = `${code}:${id}`;
        if (!byKey.has(key)) {
          byKey.set(key, [code, id, title.slice(0, 90), year, posterPath]);
          added += 1;
        } else if (posterPath && !byKey.get(key)[4]) {
          const prev = byKey.get(key);
          byKey.set(key, [prev[0], prev[1], prev[2], prev[3], posterPath]);
        }

        if (byKey.size >= TARGET_URLS) break;
      }

      if (page >= totalPages || results.length === 0) {
        sliceIndex += 1;
        page = 1;
      } else {
        page += 1;
      }

      // Gentle throttle across TMDB API keys (~25 req/s cap safety)
      if (requestsUsed % 20 === 0) {
        await sleep(300);
      }
    } catch (err) {
      requestsUsed += 1;
      console.warn(
        `[bulk-sitemap] Slice ${slice.type}/${slice.year}/${slice.lang} p${page} skipped: ${err?.message || err}`,
      );
      sliceIndex += 1;
      page = 1;
      await sleep(500);
    }
  }

  const allRows = Array.from(byKey.values());
  const nextState = {
    sliceIndex,
    page,
    totalSlices: SLICES.length,
    totalRequests: (Number(state.totalRequests) || 0) + requestsUsed,
    totalUrls: allRows.length,
    targetUrls: TARGET_URLS,
    completed: allRows.length >= TARGET_URLS || sliceIndex >= SLICES.length,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    BULK_CATALOG_FILE,
    JSON.stringify({updatedAt: nextState.updatedAt, count: allRows.length, items: allRows}),
  );
  fs.writeFileSync(BULK_STATE_FILE, JSON.stringify(nextState, null, 2));

  const shards = writeBulkShards(allRows);
  updateSitemapIndex(shards);

  console.log(
    `[bulk-sitemap] Harvested +${added.toLocaleString()} new real TMDB URLs in ${requestsUsed} requests. Total indexed=${allRows.length.toLocaleString()} / ${TARGET_URLS.toLocaleString()} across ${shards.length} bulk shard XMLs (slice ${sliceIndex}/${SLICES.length}, page ${page}).`,
  );
}

main().catch((err) => {
  console.error('[bulk-sitemap] Fatal error:', err?.message || err);
  process.exit(1);
});
