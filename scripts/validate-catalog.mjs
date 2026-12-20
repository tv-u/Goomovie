import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve('public/data');
const requiredFiles = ['movies.json', 'tv.json', 'anime.json', 'search-index.json'];

let errors = 0;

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
    for (const item of parsed) {
      if (!item || !/^\d+$/.test(String(item.id || '')) || !item.title || !item.slug) {
        console.error(`${file}: invalid record`, item);
        errors += 1;
      }
    }
  } catch (err) {
    console.error(`${file}: failed to parse JSON`, err.message);
    errors += 1;
  }
}

if (errors > 0) {
  console.error(`Catalog validation failed with ${errors} error(s).`);
  process.exit(1);
}
console.log('Catalog validation passed.');
