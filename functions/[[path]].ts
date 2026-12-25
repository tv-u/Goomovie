interface Env {
  TMDB_API_KEY: string;
  SITE_URL?: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const siteUrl = (context.env.SITE_URL || "https://Goomovie.pages.dev").replace(/\/+$/, "");
  const match = url.pathname.match(/^\/(movie|tv)\/(\d+)(?:-([^/]+))?\/?$/i);

  const assetResp = await context.env.ASSETS.fetch(context.request);
  if (!match || !context.env.TMDB_API_KEY) {
    return assetResp;
  }

  const mediaType = match[1].toLowerCase() as "movie" | "tv";
  const id = match[2];
  const tmdbUrl = `https://api.themoviedb.org/3/${mediaType}/${id}?api_key=${context.env.TMDB_API_KEY}&append_to_response=credits,videos,recommendations,keywords`;

  const cache = caches.default;
  const cacheKey = new Request(`https://cache.goomovie.local/${mediaType}/${id}`);
  let detail: any = null;

  const cached = await cache.match(cacheKey);
  if (cached) {
    if (cached.status === 404) {
      return new Response("Not Found", { status: 404 });
    }
    detail = await cached.json();
  } else {
    const res = await fetch(tmdbUrl);
    if (res.status === 404) {
      context.waitUntil(
        cache.put(cacheKey, new Response("{}", { status: 404, headers: { "cache-control": "public, max-age=3600" } }))
      );
      return new Response("Not Found", { status: 404 });
    }
    if (!res.ok) return assetResp;
    detail = await res.json();
    context.waitUntil(
      cache.put(
        cacheKey,
        new Response(JSON.stringify(detail), {
          headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" },
        })
      )
    );
  }

  const title = detail.title || detail.name || "Untitled";
  const overview = (detail.overview || `${title} details, cast, ratings, and recommendations.`).slice(0, 160);
  const poster = detail.poster_path ? `https://image.tmdb.org/t/p/w780${detail.poster_path}` : `${siteUrl}/favicon.ico`;
  const canonical = `${siteUrl}${url.pathname}`;
  const schemaType = mediaType === "movie" ? "Movie" : "TVSeries";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": schemaType,
        name: title,
        description: detail.overview || overview,
        image: poster,
        url: canonical,
        aggregateRating: detail.vote_average
          ? { "@type": "AggregateRating", ratingValue: detail.vote_average, ratingCount: detail.vote_count || 1 }
          : undefined,
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `What is ${title} about?`,
            acceptedAnswer: { "@type": "Answer", text: detail.overview || overview },
          },
        ],
      },
    ],
  };

  const baseHtmlResp = await context.env.ASSETS.fetch(new Request(`${siteUrl}/index.html`));
  const injected = new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(`${title} | Goomovie`);
      },
    })
    .on("head", {
      element(el) {
        el.append(
          `<link rel="canonical" href="${escapeHtml(canonical)}" />
<meta name="description" content="${escapeHtml(overview)}" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(overview)}" />
<meta property="og:image" content="${escapeHtml(poster)}" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`,
          { html: true }
        );
      },
    })
    .transform(baseHtmlResp);

  const headers = new Headers(injected.headers);
  headers.set("cache-control", "public, max-age=3600, s-maxage=86400");
  return new Response(injected.body, { status: 200, headers });
};
