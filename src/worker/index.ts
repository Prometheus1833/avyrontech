import { productResponse } from "./webmetry";
import { boundaryEntry } from "./adminBoundary";
import type { SecurityBoundaryEnv } from "../shared/securityBoundary";
import { rewriteExampleCarousels } from "./exampleCarousels";
import { applicationHostResponse } from "./applicationHost";
/**
 * Site edge runtime (Cloudflare Pages advanced mode or standalone Worker) —
 * serves the prerendered static build and applies correct HTTP semantics: 301
 * redirects, hard 404/403/500/503 statuses and X-Robots-Tag on private areas.
 */

import { decide, isKnownSpaRoute, normalizePath } from "./router";
import { headersForTransformedBody, injectBlogHtml, mergeBlogLlms, mergeBlogSitemap, type EdgeBlogPost, type EdgeSitemapEntry } from "./blogHtml";
import { serveCachedAsset } from "./assetCache";
import { NOINDEX, servePrivateShell } from "./privateShell";

interface Fetcher {
  fetch: (req: Request) => Promise<Response>;
}

interface Env extends SecurityBoundaryEnv {
  WEBMETRY_UI?:string;
  ASSETS: Fetcher;
  /** Service binding to the existing API Worker ("avyrontech"). */
  API?: Fetcher;
}

async function serveFile(env: Env, url: URL, file: string, status: number, noindex: boolean) {
  const res = await env.ASSETS.fetch(new Request(new URL(file, url.origin), { method: "GET" }));
  const headers = new Headers(res.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  if (noindex) headers.set("X-Robots-Tag", NOINDEX);
  return new Response(res.body, { status, headers });
}

async function apiFetch(env: Env, path: string) {
  if (!env.API) return null;
  return env.API.fetch(new Request(`https://avyron.internal${path}`, {
    method: "GET",
    headers: { accept: "application/json" },
  }));
}

async function serveBlog(env: Env, request: Request, url: URL, language: "ro" | "en", slug: string) {
  const apiRes = await apiFetch(env, `/api/blog/posts/${encodeURIComponent(slug)}?lang=${language}`);
  if (!apiRes || apiRes.status === 404) return serveFile(env, url, "/404.html", 404, true);
  if (!apiRes.ok) return new Response("Blog service temporarily unavailable", {
    status: 503,
    headers: { "content-type": "text/plain; charset=utf-8", "Retry-After": "60", "X-Robots-Tag": NOINDEX },
  });
  let payload: { data?: EdgeBlogPost } = {};
  try { payload = await apiRes.json(); } catch { /* Invalid upstream JSON becomes a hard 404 below. */ }
  if (!payload.data) return serveFile(env, url, "/404.html", 404, true);
  const shell = await env.ASSETS.fetch(new Request(new URL("/_shell.html", url.origin)));
  if (!shell.ok) return new Response("Site shell unavailable", { status: 503, headers: { "X-Robots-Tag": NOINDEX } });
  const headers = headersForTransformedBody(shell.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "public, max-age=60, s-maxage=300, stale-while-revalidate=86400");
  headers.set("Vary", "Accept-Encoding");
  const html = injectBlogHtml(await shell.text(), payload.data);
  return new Response(request.method === "HEAD" ? null : html, { status: 200, headers });
}

async function serveSitemap(env: Env, request: Request) {
  const asset = await env.ASSETS.fetch(request);
  if (!asset.ok) return asset;
  const apiRes = await apiFetch(env, "/api/blog/sitemap");
  if (!apiRes?.ok) return asset;
  let payload: { data?: EdgeSitemapEntry[] } = {};
  try { payload = await apiRes.json(); } catch { /* Keep the generated static sitemap. */ }
  const headers = headersForTransformedBody(asset.headers);
  headers.set("content-type", "application/xml; charset=utf-8");
  headers.set("cache-control", "public, max-age=300, s-maxage=900, stale-while-revalidate=86400");
  const xml = mergeBlogSitemap(await asset.text(), payload.data || []);
  return new Response(request.method === "HEAD" ? null : xml, { status: 200, headers });
}

async function serveLlms(env: Env, request: Request) {
  const asset = await serveCachedAsset(env.ASSETS, request);
  if (!asset.ok) return asset;
  const apiRes = await apiFetch(env, "/api/blog/sitemap");
  if (!apiRes?.ok) return asset;
  let payload: { data?: EdgeSitemapEntry[] } = {};
  try { payload = await apiRes.json(); } catch { /* Keep the generated static file. */ }
  const headers = headersForTransformedBody(asset.headers);
  headers.set("content-type", "text/plain; charset=utf-8");
  headers.set("cache-control", "public, max-age=300, s-maxage=900, stale-while-revalidate=86400");
  return new Response(request.method === "HEAD" ? null : mergeBlogLlms(await asset.text(), payload.data || []), { status: 200, headers });
}

const site = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/r/")) {
      return Response.json({error:"registry_moved", guide:"https://avyron.ro/produse/ghid#instalare"}, {
        status:410, headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}
      });
    }
    if (url.pathname === "/sitemap.xml") return serveSitemap(env, request);
    if (url.pathname === "/llms.txt") return serveLlms(env, request);
    const decision = decide(url);
    if (decision.kind === "page" && url.searchParams.has("servicePreview")) {
      return servePrivateShell(env, url, request.method);
    }

    switch (decision.kind) {
      case "redirect":
        return Response.redirect(new URL(decision.location, url.origin).toString(), decision.status);

      // /api/* belongs to the API Worker, not to the static assets.
      case "api":
        if (!env.API) {
          return new Response("API service binding is not configured", {
            status: 502,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }
        return env.API.fetch(request);

      case "blog":
        return serveBlog(env, request, url, decision.language, decision.slug);

      case "asset":
        return serveCachedAsset(env.ASSETS, request);

      case "static":
        return serveFile(env, url, decision.file, decision.status, decision.noindex);

      case "page": {
        const path = normalizePath(url.pathname);
        // Asset hosting may return a 200 SPA fallback for missing paths. Private
        // routes must never inherit that public page's title/canonical/robots.
        if (isKnownSpaRoute(path)) return servePrivateShell(env, url, request.method);
        const assetRes = await env.ASSETS.fetch(request);

        if (assetRes.status === 404) {
          // Anything else is a real 404 — never a soft 404.
          return serveFile(env, url, "/404.html", 404, true);
        }

        if (!decision.robots) return rewriteExampleCarousels(assetRes, url, async key => {
          const res = await apiFetch(env, `/api/public/example-carousels/${encodeURIComponent(key)}`);
          if (!res?.ok) throw Error("Public carousel unavailable");
          const data = await res.json() as { config: import("../shared/exampleCarousels").CarouselConfig | null };
          return data.config;
        });
        const headers = new Headers(assetRes.headers);
        headers.set("X-Robots-Tag", decision.robots);
        return new Response(assetRes.body, { status: assetRes.status, headers });
      }
    }
  },
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const product = await productResponse(request,env.ASSETS,env.WEBMETRY_UI==="true");
    if(product)return product;
    const blocked = await boundaryEntry(request, env);
    if (blocked) return blocked;
    return applicationHostResponse(request, await site.fetch(request, env), env);
  },
};
