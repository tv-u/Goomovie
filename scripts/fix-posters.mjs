import fs from "fs";
import path from "path";

const root = process.cwd();
const indexHtml = path.join(root, "index.html");

if (fs.existsSync(indexHtml)) {
  let html = fs.readFileSync(indexHtml, "utf8");
  const hints = [
    '<link rel="preconnect" href="https://image.tmdb.org" crossorigin="">',
    '<link rel="dns-prefetch" href="https://image.tmdb.org">'
  ].join("\n    ");
  if (!html.includes("image.tmdb.org")) {
    html = html.replace("</head>", `    ${hints}\n  </head>`);
    fs.writeFileSync(indexHtml, html);
  }
}

const TMDB_MAP = {
  "interstellar": { poster: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", backdrop: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg" },
  "dune: part two": { poster: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg", backdrop: "/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg" },
  "breaking bad": { poster: "/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg", backdrop: "/9faGSFi5jam6pDWGNd0p8JcJgXQ.jpg" },
  "the godfather": { poster: "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg", backdrop: "/tmU7GeKVybMWFButWEGl2M4GeiP.jpg" },
  "game of thrones": { poster: "/1XS1oqL89opfnbLl8WnZY1O1uJx.jpg", backdrop: "/2OMBJA67kNsGPgwgIOdaOdoNoVl.jpg" },
  "demon slayer: kimetsu no yaiba": { poster: "/xUfRZu2mi8jH6SZQEJGP6tjBuYj.jpg", backdrop: "/3w84hCFjATyposDAvMZ9minh6mW.jpg" },
  "attack on titan": { poster: "/hTP1DtLGFamjfu8WqjnuQdP1n4i.jpg", backdrop: "/rqbCMUuGhjoWvdAAJqIMwGDftFf.jpg" },
  "one piece": { poster: "/cMD9Ygz11zjJzAovURpO75Qg7rT.jpg", backdrop: "/2rmKIZhGVtxNsXjiMKmUr3dtVqB.jpg" },
  "arcane": { poster: "/fqldf2t8ztc9aiwn3k6mlX3tvRT.jpg", backdrop: "/rkB4LyZHo1NHXVkvmghpj7P6ljQ.jpg" },
  "chernobyl": { poster: "/hlLXt2tOPT6ukScOSogOag7rGob.jpg", backdrop: "/900tHankrmhBJ8ooR0aPKVw65S3.jpg" },
  "the last of us": { poster: "/uKvVjHNqB5VmOrdxqAt2F7J78ED.jpg", backdrop: "/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg" },
  "schindler's list": { poster: "/sF1U4EUQS8YHUYjNl3pMGNIQyr0.jpg", backdrop: "/zb6fM1CX41D9rF9hdgCL6c5GnwW.jpg" },
  "jujutsu kaisen": { poster: "/fHpKWxARAwNFYUC5lNhnNPb6iWU.jpg", backdrop: "/4A5HH9FHRCP9GAAzsI6lbKpppWs.jpg" },
  "stranger things": { poster: "/49WJfeN0moxb9IPfGn8AIqMGskD.jpg", backdrop: "/56v2KjBlU4XaOv9rVYEQypROD7P.jpg" },
  "shōgun": { poster: "/7O4iVfOMQLeEiHHFKvoRV8t550.jpg", backdrop: "/eDopg1a1m5rD066h0b7s3w3h.jpg" },
  "dilwale dulhania le jayenge": { poster: "/2CAL2433ZeIiyfX1HbVVkxQLBd.jpg", backdrop: "/90R7h9g5c1g.jpg" },
  "parasite": { poster: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg", backdrop: "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg" },
  "the dark knight": { poster: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg", backdrop: "/nMK9UUdfRG0oEa4abWKqSpyfWlg.jpg" },
  "pulp fiction": { poster: "/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg", backdrop: "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg" },
  "spirited away": { poster: "/39wmItIWsvgJyKIgYW3gYnKbhx.jpg", backdrop: "/6oaILZmxCMabKM6a5q2eqw9UkWP.jpg" },
  "gladiator ii": { poster: "/2cxhvwyEwRlysAm34IrftvvuEJ.jpg", backdrop: "/euYIwmwkmz95mnXvufEmbL6EohZ.jpg" },
  "deadpool & wolverine": { poster: "/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg", backdrop: "/yDHYTfA3R0jFYba16jBB1ef8oIt.jpg" },
  "fight club": { poster: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg", backdrop: "/hZkgoQYus5vegHoetLkCJzb17zJ.jpg" },
  "oppenheimer": { poster: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg", backdrop: "/rLb2AGAG3Kuj2ubQWA187wY7m.jpg" },
  "3 idiots": { poster: "/66A9MqXOyVFCssoloscwDg9z87.jpg", backdrop: "/u7LFu1bJq9.jpg" },
  "oldboy": { poster: "/pWDtjs568ZfOTbUREXVoNuTteLG.jpg", backdrop: "/lEs1jR8H8.jpg" },
  "inception": { poster: "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg", backdrop: "/8ZTVqvKDQ8hS66.jpg" },
  "the matrix": { poster: "/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg", backdrop: "/fNG7i7RqMErkcqhohV2a6cV1Ehy.jpg" },
  "whiplash": { poster: "/7fn624hsd5o8a9.jpg", backdrop: "/6uSPcdGNA2C6.jpg" },
  "bohemian rhapsody": { poster: "/lHu1wtNaczFPGFDTrjCSzeLPTKN.jpg", backdrop: "/x69.jpg" },
  "your name.": { poster: "/q719jXXEzOoYaps6babgKnONONX.jpg", backdrop: "/6vkhR5.jpg" }
};

const helperPath = path.join(root, "src/utils/posterUrl.ts");
fs.writeFileSync(
  helperPath,
  `export const TMDB_POSTERS: Record<string, string> = ${JSON.stringify(
    Object.fromEntries(Object.entries(TMDB_MAP).map(([k, v]) => [k, v.poster])),
    null,
    2
  )};

export const TMDB_BACKDROPS: Record<string, string> = ${JSON.stringify(
    Object.fromEntries(Object.entries(TMDB_MAP).map(([k, v]) => [k, v.backdrop])),
    null,
    2
  )};

export function getPosterUrl(title?: string, posterPath?: string | null, size: "w342" | "w500" = "w342"): string {
  const key = (title || "").trim().toLowerCase();
  const pathVal = posterPath || TMDB_POSTERS[key];
  if (!pathVal) return "";
  if (pathVal.startsWith("http")) return pathVal;
  return \`https://image.tmdb.org/t/p/\${size}\${pathVal.startsWith("/") ? "" : "/"}\${pathVal}\`;
}

export function getBackdropUrl(title?: string, backdropPath?: string | null): string {
  const key = (title || "").trim().toLowerCase();
  const pathVal = backdropPath || TMDB_BACKDROPS[key];
  if (!pathVal) return "";
  if (pathVal.startsWith("http")) return pathVal;
  return \`https://image.tmdb.org/t/p/w780\${pathVal.startsWith("/") ? "" : "/"}\${pathVal}\`;
}
`
);

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && !["node_modules", "dist", ".git"].includes(entry.name)) walk(full);
    else if (/\.(tsx?|jsx?|html)$/.test(entry.name)) {
      let src = fs.readFileSync(full, "utf8");
      const next = src
        .replace(/https:\/\/tv-u\.github\.io\/src\/assets\/images\//g, "./assets/images/")
        .replace(/loading="lazy"/g, 'loading="eager"');
      if (next !== src) fs.writeFileSync(full, next);
    }
  }
}
if (fs.existsSync(path.join(root, "src"))) walk(path.join(root, "src"));
console.log("Updated index.html, src/utils/posterUrl.ts, and asset paths.");
