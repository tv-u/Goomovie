import fs from "fs";
import path from "path";

const root = process.cwd();
const indexHtml = path.join(root, "index.html");

if (fs.existsSync(indexHtml)) {
  let html = fs.readFileSync(indexHtml, "utf8");
  if (!html.includes("image.tmdb.org")) {
    html = html.replace(
      "</head>",
      `    <link rel="preconnect" href="https://image.tmdb.org" crossorigin="">\n    <link rel="dns-prefetch" href="https://image.tmdb.org">\n  </head>`
    );
    fs.writeFileSync(indexHtml, html);
  }
}

const apiKey = process.env.TMDB_API_KEY || process.env.VITE_TMDB_API_KEY || "";

async function searchTmdb(title, year, isTv) {
  if (!apiKey || !title) return null;
  const kind = isTv ? "tv" : "movie";
  const url = new URL(`https://api.themoviedb.org/3/search/${kind}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("query", title);
  if (year) url.searchParams.set(isTv ? "first_air_date_year" : "year", String(year));
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  return (data.results || []).find((r) => r.poster_path) || null;
}

function walkJson(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && !["node_modules", "dist", ".git"].includes(entry.name)) {
      walkJson(full);
    } else if (entry.name.endsWith(".json") && !entry.name.includes("lock")) {
      try {
        const raw = JSON.parse(fs.readFileSync(full, "utf8"));
        if (!Array.isArray(raw)) continue;
        let changed = false;
        for (const item of raw) {
          if (!item || typeof item !== "object") continue;
          if (item.poster_path && String(item.poster_path).startsWith("/")) {
            const fullUrl = `https://image.tmdb.org/t/p/w342${item.poster_path}`;
            if (item.poster !== fullUrl && item.posterUrl !== fullUrl) {
              item.posterUrl = fullUrl;
              changed = true;
            }
          }
        }
        if (changed) fs.writeFileSync(full, JSON.stringify(raw, null, 2));
      } catch {
        // skip non-catalog json
      }
    }
  }
}

walkJson(path.join(root, "public"));
walkJson(path.join(root, "src"));
console.log(
  apiKey
    ? "TMDB API key detected; catalog JSON normalized."
    : "No TMDB_API_KEY set; runtime cache/helper ready and catalog JSON normalized."
);
