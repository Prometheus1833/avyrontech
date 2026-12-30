import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import worker from "@/worker/index";
import { decide } from "@/worker/router";

/** Minimal ASSETS binding: serves the files the prerender build produces. */
const FILES: Record<string, string> = {
  "/index.html": "<html lang=ro><h1>home</h1>",
  "/servicii/index.html": "<html lang=ro><h1>pricing</h1>",
  "/portofoliu/index.html": "<html lang=ro><h1>Portofoliu</h1>",
  "/en/portfolio/index.html": "<html lang=en><h1>Portfolio</h1>",
  "/produse/index.html": "<html lang=ro><h1>products</h1>",
  "/unelte/generator-favicon/index.html": "<html lang=ro><h1>Generator de favicon</h1>",
  "/produse/componente/buton-magnetic/index.html": "<html lang=ro><h1>product</h1>",
  "/termeni/index.html": "<html lang=ro><h1>terms</h1>",
  "/404.html": "<html lang=ro><h1>404</h1>",
  "/403.html": "<html lang=ro><h1>403</h1>",
  "/500.html": "<html lang=ro><h1>500</h1>",
  "/mentenanta.html": "<html lang=ro><h1>503</h1>",
  "/_shell.html": "<html lang=\"ro\"><head><title>Avyron</title><meta name=\"description\" content=\"default\"></head><body><div id=\"root\"></div></body></html>",
  "/assets/app.js": "console.log(1)",
  "/assets/app-Ab12cd34.js": "console.log(2)",
  "/robots.txt": "User-agent: *",
  "/llms.txt": "# Avyron",
  "/r/index.json": '{"name":"avyron"}',
  "/sitemap.xml": "<?xml version=\"1.0\"?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\"><url><loc>https://avyron.ro/</loc></url></urlset>",
};

let apiCalls = 0;

const env = {
  API: {
    async fetch(req: Request) {
      apiCalls += 1;
      const url = new URL(req.url);
      if (url.pathname === "/api/blog/posts/edge-article") {
        return Response.json({ data: {
          language: url.searchParams.get("lang") === "en" ? "en" : "ro",
          slug: "edge-article",
          alternate_slug: "edge-article-en",
          title: "Ghid complet pentru site-uri profesionale",
          excerpt: "Un rezumat suficient de clar pentru rezultatele de căutare și distribuirea socială.",
          content: "## Introducere\n\nConținutul complet este vizibil crawlerelor și vizitatorilor fără să depindă de JavaScript.",
          cover_image_url: "/og/home.jpg",
          cover_image_alt: "Interfață Avyron",
          category: "web-design",
          tags: ["site-prezentare", "seo"],
          social_title: "Titlu social individual",
          social_description: "Descriere socială individuală.",
          published_at: "2026-08-23T10:00:00.000Z",
          updated_at: "2026-08-24T10:00:00.000Z",
          author_name: "Echipa Avyron",
        } });
      }
      if (url.pathname.startsWith("/api/blog/posts/")) return Response.json({ error: { code: "not_found" } }, { status: 404 });
      if (url.pathname === "/api/blog/sitemap") {
        return Response.json({ data: [
          { language: "ro", slug: "edge-article", alternate_slug: "edge-article-en", cover_image_url: "/og/home.jpg", updated_at: "2026-08-24T10:00:00.000Z" },
          { language: "en", slug: "edge-article-en", alternate_slug: "edge-article", cover_image_url: "/og/home-en.jpg", updated_at: "2026-08-24T10:00:00.000Z" },
        ] });
      }
      return new Response(JSON.stringify({ ok: true, from: "api", url: req.url }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  },
  ASSETS: {
    async fetch(req: Request) {
      const p = new URL(req.url).pathname;
      const key = FILES[p] !== undefined ? p : `${p.replace(/\/$/, "")}/index.html`;
      if (FILES[key] === undefined) return new Response("not found", { status: 404 });
      return new Response(FILES[key], { status: 200 });
    },
  },
};

const get = (path: string) =>
  worker.fetch(new Request(`https://avyron.ro${path}`), env as never);

describe("service draft preview isolation", () => {
  it.each(["/servicii", "/servicii/website-prezentare-profesional"])("serves a private, noindex shell for %s previews", async path => {
    const response=await get(path+"?servicePreview=premium-website&revision=1");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const html=await response.text();expect(html).toContain('id="root"');expect(html).not.toContain("<h1>pricing</h1>");
  });
});

describe("worker redirects", () => {
  it.each(["/portofoliu", "/en/portfolio"])("serves %s without the retired redirect", async path => {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(response.headers.has("location")).toBe(false);
    expect(response.headers.get("x-robots-tag") || "").not.toContain("noindex");
    expect(await response.text()).toContain("<h1>");
  });
  it.each([
    ["/costuri", "/servicii"],
    ["/despre", "/despre-noi"],
    ["/despre-si-portofoliu", "/servicii/website-prezentare-profesional"],
    ["/noutati", "/blog"],
  ])("301 %s -> %s", async (from, to) => {
    const res = await get(from);
    expect(res.status).toBe(301);
    expect(new URL(res.headers.get("location")!).pathname).toBe(to);
  });

  it("preserves the query string and does not loop", async () => {
    const res = await get("/costuri?utm_source=google");
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname + loc.search).toBe("/servicii?utm_source=google");
    expect((await get(loc.pathname)).status).toBe(200);
  });

  it("consolidates the obsolete homepage search parameter and preserves campaign data", async () => {
    const res = await get("/?q={search_term_string}&utm_source=google");
    const loc = new URL(res.headers.get("location")!, "https://avyron.ro");
    expect(res.status).toBe(301);
    expect(loc.pathname).toBe("/");
    expect(loc.searchParams.has("q")).toBe(false);
    expect(loc.searchParams.get("utm_source")).toBe("google");
  });

  it.each([
    ["/costurisiproduse", "/servicii"],
    ["/en/pricing", "/en/services"],
    ["/servicii/website-prezentare", "/servicii/website-prezentare-profesional"],
    ["/produse/website-prezentare-premium", "/servicii/website-prezentare-profesional"],
    ["/en/products/premium-presentation-website", "/en/services/professional-presentation-website"],
    ["/servicii/logo", "/servicii/creare-logo-3d-dinamic-cinematic"],
  ])("keeps legacy service URL %s as a permanent redirect", async (from, to) => {
    const res = await get(from);
    expect(res.status).toBe(301);
    expect(new URL(res.headers.get("location")!).pathname).toBe(to);
  });

  it("moves the complete legacy product namespace while preserving suffixes and campaigns", async () => {
    const ro = await get("/produse-avyron/componente/buton-magnetic?utm_campaign=migrare");
    const roLocation = new URL(ro.headers.get("location")!);
    expect(ro.status).toBe(301);
    expect(`${roLocation.pathname}${roLocation.search}`).toBe("/produse/componente/buton-magnetic?utm_campaign=migrare");

    const en = await get("/en/avyron-products/tools/generator-json-ld");
    expect(en.status).toBe(301);
    expect(new URL(en.headers.get("location")!).pathname).toBe("/en/tools/generator-json-ld");
  });

  it("redirects legacy product links to the compliance scan and preserves campaign data", async () => {
    const ro = await get("/produse/audit-website?utm_source=search");
    const roLocation = new URL(ro.headers.get("location")!, "https://avyron.ro");
    expect(ro.status).toBe(301);
    expect(roLocation.pathname).toBe("/servicii/audit-website");
    expect(roLocation.searchParams.get("utm_source")).toBe("search");
    expect(roLocation.hash).toBe("");

    const en = await get("/en/products/website-audit");
    const enLocation = new URL(en.headers.get("location")!, "https://avyron.ro");
    expect(en.status).toBe(301);
    expect(`${enLocation.pathname}${enLocation.search}${enLocation.hash}`).toBe("/en/services/website-audit");
  });
});

describe("worker HTTP statuses", () => {
  it("returns a hard 404 for unknown routes (no soft 404)", async () => {
    const res = await get("/pagina-inexistenta");
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("404");
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  it.each([
    ["/403", 403],
    ["/500", 500],
    ["/mentenanta", 503],
  ])("%s responds %i", async (path, status) => {
    const res = await get(path);
    expect(res.status).toBe(status);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  it("serves public pages with 200 and no noindex header", async () => {
    const res = await get("/servicii");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Robots-Tag")).toBeNull();
  });

  it("keeps the product hub indexable and product detail pages noindex, follow", async () => {
    const hub = await get("/produse");
    const detail = await get("/produse/componente/buton-magnetic");
    const favicon = await get("/unelte/generator-favicon");
    expect(hub.status).toBe(200);
    expect(hub.headers.get("X-Robots-Tag")).toBeNull();
    expect(detail.status).toBe(200);
    expect(detail.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    expect(favicon.status).toBe(200);
    expect(favicon.headers.get("X-Robots-Tag")).toBeNull();
  });

  it("keeps terms accessible and outside search", async () => {
    const res = await get("/termeni");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    expect(await res.text()).toContain("terms");
  });

  it("marks private/auth routes noindex without breaking them", async () => {
    for (const p of ["/auth", "/autentificare", "/staff", "/admin", "/profil", "/finance", "/intern/projects/x"]) {
      const res = await get(p);
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      const html = await res.text();
      expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(html).toContain("Avyron — Acces securizat");
      expect(html).toContain("Spațiu securizat pentru autentificare");
      expect(html).not.toContain('content="default"');
    }
  });

  it("overrides a hosting provider's 200 public fallback for private routes and supports HEAD", async () => {
    const fallbackEnv = { ASSETS: { fetch: async (req: Request) => new Response(
      new URL(req.url).pathname === "/_shell.html" ? FILES["/_shell.html"] : '<html><head><title>Public homepage</title><meta name="robots" content="index, follow"><link rel="canonical" href="https://avyron.ro/"></head></html>',
      { status: 200, headers: { "cache-control": "public, max-age=3600" } },
    ) } };
    for (const path of ["/profil", "/intern/projects/x", "/auth"]) {
      const response = await worker.fetch(new Request(`https://avyron.ro${path}`), fallbackEnv);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      const html = await response.text();
      expect(html).toContain('name="robots" content="noindex, nofollow"');
      expect(html).not.toContain("Public homepage");
      expect(html).not.toContain('rel="canonical"');
      const head = await worker.fetch(new Request(`https://avyron.ro${path}`, { method: "HEAD" }), fallbackEnv);
      expect(head.status).toBe(200);
      expect(await head.text()).toBe("");
      expect(head.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
  });

  it("removes nested structured data and treats private metadata values as literal HTML attributes", async () => {
    const shell = `<html><head><title>Public</title><meta property="og:url" content="public"><script type="application/ld+json"><script type="application/ld+json">{}</script></script><script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>`;
    const response = await worker.fetch(new Request("https://avyron.ro/profil/$&token"), {
      ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) },
    });
    const html = await response.text();
    expect(html).not.toContain("application/ld+json");
    expect(html).toContain('content="https://avyron.ro/profil/$&amp;token"');
    expect(html).toContain('type="module" src="/assets/app.js"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("fails closed with noindex and no-store if the private shell is missing", async () => {
    const response = await worker.fetch(new Request("https://avyron.ro/profil"), {
      ASSETS: { fetch: async () => new Response("Missing", { status: 404 }) },
    });
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("passes assets straight through", async () => {
    expect(decide(new URL("https://avyron.ro/assets/app.js")).kind).toBe("asset");
    expect((await get("/robots.txt")).status).toBe(200);
  });

  it("serves Surveys and protects private interviews on the main domain", async () => {
    expect(decide(new URL("https://avyron.ro/surveys?campaign=site"))).toEqual({ kind: "page", robots: null });
    const token = "a".repeat(64);
    const page = await get("/s/" + token);
    expect(page.status).toBe(200);
    expect(page.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(page.headers.get("Cache-Control")).toBe("private, no-store");
    expect(page.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(await page.text()).not.toContain(token);
  });

  it("caches only content-hashed build assets as immutable", async () => {
    const hashed = await get("/assets/app-Ab12cd34.js");
    const unhashed = await get("/assets/app.js");
    expect(hashed.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(unhashed.headers.get("cache-control")).toBeNull();
  });

  it("keeps AI and registry files crawlable but out of search results", async () => {
    expect((await get("/r/index.json")).status).toBe(410);
    for (const path of ["/llms.txt"]) {
      const response = await get(path);
      expect(response.status).toBe(200);
      expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    }
  });
});

describe("/api/* service binding", () => {
  it("forwards /api/health to the API binding, not to ASSETS", async () => {
    expect(decide(new URL("https://avyron.ro/api/health")).kind).toBe("api");
    const before = apiCalls;
    const res = await get("/api/health");
    expect(apiCalls).toBe(before + 1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ ok: true, from: "api" });
  });

  it("does not rewrite or duplicate the API path", async () => {
    const res = await get("/api/contact/demo?x=1");
    const body = (await res.json()) as { url: string };
    expect(new URL(body.url).pathname + new URL(body.url).search).toBe("/api/contact/demo?x=1");
  });
});

describe("database-backed blog pages", () => {
  it("renders a complete indexable article with unique social metadata", async () => {
    expect(decide(new URL("https://avyron.ro/blog/edge-article"))).toMatchObject({ kind: "blog", language: "ro", slug: "edge-article" });
    const res = await get("/blog/edge-article");
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Robots-Tag")).toBeNull();
    expect(html).toContain('<link rel="canonical" href="https://avyron.ro/blog/edge-article"');
    expect(html).toContain('<meta property="og:title" content="Titlu social individual"');
    expect(html).toContain('type="application/ld+json"');
    expect(html).toContain("Conținutul complet este vizibil crawlerelor");
  });

  it("returns a hard noindex 404 for an unknown article", async () => {
    const res = await get("/blog/articol-necunoscut");
    expect(res.status).toBe(404);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  it("adds published database articles to the generated sitemap", async () => {
    const res = await get("/sitemap.xml");
    const xml = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/xml");
    expect(xml).toContain("<loc>https://avyron.ro/blog/edge-article</loc>");
    expect(xml).toContain('hreflang="en" href="https://avyron.ro/en/blog/edge-article-en"');
    expect(xml).toContain("<image:loc>https://avyron.ro/og/home.jpg</image:loc>");
  });

  it("returns no transformed body for HEAD article and sitemap requests", async () => {
    const article = await worker.fetch(new Request("https://avyron.ro/blog/edge-article", { method: "HEAD" }), env as never);
    const map = await worker.fetch(new Request("https://avyron.ro/sitemap.xml", { method: "HEAD" }), env as never);
    expect(await article.text()).toBe("");
    expect(await map.text()).toBe("");
  });
});

describe("trailing slash normalisation", () => {
  it("301s /servicii/ -> /servicii", async () => {
    const res = await get("/servicii/");
    expect(res.status).toBe(301);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/servicii");
  });

  it("never redirects back to the trailing-slash form", async () => {
    const res = await get("/servicii");
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("normalises database-backed article URLs", async () => {
    const res = await get("/blog/edge-article/");
    expect(res.status).toBe(301);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/blog/edge-article");
  });
});

describe("wrangler worker config", () => {
  const cfg = JSON.parse(
    readFileSync(resolve(process.cwd(), "wrangler.worker.jsonc"), "utf8")
      .replace(/^\s*\/\/.*$/gm, ""),
  );

  it("runs the Worker before the asset server", () => {
    expect(cfg.assets.run_worker_first).toBe(true);
  });

  it("uses drop-trailing-slash html handling and no asset fallback", () => {
    expect(cfg.assets.html_handling).toBe("drop-trailing-slash");
    expect(cfg.assets.not_found_handling).toBe("none");
  });

  it("declares the API service binding", () => {
    expect(cfg.services).toContainEqual({ binding: "API", service: "avyrontech" });
  });
});
