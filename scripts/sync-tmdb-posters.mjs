import fs from 'node:fs';
import path from 'node:path';
import {getTmdbKeys, tmdbGetJson} from './tmdb-client.mjs';

const root = process.cwd();
const keys = getTmdbKeys();

async function searchTmdb(title, year, isTv) {
  if (keys.length === 0 || !title) return null;
  const kind = isTv ? 'tv' : 'movie';
  const params = {query: title, include_adult: 'false'};
  if (year) params[isTv ? 'first_air_date_year' : 'year'] = String(year);
  try {
    const data = await tmdbGetJson(`/search/${kind}`, params, 8000);
    return (data.results || []).find((r) => r.poster_path) || null;
  } catch {
    return null;
  }
}

async function normalizeFile(filePath) {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(raw)) return 0;
    let changed = 0;
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      if (item.poster_path && String(item.poster_path).startsWith('/')) {
        const fullUrl = `https://image.tmdb.org/t/p/w500${item.poster_path}`;
        if (!item.poster || !/^https?:\/\//.test(item.poster)) {
          item.poster = fullUrl;
          changed += 1;
        }
      } else if ((!item.poster || !/^https?:\/\//.test(item.poster)) && keys.length > 0) {
        const match = await searchTmdb(
          item.title,
          item.year,
          item.mediaType === 'tv' || item.media_type === 'tv',
        );
        if (match?.poster_path) {
          item.poster = `https://image.tmdb.org/t/p/w500${match.poster_path}`;
          if (match.backdrop_path && !item.backdrop) {
            item.backdrop = `https://image.tmdb.org/t/p/w1280${match.backdrop_path}`;
          }
          changed += 1;
        }
      }
    }
    if (changed > 0) {
      fs.writeFileSync(filePath, JSON.stringify(raw, null, 2));
    }
    return changed;
  } catch {
    return 0;
  }
}

async function main() {
  const dataDir = path.join(root, 'public/data');
  let totalUpdated = 0;
  if (fs.existsSync(dataDir)) {
    for (const file of ['movies.json', 'tv.json', 'anime.json']) {
      const full = path.join(dataDir, file);
      if (fs.existsSync(full)) {
        totalUpdated += await normalizeFile(full);
      }
    }
  }
  console.log(
    `Poster sync complete: ${totalUpdated} updated | TMDB keys configured: ${keys.length}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
