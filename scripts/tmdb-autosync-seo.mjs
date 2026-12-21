import fs from "fs";
import path from "path";

const root = process.cwd();
const ORIGIN = "https://tv-u.github.io", BASE = "/Goomovie", SITE = `${ORIGIN}${BASE}`;
const KEY = process.env.TMDB_API_KEY || process.env.VITE_TMDB_API_KEY || "";
const slugify = (s) => String(s || "item").toLowerCase().normalize("NFKD")
  .replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "") || "item";
const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;" }[c]));

async function pull(ep, pages = 1) {
  if (!KEY) return [];
  const rows = [];
  for (let p = 1; p <= pages; p++) {
    const u = `https://api.themoviedb.org/3${ep}${ep.includes("?") ? "&" : "?"}api_key=${encodeURIComponent(KEY)}&page=${p}`;
    const r = await fetch(u);
    if (!r.ok) break;
    const j = await r.json();
    if (Array.isArray(j.results)) rows.push(...j.results);
  }
  return rows;
}

const map = new Map();
const existingFile = path.join(root, "public/data/tmdb-catalog.json");
if (fs.existsSync(existingFile)) {
  try {
    const old = JSON.parse(fs.readFileSync(existingFile, "utf8"));
    for (const it of (Array.isArray(old) ? old : old?.items || [])) {
      const k = it.media_type === "tv" ? "tv" : "movie";
      const id = it.tmdb_id || it.id;
      if (id) map.set(`${k}-${id}`, it);
    }
  } catch {}
}

for (const [ep, kind] of [
  ["/trending/movie/week", "movie"], ["/movie/popular", "movie"],
  ["/trending/tv/week", "tv"], ["/tv/popular", "tv"]
]) {
  for (const r of await pull(ep, 2)) {
    const title = r.title || r.name;
    if (!r.id || !title) continue;
    const slug = `${slugify(title)}-${r.id}`;
    const permalink = `${BASE}/${kind}/${slug}/`;
    map.set(`${kind}-${r.id}`, {
      id: `${kind}-${r.id}`, tmdb_id: r.id, media_type: kind, title, slug, permalink,
      canonical: `${ORIGIN}${permalink}`,
      year: (r.release_date || r.first_air_date || "").slice(0, 4),
      popularity: Number(r.popularity || 0), vote_average: Number(r.vote_average || 0),
      poster_path: r.poster_path || null, backdrop_path: r.backdrop_path || null,
      poster: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : ""
    });
  }
}

const items = [...map.values()].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(existingFile, JSON.stringify({ updated_at: new Date().toISOString(), total: items.length, items }, null, 2));

const urlset = (arr) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...arr.map((x) => `  <url><loc>${esc(`${ORIGIN}${x.permalink}`)}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq>${x.poster ? `<image:image><image:loc>${esc(x.poster)}</image:loc></image:image>` : ""}</url>`),
  "</urlset>"
].join("\n");

fs.writeFileSync(path.join(root, "public/sitemap-movies.xml"), urlset(items.filter((x) => x.media_type === "movie")));
fs.writeFileSync(path.join(root, "public/sitemap-tv.xml"), urlset(items.filter((x) => x.media_type === "tv")));
fs.writeFileSync(path.join(root, "public/sitemap.xml"), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  `  <sitemap><loc>${SITE}/sitemap-movies.xml</loc><lastmod>${today}</lastmod></sitemap>`,
  `  <sitemap><loc>${SITE}/sitemap-tv.xml</loc><lastmod>${today}</lastmod></sitemap>`,
  "</sitemapindex>"
].join("\n"));
fs.writeFileSync(path.join(root, "public/robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);

const idx = path.join(root, "index.html");
if (fs.existsSync(idx)) {
  let html = fs.readFileSync(idx, "utf8");
  if (!html.includes("image.tmdb.org")) {
    html = html.replace("</head>", '    <link rel="preconnect" href="https://image.tmdb.org" crossorigin="">\n  </head>');
    fs.writeFileSync(idx, html);
  }
  fs.writeFileSync(path.join(root, "public/404.html"), html);
}
console.log(`Synced: ${items.length} items | Key: ${KEY ? "OK" : "MISSING"}`);
