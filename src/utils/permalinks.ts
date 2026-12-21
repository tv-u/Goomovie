export type CatalogKind = "movie" | "tv";
export interface CatalogItem {
  id: number | string; tmdb_id?: number; media_type?: CatalogKind;
  title?: string; name?: string; slug?: string; year?: string | number;
  poster_path?: string | null; backdrop_path?: string | null;
}
export const toSlug = (s: string) =>
  String(s || "item").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "")
    .trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "") || "item";
export const getBasePath = () => {
  if (typeof window !== "undefined") {
    const seg = window.location.pathname.split("/").filter(Boolean)[0];
    if (seg && seg !== "movie" && seg !== "tv") return `/${seg}`;
  }
  return "/Goomovie";
};
export const getItemPermalink = (item: CatalogItem) => {
  const kind = item.media_type === "tv" ? "tv" : "movie";
  const slug = item.slug || toSlug(item.title || item.name || "item");
  return `${getBasePath()}/${kind}/${slug}-${item.tmdb_id || item.id}/`;
};
export const getTmdbPoster = (p?: string | null, sz: "w342" | "w500" = "w342") =>
  !p ? "" : String(p).startsWith("http") ? String(p) : `https://image.tmdb.org/t/p/${sz}${p.startsWith("/") ? "" : "/"}${p}`;
