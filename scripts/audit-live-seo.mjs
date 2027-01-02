/**
 * Read-only production crawlability check for every URL in the public sitemaps.
 * This validates served HTTP/HTML, not Google indexing or traffic.
 */
import { checkSearchMarkup } from "./lib/search-markup.mjs";
import { discoveryReport } from "./lib/seo-discovery.mjs";
import { JSDOM } from "jsdom";
import { PRODUSE_BASE, TOOL_BASE, produseIndexableRoutePairs } from "../src/features/produse/data/routes.ts";
import { SERVICE_DECISION_GUIDES } from "../src/data/serviceDecisionGuides.ts";
import { SERVICE_ROUTES } from "../src/data/serviceRoutes.ts";
import { serviceEnquiryHref } from "../src/shared/serviceEnquiries.ts";

const sites = [
  { origin: "https://avyron.ro", sitemap: "/sitemap.xml" },
];
const growthRoutes = [
  "/servicii/seo-ai-visibility-performance",
  "/en/services/seo-ai-visibility-performance",
  "/servicii/digital-marketing-ads",
  "/en/services/digital-marketing-ads",
];
const growthPairs = [
  [growthRoutes[0], growthRoutes[1]],
  [growthRoutes[2], growthRoutes[3]],
];
const requireGrowthRoutes = process.argv.includes("--require-growth-routes");
const requireProductRoutes = process.argv.includes("--require-product-routes");
const requireServiceEnquiries = process.argv.includes("--require-service-enquiries");
const pairsToVerify = [
  ...(requireGrowthRoutes ? growthPairs : []),
  ...(requireProductRoutes ? produseIndexableRoutePairs().map(({ ro, en }) => [ro, en]) : []),
];
const editorialPages = new Map(Object.entries(SERVICE_DECISION_GUIDES).flatMap(([service, guide]) =>
  ["ro", "en"].map((lang) => [
    new URL(SERVICE_ROUTES[guide.route][lang], sites[0].origin).href,
    { guide: guide[lang], enquiry: serviceEnquiryHref(service, lang), updatedOn: guide.updatedOn },
  ]),
));
const publicOnly = process.argv.includes("--public-only");
const errors = [];
const pageGraph = [];
const requireEditorialDiscovery = process.argv.includes("--require-editorial-discovery");
const htmlAlternates = new Map();
const sitemapMetadata = new Map();

// Cloudflare serves challenge pages as HTML too. Stop this CLI on the first
// verified challenge instead of reporting hundreds of fictitious SEO defects.
function checkAccess(response, url) {
  if (response.headers.get("cf-mitigated") === "challenge") {
    console.error(`Live SEO audit incomplete: Cloudflare challenge at ${url} (HTTP ${response.status}). Check Security Events before retrying.`);
    process.exit(1);
  }
}

async function get(url) {
  const response = await fetch(url, {
    headers: { accept: "text/html, application/xml, text/plain" },
    signal: AbortSignal.timeout(15_000),
    redirect: publicOnly ? "manual" : "follow",
  });
  checkAccess(response, url);
  return { response, body: await response.text() };
}

function parseSitemap(xml, sitemapUrl, origin) {
  const { window } = new JSDOM(xml, { contentType: "application/xml" });
  const { document } = window;
  if (document.querySelector("parsererror")) {
    errors.push(`${sitemapUrl}: invalid XML`);
    return [];
  }
  const locations = [...document.querySelectorAll("url")].map((row) => {
    const location = row.querySelector("loc")?.textContent?.trim() || "";
    const lastmod = row.querySelector("lastmod")?.textContent?.trim() || "";
    if (lastmod && (!Number.isFinite(Date.parse(lastmod)) || Date.parse(lastmod) > Date.now())) {
      errors.push(`${location}: invalid or future lastmod`);
    }
    sitemapMetadata.set(location, {
      lastmod,
      alternates: new Map([...row.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "link")]
        .filter((link) => link.getAttribute("rel") === "alternate")
        .map((link) => [link.getAttribute("hreflang"), link.getAttribute("href")])),
    });
    return location;
  });
  window.close();
  if (!locations.length) errors.push(`${sitemapUrl}: no URL entries`);
  if (new Set(locations).size !== locations.length) errors.push(`${sitemapUrl}: duplicate URL entries`);
  return locations.filter((location) => {
    try {
      const url = new URL(location);
      if (url.origin !== origin || url.search || url.hash) {
        errors.push(`${sitemapUrl}: non-canonical or cross-host URL ${location}`);
        return false;
      }
      return true;
    } catch {
      errors.push(`${sitemapUrl}: invalid URL ${location}`);
      return false;
    }
  });
}

async function checkPage(location) {
  try {
    const { response, body } = await get(location);
    if (response.status !== 200) errors.push(`${location}: HTTP ${response.status}`);
    if (response.url !== location) errors.push(`${location}: redirects to ${response.url}`);
    if (!response.headers.get("content-type")?.includes("text/html")) {
      errors.push(`${location}: response is not HTML`);
      return;
    }
    if (/\bnoindex\b/i.test(response.headers.get("x-robots-tag") || "")) {
      errors.push(`${location}: HTTP X-Robots-Tag blocks indexing`);
    }
    const { window } = new JSDOM(body);
    const { document } = window;
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href");
    const robots = document.querySelector('meta[name="robots"]')?.getAttribute("content") || "";
    if (canonical !== location) errors.push(`${location}: canonical is ${canonical || "missing"}`);
    if (/\bnoindex\b/i.test(robots)) errors.push(`${location}: HTML robots blocks indexing`);
    const markup = checkSearchMarkup(document, canonical, url => sitemapMetadata.has(url));
    for (const issue of markup.issues) errors.push(`${location}: ${issue}`);
    if (!document.title.trim()) errors.push(`${location}: missing title`);
    if (!document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim()) {
      errors.push(`${location}: missing description`);
    }
    if (document.querySelectorAll("h1").length !== 1) {
      errors.push(`${location}: expected one H1`);
    }
    if (requireEditorialDiscovery && new URL(location).origin === sites[0].origin) {
      const route = new URL(location).pathname;
      const links = [...document.querySelectorAll("a[href]")].map(link => link.getAttribute("href"));
      pageGraph.push({ route, links });
      if (/^\/(?:en\/)?blog\/[^/]+$/.test(route) && !links.some(href => {
        const url = new URL(href, location);
        return url.origin === sites[0].origin && ["/", "/en"].includes(url.pathname) && url.hash === "#cta";
      })) errors.push(`${location}: article has no HTML link to the contact form`);
    }
    const lang = document.documentElement.lang;
    const alternateLinks = [...document.querySelectorAll('link[rel="alternate"][hreflang]')];
    const alternates = new Map(alternateLinks.map((link) => [link.hreflang, link.getAttribute("href")]));
    if (alternateLinks.length !== alternates.size) errors.push(`${location}: duplicate hreflang values`);
    htmlAlternates.set(location, { lang, alternates });
    if (pairsToVerify.length) {
      const pair = pairsToVerify.find(([ro, en]) => location === `https://avyron.ro${ro}` || location === `https://avyron.ro${en}`);
      if (pair) {
        const [ro, en] = pair;
        const expectedLang = location.endsWith(en) ? "en" : "ro";
        if (document.documentElement.lang !== expectedLang) errors.push(`${location}: HTML lang is ${document.documentElement.lang || "missing"}`);
        const fallback = ro === PRODUSE_BASE.ro || ro === TOOL_BASE.ro ? en : ro;
        for (const [lang, href] of [["ro", ro], ["en", en], ["x-default", fallback]]) {
          if (alternates.get(lang) !== `https://avyron.ro${href}`) errors.push(`${location}: incorrect ${lang} hreflang`);
        }
      }
    }
    const editorial = requireServiceEnquiries && editorialPages.get(location);
    if (editorial) {
      const guide = document.querySelector("section[aria-labelledby='service-decision-title']");
      if (guide?.querySelector("h2")?.textContent?.trim() !== editorial.guide.title ||
          guide?.querySelector("a")?.getAttribute("href") !== editorial.guide.related.path) {
        errors.push(`${location}: missing localized service guide`);
      }
      if (!document.querySelector(`a[href="${editorial.enquiry}"]`)) errors.push(`${location}: missing contextual enquiry link`);
    }
    window.close();
  } catch (error) {
    errors.push(`${location}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const urls = [];
const avyronSitemapUrls = new Set();
for (const site of sites) {
  const sitemapUrl = `${site.origin}${site.sitemap}`;
  try {
    const { response, body } = await get(sitemapUrl);
    if (response.status !== 200) errors.push(`${sitemapUrl}: HTTP ${response.status}`);
    if (!response.headers.get("content-type")?.includes("xml")) errors.push(`${sitemapUrl}: not served as XML`);
    const sitemapUrls = parseSitemap(body, sitemapUrl, site.origin);
    urls.push(...sitemapUrls);
    if (site.origin === "https://avyron.ro") sitemapUrls.forEach((url) => avyronSitemapUrls.add(url));
    const robotsUrl = `${site.origin}/robots.txt`;
    const robots = await get(robotsUrl);
    if (robots.response.status !== 200) errors.push(`${robotsUrl}: HTTP ${robots.response.status}`);
    const declarations = [...robots.body.matchAll(/^\s*Sitemap:\s*(\S+)\s*$/gim)];
    if (declarations.length !== 1 || declarations[0][1] !== sitemapUrl) errors.push(`${robotsUrl}: expected only the canonical sitemap`);
    if (requireEditorialDiscovery) {
      const file = site.origin + "/llms.txt";
      const result = await get(file);
      if (result.response.status !== 200 || result.response.url !== file) errors.push(`${file}: not served directly`);
      const listed = [...result.body.matchAll(/\]\((https:\/\/avyron\.ro\/[^)#]*)\)/g)].map(match => match[1]);
      const unique = new Set(listed);
      if (listed.length !== unique.size) errors.push(`${file}: duplicate entries`);
      for (const url of sitemapUrls) if (!unique.has(url)) errors.push(`${file}: missing ${url}`);
      for (const url of unique) if (!avyronSitemapUrls.has(url)) errors.push(`${file}: unexpected ${url}`);
    }
  } catch (error) {
    errors.push(`${sitemapUrl}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
for (const route of pairsToVerify.flat()) {
  const url = `https://avyron.ro${route}`;
  if (!avyronSitemapUrls.has(url)) errors.push(`${url}: required URL missing from live sitemap`);
}
if (requireServiceEnquiries) {
  for (const [location, { updatedOn }] of editorialPages) {
    if (sitemapMetadata.get(location)?.lastmod !== updatedOn)
      errors.push(`${location}: sitemap is missing the current service editorial date`);
  }
}

// A public route reused on the application hostname must never become a
// competing indexable copy. Check the served HTTP policy, not client JS.
const appPaths = publicOnly ? [] : ["/en/library", "/auth", "/profil", "/produse"];
for (const path of appPaths) {
  const location = `https://app.avyron.ro${path}`;
  try {
    const { response } = await get(location);
    if (response.status !== 200) errors.push(`${location}: HTTP ${response.status}`);
    if (!/\bnoindex\b/i.test(response.headers.get("x-robots-tag") || "")) errors.push(`${location}: application hostname is missing HTTP noindex`);
    const cache = response.headers.get("cache-control") || "";
    if (!/\bprivate\b/.test(cache) || !/\bno-store\b/.test(cache)) errors.push(`${location}: application HTML must be private, no-store`);
  } catch (error) { errors.push(`${location}: ${error instanceof Error ? error.message : String(error)}`); }
}
if (!publicOnly) {
  try {
    const { response } = await get("https://api.avyron.ro/api/documents/context");
    if (response.status !== 401) errors.push("Private document context must reject anonymous access with HTTP 401");
    if (!/\bno-store\b/.test(response.headers.get("cache-control") || "")) errors.push("Private document context must not be cached");
  } catch (error) { errors.push(`Private document access check: ${error instanceof Error ? error.message : String(error)}`); }
}

// Historical Search Console errors sit outside the current sitemap.
if (process.argv.includes("--require-gsc-fixes")) {
  const origin = sites[0].origin;
  for (const [path, destination] of [
    ["/en/pricing", "/en/services"],
    ["/produse/unelte/calculator-cost-proiect", "/unelte/calculator-cost-proiect"],
    ["/produse/unelte/generator-cod-qr", "/unelte/generator-cod-qr"],
    ["/en/products/tools/calculator-cost-proiect", "/en/tools/calculator-cost-proiect"],
    ["/en/products/tools/calculator-tva", "/en/tools/calculator-tva"],
    ["/servicii/website-prezentare", "/servicii/website-prezentare-profesional"],
    ["/?q=%7Bsearch_term_string%7D", "/"],
    ["/en/products/tools/optimizator-imagini-webp", "/en/tools/optimizator-imagini-webp"],
    ["/en/products/tools/generator-json-ld", "/en/tools/generator-json-ld"],
  ]) {
    if (!avyronSitemapUrls.has(origin + destination)) errors.push(path + ": destination missing from sitemap");
    try {
      const response = await fetch(origin + path, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(15000) });
      checkAccess(response, origin + path);
      const location = response.headers.get("location");
      if (response.status !== 301 || !location || new URL(location, origin).href !== origin + destination)
        errors.push(path + ": expected 301 to " + destination + ", received " + response.status + " " + (location || ""));
    } catch (error) { errors.push(path + ": " + String(error)); }
  }
  for (const slug of ["studiomaradesign.ro", "cofetariadulcedor.ro"]) {
    const path = "/examples/" + slug;
    try {
      const { response, body } = await get(origin + path);
      const dom = new JSDOM(body);
      const directive = dom.window.document.querySelector('meta[name="robots"]')?.content || "";
      dom.window.close();
      if (response.status !== 200 || response.url !== origin + path || !/\bnoindex\b/i.test(directive))
        errors.push(path + ": expected an accessible demonstration with HTML noindex");
    } catch (error) { errors.push(path + ": " + String(error)); }
  }
}

// Keep the live check polite and bounded; the same sitemap URL is never fetched twice.
const queue = [...new Set(urls)];
const concurrency = publicOnly ? 1 : 4;
await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
  while (queue.length) {
    const location = queue.shift();
    if (location) await checkPage(location);
  }
}));

for (const [location, { lang, alternates }] of htmlAlternates) {
  for (const [language, destination] of sitemapMetadata.get(location).alternates) {
    if (alternates.get(language) !== destination)
      errors.push(`${location}: sitemap and HTML disagree on ${language} hreflang`);
  }
  for (const [language, destination] of alternates) {
    const target = htmlAlternates.get(destination);
    if (!target) {
      errors.push(`${location}: ${language} alternate is absent from the valid sitemap pages (${destination})`);
      continue;
    }
    if (language === "x-default" || destination === location) continue;
    const reciprocal = target.alternates.get(lang);
    if (reciprocal !== location) errors.push(`${location}: ${language} hreflang ${destination} has no reciprocal ${lang} link`);
  }
}

if (requireEditorialDiscovery) {
  const paths = [...avyronSitemapUrls].map(url => new URL(url).pathname);
  const discovery = discoveryReport(pageGraph, paths, sites[0].origin);
  for (const route of discovery.orphanPages) errors.push(`${route}: no HTML path from home via canonical pages`);
  for (const { route, sources } of discovery.weakPages) {
    console.warn(`${route}: only ${sources.length} distinct referring sitemap pages`);
  }
}

if (errors.length) {
  console.error(`Live SEO audit failed (${errors.length}):\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exitCode = 1;
} else {
  const scope = publicOnly ? "public checks only" : `${appPaths.length} application-host exclusions and anonymous document isolation`;
  console.log(`Live SEO audit passed: ${urls.length} public sitemap URLs, ${sites.length} robots.txt, ${scope}.`);
}
