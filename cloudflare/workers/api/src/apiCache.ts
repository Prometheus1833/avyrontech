const CACHEABLE_PUBLIC_PATHS = [
  /^\/api\/blog\/posts(?:\/[^/]+)?$/,
  /^\/api\/blog\/sitemap$/,
  /^\/api\/public\/domain-check$/,
  /^\/api\/public\/exchange-rate$/,
  /^\/api\/newsletter\/config$/,
  /^\/api\/notifications\/config$/,
];

const allowedParamsFor = (pathname: string) => {
  if (pathname === "/api/blog/posts") return new Set(["lang", "category", "limit"]);
  if (pathname.startsWith("/api/blog/posts/")) return new Set(["lang"]);
  if (pathname === "/api/public/domain-check") return new Set(["domain"]);
  return new Set<string>();
};

/** A normalized cache key prevents arbitrary query strings from fragmenting edge cache. */
export function publicApiCacheRequest(request: Request): Request | null {
  if (request.method !== "GET" || request.headers.has("authorization") || request.headers.has("cookie")) return null;
  const url = new URL(request.url);
  if (url.hostname.endsWith(".internal") || !CACHEABLE_PUBLIC_PATHS.some((pattern) => pattern.test(url.pathname))) return null;
  if (url.pathname === "/api/notifications/config" &&
      (!["avyron.ro", "api.avyron.ro"].includes(url.hostname) || request.headers.has("origin"))) return null;
  const allowed = allowedParamsFor(url.pathname);
  for (const key of [...url.searchParams.keys()]) {
    if (!allowed.has(key)) url.searchParams.delete(key);
  }
  if (url.pathname === "/api/public/domain-check") url.searchParams.set("_av_cache", "20261108-registry");
  // Bypass historical blog JSON entries carrying pre-antivirus image URLs.
  if (url.pathname.startsWith("/api/blog/posts")) url.searchParams.set("_av_cache", "20261106");
  if (url.pathname === "/api/notifications/config") url.searchParams.set("_av_cache", "guest-v1");
  url.searchParams.sort();
  return new Request(url, { method: "GET", headers: { accept: request.headers.get("accept") || "application/json" } });
}

export function isPublicApiCacheable(response: Response) {
  const directives = (response.headers.get("cache-control") ?? "").split(",").map(value => value.trim());
  const vary = (response.headers.get("vary") ?? "").split(",").map(value => value.trim().toLowerCase());
  return response.status === 200 && !response.headers.has("set-cookie") &&
    directives.some(value => /^public$/i.test(value)) &&
    !directives.some(value => /^(?:private|no-store|no-cache)(?:=|$)/i.test(value)) &&
    vary.every(value => !value || value === "accept-encoding");
}
