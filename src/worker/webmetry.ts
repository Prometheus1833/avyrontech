import { topics, guidePath, routeTopic } from "../shared/webmetryGuides";
import { wm, origin } from "../shared/webmetry";
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://api.avyron.ro https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
const id = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
export function productOperation(path: string, method: string) {
  if (method === "GET")
    return (
      new RegExp("^/api/compliance/account/" + id + "$").test(path) ||
      [
        "/api/public/compliance/v2/offer",
        "/api/compliance/account/v2/history",
      ].includes(path)
    );
  if (method !== "POST") return false;
  return (
    /^\/api\/public\/compliance\/v2\/(scan|progress|redeem|guest|resume|exchange|shared)$/.test(
      path,
    ) ||
    /^\/api\/compliance\/account\/v2\/(scan|read|claim|order|resume|connect|authorize|unlock|export|share|brand|disconnect|revoke|monitor|retest|project)$/.test(
      path,
    ) ||
    path === "/api/contact/demo"
  );
}
export function productMutation(req: Request) {
  const url = new URL(req.url);
  return (
    url.origin === origin &&
    req.headers.get("origin") === origin &&
    productOperation(url.pathname, req.method)
  );
}
export function webmetryAuth(req: Request) {
  const url = new URL(req.url);
  if (
    url.origin !== wm.auth ||
    req.headers.get("origin") !== origin ||
    !/^\/api\/auth\/(refresh|logout)$/.test(url.pathname)
  )
    return false;
  if (req.method === "OPTIONS")
    return (
      req.headers.get("access-control-request-method") === "POST" &&
      !req.headers.get("access-control-request-headers")
    );
  return req.method === "POST";
}
export function refused(status = 404) {
  return new Response("Webmetry · " + status, {
    status,
    headers: privateHeaders,
  });
}
export async function productResponse(
  request: Request,
  assets: { fetch(r: Request): Promise<Response> },
  enabled: boolean,
  api = false,
  index = false,
  archive = false,
): Promise<Response | null> {
  const url = new URL(request.url),
    path = url.pathname,
    source = request.headers.get("origin");
  if (url.hostname.replace(/\.$/, "") !== wm.host) {
    if (
      path.startsWith("/_wm/") ||
      path.includes("/compliance/v2/") ||
      path.includes("/compliance/account/v2/")
    )
      return refused();
    if (source === origin && (!enabled || !webmetryAuth(request)))
      return refused(403);
    return null;
  }
  if (!enabled || url.origin !== origin) return refused();
  if (archive) {
    index = false;
    if (path === "/" || path === "/en")
      return new Response(null, {
        status: 302,
        headers: {
          ...privateHeaders,
          Location: origin + (path === "/" ? "" : "/en") + "/projects",
        },
      });
    if (
      path.startsWith("/api/") &&
      !/\/(?:read|history|offer|claim|progress|redeem|export|revoke|disconnect)$/.test(
        path,
      ) &&
      !new RegExp("^/api/compliance/account/" + id + "$").test(path)
    )
      return refused(403);
    if (path.includes("/share/")) return refused();
  }
  if (path.startsWith("/api/")) {
    if (
      !api ||
      !productOperation(path, request.method) ||
      url.search ||
      (source && source !== origin) ||
      (request.method === "POST" && source !== origin)
    )
      return refused(403);
    return null;
  }
  if (!["GET", "HEAD"].includes(request.method)) return refused(405);
  if (path === "/en/")
    return new Response(null, {
      status: 301,
      headers: { ...privateHeaders, Location: origin + "/en" },
    });
  const topic = routeTopic(path);
  const isPublic = path === "/" || path === "/en" || !!topic;
  const privatePath = new RegExp(
    "^/(?:en/)?(?:(?:report|legacy)/" + id + "|projects|share/" + id + ")$",
  ).test(path);
  const headers = new Headers(privateHeaders);
  const reply = (body: string, mime: string) => {
    headers.set("Content-Type", mime + "; charset=utf-8");
    return new Response(request.method === "HEAD" ? null : body, { headers });
  };
  if (path === "/robots.txt")
    return reply(
      index
        ? "User-agent: *\nAllow: /$\nAllow: /en$\nAllow: /ghiduri/\nAllow: /en/guides/\nAllow: /_wm/\nDisallow: /\nSitemap: " +
            origin +
            "/sitemap.xml"
        : "User-agent: *\nDisallow: /",
      "text/plain",
    );
  if (path === "/sitemap.xml")
    return reply(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        [
          "/",
          "/en",
          ...topics.flatMap((k) => [guidePath("ro", k), guidePath("en", k)]),
        ]
          .map((p) => "<url><loc>" + origin + p + "</loc></url>")
          .join("") +
        "</urlset>",
      "application/xml",
    );
  const asset =
    /^\/_wm\/(?:app-[\w-]+\.(?:js|css)|card-(?:ro|en)\.png|w\.svg)$/.test(path);
  if (!asset && !isPublic && !privatePath) return refused();
  const locale = path.startsWith("/en") ? "en" : "ro";
  const response = await assets.fetch(
    new Request(
      origin +
        (asset ? path : "/_wm/" + locale + (topic ? "-" + topic : "") + ".wm"),
    ),
  );
  if (
    !response.ok ||
    (asset && response.headers.get("content-type")?.includes("text/html"))
  )
    return refused();
  headers.set(
    "Content-Type",
    asset
      ? path.endsWith("js")
        ? "text/javascript"
        : path.endsWith("css")
          ? "text/css"
          : path.endsWith(".png")
            ? "image/png"
            : "image/svg+xml"
      : "text/html; charset=utf-8",
  );
  if (asset && path.includes("app-"))
    headers.set("Cache-Control", "public,max-age=31536000,immutable");
  if (isPublic && index && !url.search)
    headers.set("X-Robots-Tag", "index, follow");
  if (asset)
    return new Response(request.method === "HEAD" ? null : response.body, {
      headers,
    });
  let html = await response.text();
  if (privatePath && path.includes("/share/"))
    html = html
      .replace(/<link rel="icon"[^>]+>/, "")
      .replace(/<title>.*?<\/title>/, "<title>Report</title>")
      .replace(
        /<div id="root">[\s\S]*?<\/div><script type="module"/,
        '<div id="root"></div><script type="module"',
      );
  if (privatePath)
    html = html.replace(
      /<meta (?:property="og:|name="twitter:)[^>]*>|<link rel="(?:canonical|alternate)"[^>]*>|<script type="application\/ld\+json">.*?<\/script>/g,
      "",
    );
  else if (index && !url.search)
    html = html.replace("noindex,nofollow", "index,follow");
  return new Response(request.method === "HEAD" ? null : html, { headers });
}
export function legacyTarget(url: URL, active: boolean) {
  if (
    !active ||
    !["https://avyron.ro", "https://www.avyron.ro"].includes(url.origin) ||
    ["report", "order", "checkout", "servicePreview"].some((k) =>
      url.searchParams.has(k),
    )
  )
    return null;
  if (/^\/(servicii|produse)\/audit-website\/?$/.test(url.pathname))
    return origin + "/";
  if (/^\/en\/(services|products)\/website-audit\/?$/.test(url.pathname))
    return origin + "/en";
  return null;
}
