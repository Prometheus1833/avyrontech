import { describe, expect, it } from "vitest";
import { headersForTransformedBody, mergeBlogLlms, mergeBlogSitemap } from "@/worker/blogHtml";

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url><loc>https://avyron.ro/</loc><lastmod>2026-10-01</lastmod></url>
</urlset>`;

describe("dynamic blog sitemap", () => {
  it("adds published articles to llms.txt once, without copying Markdown markup", () => {
    const base = "# AVYRON\n\n- [Existing](https://avyron.ro/blog/existing): Existing article.\n";
    const result = mergeBlogLlms(base, [
      { language: "ro", slug: "existing", title: "Existing", excerpt: "Same", updated_at: "2026-10-08" },
      { language: "en", slug: "new-guide", title: "[New] # guide", excerpt: "Useful (tested) guide", updated_at: "2026-10-08" },
      { language: "ro", slug: "Invalid Slug", title: "Invalid", excerpt: "Ignore", updated_at: "2026-10-08" },
    ]);
    expect(result.match(/https:\/\/avyron.ro\/blog\/existing/g)).toHaveLength(1);
    expect(result).toContain("[New guide](https://avyron.ro/en/blog/new-guide) (en): Useful tested guide");
    expect(result).not.toContain("Invalid Slug");
  });

  it("adds only valid canonical articles and reciprocal language alternatives", () => {
    const xml = mergeBlogSitemap(sitemap, [
      {
        language: "ro",
        slug: "ghid-seo",
        alternate_slug: "seo-guide",
        cover_image_url: "/media/seo?a=1&b=2",
        updated_at: "2026-10-08T10:00:00.000Z",
      },
      {
        language: "en",
        slug: "seo-guide",
        alternate_slug: "ghid-seo",
        cover_image_url: "https://cdn.example.com/seo.jpg",
        updated_at: "2026-10-08T11:00:00.000Z",
      },
      { language: "ro", slug: "fara-pereche", alternate_slug: "missing", updated_at: "2026-10-08" },
      { language: "ro", slug: "data-invalida", updated_at: "not-a-date" },
      { language: "ro", slug: "Slug Invalid", updated_at: "2026-10-08" },
      { language: "ro", slug: "ghid-seo", updated_at: "2026-10-08T10:00:00.000Z" },
    ]);

    expect(xml.match(/<loc>https:\/\/avyron\.ro\/blog\/ghid-seo<\/loc>/g)).toHaveLength(1);
    expect(xml).toContain("<loc>https://avyron.ro/en/blog/seo-guide</loc>");
    expect(xml).toContain("<loc>https://avyron.ro/blog/fara-pereche</loc>");
    expect(xml).not.toContain("data-invalida");
    expect(xml).not.toContain("Slug Invalid");
    expect(xml).not.toMatch(/fara-pereche[\s\S]*?hreflang=/);
    expect(xml).toContain('hreflang="en" href="https://avyron.ro/en/blog/seo-guide"');
    expect(xml).toContain("https://avyron.ro/media/seo?a=1&amp;b=2");
  });

  it("does not preserve validators for a static body after transformation", () => {
    const headers = headersForTransformedBody(new Headers({
      etag: '"static"',
      "content-length": "123",
      "content-encoding": "br",
      "last-modified": "Wed, 08 Oct 2026 10:00:00 GMT",
      "accept-ranges": "bytes",
      "cache-control": "public",
    }));

    expect(headers.get("etag")).toBeNull();
    expect(headers.get("content-length")).toBeNull();
    expect(headers.get("content-encoding")).toBeNull();
    expect(headers.get("last-modified")).toBeNull();
    expect(headers.get("accept-ranges")).toBeNull();
    expect(headers.get("cache-control")).toBe("public");
  });
});

it("does not inherit the homepage image type or claim unknown upload dimensions", async () => {
  const { injectBlogHtml } = await import("@/worker/blogHtml");
  const html = injectBlogHtml('<html lang="ro"><head><title>Home</title><meta property="og:image:type" content="image/jpeg" /></head><body><div id="root"></div></body></html>', {
    language: "ro", slug: "test", title: "Test", excerpt: "Test article", content: "Content", category: "test", tags: [],
    cover_image_url: "/api/blog/media/upload", published_at: "2026-11-01", updated_at: "2026-11-01",
  });
  expect(html).not.toContain('property="og:image:type"');
  expect(html).not.toContain('property="og:image:width"');
  expect(html).toContain('aspect-ratio:40/21');
});

it.each([
  ["ro", "cutiuta-magica-magazin-online-experienta-cadouri", "/servicii/magazin-online", "/?request=online-store#cta"],
  ["ro", "benvora-masaj-la-birou-website-prezentare-b2b", "/servicii/website-prezentare-profesional", "/?request=premium-website#cta"],
  ["ro", "qa-website-browsere-dispozitive-2026", "/servicii/qa-testing-web-mobile", "/#cta"],
  ["en", "cross-browser-website-testing-devices-2026", "/en/services/web-mobile-qa-testing", "/en#cta"],
] as const)("serves a localized next step and safe editorial text on %s/%s", async (language, slug, service, contact) => {
  const { injectBlogHtml } = await import("@/worker/blogHtml");
  const shell = '<html lang="ro"><head><title>Home</title><meta property="og:site_name" content="Home"></head><body><div id="root"></div></body></html>';
  const html = injectBlogHtml(shell, {
    language, slug, alternate_slug: '../bad"path', title: "Budget $&", excerpt: "Example $&", content: "Check $&",
    category: "test", tags: [], author_name: "Echipa Avyron", published_at: "2026-12-10", updated_at: "2026-12-11",
  });
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.title).toBe("Budget $& | Avyron");
  expect(doc.querySelector("article")?.textContent).toContain("Check $&");
  expect(doc.querySelector('meta[name=description]')?.getAttribute("content")).toBe("Example $&");
  expect(doc.querySelectorAll('meta[property="og:site_name"]')).toHaveLength(1);
  expect(doc.querySelector("[hreflang]")).toBeNull();
  expect(doc.querySelector(`a[href="${service}"]`)).not.toBeNull();
  expect(doc.querySelector(`a[href="${contact}"]`)).not.toBeNull();
  const graph = JSON.parse(doc.querySelector("#ld-graph")!.textContent!)["@graph"];
  expect(graph).toContainEqual(expect.objectContaining({ author: expect.objectContaining({ "@id": "https://avyron.ro/#organization" }) }));
});

it("keeps a published article discoverable without claiming a future change", () => {
  const xml = mergeBlogSitemap(sitemap, [{ language: "ro", slug: "date", updated_at: "2999-01-01" }]);
  expect(xml).toContain("https://avyron.ro/blog/date");
  expect(xml).not.toContain("2999");
});
