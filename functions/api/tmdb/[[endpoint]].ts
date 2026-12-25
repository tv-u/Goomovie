export const onRequestGet: PagesFunction<{ TMDB_API_KEY: string }> = async (context) => {
  const apiKey = context.env.TMDB_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "TMDB_API_KEY missing" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  const endpointParam = context.params.endpoint;
  const endpoint = Array.isArray(endpointParam) ? endpointParam.join("/") : String(endpointParam || "");
  if (!endpoint || endpoint.includes("..")) {
    return new Response(JSON.stringify({ error: "Invalid endpoint" }), { status: 400 });
  }

  const incomingUrl = new URL(context.request.url);
  const target = new URL(`https://api.themoviedb.org/3/${endpoint}`);
  incomingUrl.searchParams.forEach((v, k) => {
    if (k !== "api_key") target.searchParams.set(k, v);
  });
  target.searchParams.set("api_key", apiKey);

  const cache = caches.default;
  const cacheKey = new Request(target.toString(), { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const upstream = await fetch(target.toString(), {
    headers: { accept: "application/json" },
  });

  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": upstream.ok ? "public, max-age=900, s-maxage=3600" : "no-store",
  });

  const resp = new Response(upstream.body, { status: upstream.status, headers });
  if (upstream.ok) {
    context.waitUntil(cache.put(cacheKey, resp.clone()));
  }
  return resp;
};
