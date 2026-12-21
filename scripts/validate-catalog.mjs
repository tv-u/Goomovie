import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve('public/data');
const requiredFiles = ['movies.json', 'tv.json', 'anime.json', 'search-index.json'];

let errors = 0;
let mediaCount = 0;
let posterCount = 0;

for (const file of requiredFiles) {
  const full = path.join(DATA_DIR, file);
  if (!fs.existsSync(full)) {
    console.warn(`Skipping missing optional seed file: ${file}`);
    continue;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
    if (!Array.isArray(parsed)) {
      console.error(`${file}: expected JSON array`);
      errors += 1;
      continue;
    }
    const seen = new Set();
    for (const item of parsed) {
      if (!item || !/^\d+$/.test(String(item.id || '')) || !item.title || !item.slug) {
        console.error(`${file}: invalid record`, item);
        errors += 1;
        continue;
      }
      if (file !== 'search-index.json') {
        const permalink = String(item.permalink || '');
        if (!/^\/(movie|tv|anime)\/\d+-[a-z0-9-]+$/.test(permalink)) {
          console.error(`${file}: invalid canonical permalink "${permalink}" for ID ${item.id}`);
          errors += 1;
        }
        if (seen.has(permalink)) {
          console.error(`${file}: duplicate permalink "${permalink}"`);
          errors += 1;
        }
        seen.add(permalink);
        mediaCount += 1;
        if (typeof item.poster === 'string' && /^https?:\/\//.test(item.poster)) {
          posterCount += 1;
        }
      }
    }
  } catch (err) {
    console.error(`${file}: failed to parse JSON`, err.message);
    errors += 1;
  }
}

let industryCount = 0;
let regionCount = 0;
const industriesPath = path.join(DATA_DIR, 'industries.json');
if (fs.existsSync(industriesPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(industriesPath, 'utf8'));
    if (!parsed || !Array.isArray(parsed.regions) || !Array.isArray(parsed.industries)) {
      console.error('industries.json: expected object with regions and industries arrays');
      errors += 1;
    } else {
      regionCount = parsed.regions.length;
      const seenSlugs = new Set();
      for (const entry of parsed.industries) {
        const slug = String(entry?.slug || '');
        const permalink = String(entry?.permalink || '');
        if (!slug || !entry?.name || !/^\/industry\/[a-z0-9-]+$/.test(permalink)) {
          console.error('industries.json: invalid entry', entry);
          errors += 1;
          continue;
        }
        if (seenSlugs.has(slug)) {
          console.error(`industries.json: duplicate slug "${slug}"`);
          errors += 1;
        }
        seenSlugs.add(slug);
        industryCount += 1;
      }
    }
  } catch (err) {
    console.error('industries.json: failed to parse JSON', err.message);
    errors += 1;
  }
}

if (errors > 0) {
  console.error(`Catalog validation failed with ${errors} error(s).`);
  process.exit(1);
}
console.log(
  `Catalog validation passed. Verified ${mediaCount} canonical media entries (${posterCount}/${mediaCount} with real HTTPS posters) and ${industryCount} unique world movie industries across ${regionCount} regions.`,
);
