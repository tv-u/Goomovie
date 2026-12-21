import fs from 'node:fs';
import path from 'node:path';
import {getTmdbKeys, tmdbGetJson} from './tmdb-client.mjs';

const root = process.cwd();
const ORIGIN = 'https://tv-u.github.io';
const BASE = '/Goomovie';
const keys = getTmdbKeys();

const slugify = (s) =>
  String(s || 'item')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'item';

async function pull(endpoint, pages = 2) {
  if (keys.length === 0) return [];
  const rows = [];
  for (let p = 1; p <= pages; p += 1) {
    try {
      const json = await tmdbGetJson(endpoint, {page: String(p), language: 'en-US'});
      if (Array.isArray(json.results)) rows.push(...json.results);
    } catch (err) {
      console.warn(`Skipping ${endpoint} page ${p}: ${err.message}`);
      break;
    }
  }
  return rows;
}

const map = new Map();
const catalogFile = path.join(root, 'public/data/tmdb-catalog.json');
fs.mkdirSync(path.dirname(catalogFile), {recursive: true});

if (fs.existsSync(catalogFile)) {
  try {
    const old = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
    for (const it of Array.isArray(old) ? old : old?.items || []) {
      const kind = it.media_type === 'tv' ? 'tv' : 'movie';
      const id = it.tmdb_id || it.id;
      if (id) map.set(`${kind}-${id}`, it);
    }
  } catch {
    // start fresh if unreadable
  }
}

for (const [ep, kind] of [
  ['/trending/movie/week', 'movie'],
  ['/movie/popular', 'movie'],
  ['/trending/tv/week', 'tv'],
  ['/tv/popular', 'tv'],
]) {
  for (const r of await pull(ep, 2)) {
    const title = r.title || r.name;
    if (!r.id || !title) continue;
    const year = (r.release_date || r.first_air_date || '').slice(0, 4);
    const cleanSlug = slugify(title);
    const yearSuffix = year ? `-${year}` : '';
    const permalink = `${BASE}/${kind}/${r.id}-${cleanSlug}${yearSuffix}`;
    map.set(`${kind}-${r.id}`, {
      id: `${kind}-${r.id}`,
      tmdb_id: r.id,
      media_type: kind,
      title,
      slug: cleanSlug,
      permalink,
      canonical: `${ORIGIN}${permalink}`,
      year,
      popularity: Number(r.popularity || 0),
      vote_average: Number(r.vote_average || 0),
      poster_path: r.poster_path || null,
      backdrop_path: r.backdrop_path || null,
      poster: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : '',
      backdrop: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : '',
    });
  }
}

const items = [...map.values()].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
fs.writeFileSync(
  catalogFile,
  JSON.stringify({updated_at: new Date().toISOString(), total: items.length, items}, null, 2),
);

// NOTE: Sitemaps, robots.txt, index.html, and public/404.html are managed cleanly
// by scripts/generate-sitemap.mjs and the Vite build so SPA redirects never break.
console.log(
  `Synced tmdb-catalog.json: ${items.length} items | TMDB keys configured: ${keys.length}`,
);
