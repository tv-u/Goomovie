import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://goomovie.pages.dev').replace(/\/+$/, '');
const DATA_DIR = path.resolve('public/data');

const LANG_LABELS = {
  en: 'English', hi: 'Hindi', te: 'Telugu', ta: 'Tamil', ml: 'Malayalam', kn: 'Kannada',
  bn: 'Bengali', mr: 'Marathi', pa: 'Punjabi', gu: 'Gujarati', ja: 'Japanese', ko: 'Korean',
  zh: 'Chinese', es: 'Spanish', fr: 'French', de: 'German', tr: 'Turkish', it: 'Italian',
  pt: 'Portuguese', ru: 'Russian', ar: 'Arabic', th: 'Thai', id: 'Indonesian',
};

function slugify(value) {
  return (
    String(value || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || 'title'
  );
}

function buildKeywords(row, numId, category, mediaType) {
  const title = String(row.title || '').trim();
  const yr = Number(row.year) > 0 ? String(Number(row.year)) : '';
  const langCode = String(row.language || 'en').toLowerCase();
  const langName = LANG_LABELS[langCode] || langCode.toUpperCase();
  const kindWord = category === 'anime' ? 'anime' : mediaType === 'tv' ? 'web series TV show' : 'movie';
  const genres = Array.isArray(row.genres) ? row.genres.slice(0, 3) : [];
  const raw = [
    `${title} ${yr} TMDB ${numId}`.replace(/\s+/g, ' ').trim(),
    `${title} ${yr} ${kindWord} synopsis cast guide`.replace(/\s+/g, ' ').trim(),
    `${title} ${langName} ${mediaType === 'tv' ? 'episode list' : 'release date rating'}`.trim(),
    genres[0] ? `best ${langName} ${String(genres[0]).toLowerCase()} ${category} ${yr}`.replace(/\s+/g, ' ').trim() : '',
    `${row.country || 'World'} ${category} ${yr} catalog`.replace(/\s+/g, ' ').trim(),
  ].filter(Boolean);
  return [...new Set(raw)];
}

function enrichFile(filename, isWrapped = false) {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return 0;
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const list = isWrapped ? (Array.isArray(raw?.items) ? raw.items : []) : Array.isArray(raw) ? raw : [];
  let updated = 0;
  const enriched = list.map((row) => {
    if (!row || typeof row !== 'object') return row;
    const numId = String(row.tmdb_id || row.id || '').replace(/^(movie|tv|anime)-/i, '').trim();
    if (!/^\d+$/.test(numId) || !row.title) return row;
    const mediaType =
      row.media_type === 'tv' || row.mediaType === 'tv' || row.category === 'tv' || row.category === 'anime'
        ? 'tv'
        : 'movie';
    const category = row.category === 'anime' ? 'anime' : mediaType;
    const yr = Number(row.year) > 0 ? String(Number(row.year)) : '';
    let cleanSlug = slugify(row.slug || row.title);
    cleanSlug = cleanSlug.replace(new RegExp(`-${numId}$`), '');
    if (yr) cleanSlug = cleanSlug.replace(new RegExp(`-${yr}$`), '');
    cleanSlug = cleanSlug.replace(/^-+|-+$/g, '') || 'title';
    const permalink = `/${category}/${numId}-${cleanSlug}${yr ? `-${yr}` : ''}`;
    updated += 1;
    return {
      ...row,
      permalink,
      canonical: `${SITE_URL}${permalink}`,
      seoKeywords: buildKeywords(row, numId, category, mediaType),
    };
  });

  if (isWrapped) {
    fs.writeFileSync(
      filePath,
      JSON.stringify({...raw, site_url: SITE_URL, total: enriched.length, items: enriched}, null, 2),
    );
  } else {
    fs.writeFileSync(filePath, JSON.stringify(enriched, null, 2));
  }
  return updated;
}

const a = enrichFile('tmdb-catalog.json', true);
const b = enrichFile('movies.json', false);
const c = enrichFile('tv.json', false);
const d = enrichFile('anime.json', false);
console.log(`Enriched canonicals (${SITE_URL}) & long-tail keywords: tmdb-catalog=${a}, movies=${b}, tv=${c}, anime=${d}`);
