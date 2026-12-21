import fs from "fs";
import path from "path";

const root = process.cwd();
const indexHtml = path.join(root, "index.html");

if (fs.existsSync(indexHtml)) {
  let html = fs.readFileSync(indexHtml, "utf8");
  if (!html.includes("image.tmdb.org")) {
    const hints = [
      '<link rel="preconnect" href="https://image.tmdb.org" crossorigin="">',
      '<link rel="dns-prefetch" href="https://image.tmdb.org">'
    ].join("\n    ");
    html = html.replace("</head>", `    ${hints}\n  </head>`);
    fs.writeFileSync(indexHtml, html);
  }
}

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!["node_modules", "dist", ".git"].includes(entry.name)) walk(full);
      continue;
    }
    if (!/\.(tsx?|jsx?|js|html|json)$/.test(entry.name)) continue;
    let src = fs.readFileSync(full, "utf8");
    const next = src
      .replace(/https:\/\/tv-u\.github\.io\/src\/assets\/images\//g, "./assets/images/")
      .replace(/loading="lazy"/g, 'loading="eager"')
      .replace(/loading=\{'lazy'\}/g, 'loading="eager"')
      .replace(/loading=\{"lazy"\}/g, 'loading="eager"');
    if (next !== src) {
      fs.writeFileSync(full, next);
      console.log("Fixed:", path.relative(root, full));
    }
  }
}

walk(path.join(root, "src"));
walk(path.join(root, "public"));
console.log("Done: Sabhi image paths aur fast loading update ho gaya.");
