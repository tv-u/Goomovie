import fs from 'node:fs';
import path from 'node:path';
import {INDUSTRY_REGIONS, WORLD_INDUSTRY_DIRECTORY} from '../src/data/industries.ts';

const outDir = path.resolve('public/data');
fs.mkdirSync(outDir, {recursive: true});

const payload = {
  generatedAt: new Date().toISOString(),
  regionCount: INDUSTRY_REGIONS.length,
  industryCount: WORLD_INDUSTRY_DIRECTORY.length,
  regions: INDUSTRY_REGIONS.map((r) => ({
    id: r.id,
    label: r.label,
    shortLabel: r.shortLabel,
  })),
  industries: WORLD_INDUSTRY_DIRECTORY.map((entry) => ({
    slug: entry.slug,
    name: entry.name,
    shortName: entry.shortName,
    regionId: entry.regionId,
    secondaryRegions: entry.secondaryRegions || [],
    countryName: entry.countryName,
    countryCodes: entry.countryCodes,
    languageName: entry.languageName,
    languages: entry.languages,
    permalink: `/industry/${entry.slug}`,
  })),
};

const outPath = path.join(outDir, 'industries.json');
fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log(
  `Exported ${payload.regionCount} regions and ${payload.industryCount} unique world movie industries to public/data/industries.json.`,
);
