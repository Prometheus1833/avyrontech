import { searchExcludedPaths } from "../seo/searchSelection";
import { discoveryCoverForPath, serviceSocialForPath } from "../seo/serviceSocial";

// Route-scoped head management.
//
// Every tag written here is tagged with data-seo="1" so it can be removed
// completely when the SPA navigates to another route. JSON-LD is merged into a
// SINGLE <script id="ld-graph"> with an @graph array, so a page never ships
// duplicated Organization / WebSite / Product nodes.

const SEO_ATTR = "data-seo";
const DEFAULT_ROBOTS = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

export type PageAlternates = Record<string, string>;

const OG_LOCALE_BY_LANGUAGE: Record<string, string> = {
  ro: "ro_RO",
  en: "en_US",
  it: "it_IT",
  hu: "hu_HU",
  de: "de_DE",
  fr: "fr_FR",
  pl: "pl_PL",
};

export const BASE_URL = "https://avyron.ro";
const BASE = BASE_URL;

/** Nodes for the current route's JSON-LD @graph, keyed by a stable id. */
const graphNodes = new Map<string, Record<string, unknown>>();

// Sets/updates a meta tag by attribute (property or name).
function upsertMeta(attr: "property" | "name", key: string, value: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute(SEO_ATTR, "1");
  el.setAttribute("content", value);
}

/**
 * Removes every route-scoped artefact of the previous page:
 * hreflang alternates, og:locale:alternate and the JSON-LD graph.
 * Called on each SPA navigation before the new page writes its head.
 */
export function resetManagedHead(initialPath?: string) {
  graphNodes.clear();
  if (typeof document === "undefined") return;
  // Keep the matching static head while the first route chunk loads. A subsequent
  // SPA navigation always clears the old graph, even on routes without SEO effects.
  if (initialPath) {
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"][data-seo="1"]');
    if (canonical?.href === BASE + (initialPath.replace(/\/$/, "") || "/")) return;
  }
  document.head
    .querySelectorAll(
      'link[data-studio-icon], link[rel="alternate"][hreflang], meta[property="og:locale:alternate"], meta[property^="article:"][data-seo="1"], script[type="application/ld+json"][data-seo="1"]',
    )
    .forEach((el) => el.remove());
}

export function setPageMeta({
  title,
  description,
  path,
  alternates,
  image,
  favicon,
  imageAlt,
  imageWidth,
  imageHeight,
  type = "website",
  locale,
  robots = DEFAULT_ROBOTS,
  publishedTime,
  modifiedTime,
  section,
  tags,
}: {
  title: string;
  description: string;
  /** Current page path (should match the URL the user is on). */
  path: string;
  /** Language alternate paths for hreflang. x-default is optional. */
  alternates?: PageAlternates;
  /** Absolute or root-relative image URL (1200x630 recommended) for og:image / twitter:image. */
  image?: string;
  /** Alt text for the social image. */
  favicon?: string;
  imageAlt?: string;
  /** Supply both dimensions for custom images; generated /og/ covers are 1200×630. */
  imageWidth?: number;
  imageHeight?: number;
  /** Open Graph type — defaults to "website". Use "article" for blog posts. */
  type?: string;
  /** OG locale, e.g. "ro_RO" or "en_US". Inferred from alternates when omitted. */
  locale?: string;
  /** Robots directive for this route. */
  robots?: string;
  /** ISO publication timestamp for Open Graph article previews. */
  publishedTime?: string;
  /** ISO last-modified timestamp for Open Graph article previews. */
  modifiedTime?: string;
  /** Editorial section/category for article previews. */
  section?: string;
  /** Article topics. Multiple article:tag entries are emitted. */
  tags?: string[];
}) {
  if (searchExcludedPaths.has(path)) {
    if (!robots.includes("noindex")) robots = "noindex, follow";
    alternates = undefined;
  }
  const url = `${BASE}${path}`;
  document.querySelector('link[data-studio-icon]')?.remove();
  if (favicon) {
    const icon=document.createElement("link");
    icon.rel="icon"; icon.type="image/svg+xml";icon.href=favicon;icon.setAttribute("sizes","any");icon.setAttribute("data-studio-icon","");
    document.head.appendChild(icon);
  }
  document.title = title;
  upsertMeta("name", "description", description);
  upsertMeta("name", "robots", typeof window !== "undefined" && new URLSearchParams(window.location.search).has("servicePreview") ? "noindex, nofollow" : robots);
  upsertMeta("property", "og:title", title);
  upsertMeta("property", "og:description", description);
  upsertMeta("property", "og:url", url);
  upsertMeta("property", "og:type", type);
  upsertMeta("property", "og:site_name", "Avyron");
  const pathLanguage = path.match(/^\/(en|it|hu|de|fr|pl)(?:\/|$)/)?.[1] ?? "ro";
  const inferredLocale = locale ?? OG_LOCALE_BY_LANGUAGE[pathLanguage] ?? "ro_RO";
  upsertMeta("property", "og:locale", inferredLocale);
  document.documentElement.lang = inferredLocale.split(/[_-]/)[0].toLowerCase();
  if (alternates) {
    document.head
      .querySelectorAll('meta[property="og:locale:alternate"]')
      .forEach((el) => el.remove());
    const alternateLocales = new Set(
      Object.keys(alternates)
        .filter((code) => code !== "x-default")
        .map((code) => OG_LOCALE_BY_LANGUAGE[code])
        .filter((value): value is string => Boolean(value) && value !== inferredLocale),
    );
    for (const alternateLocale of alternateLocales) {
      const el = document.createElement("meta");
      el.setAttribute("property", "og:locale:alternate");
      el.setAttribute(SEO_ATTR, "1");
      el.setAttribute("content", alternateLocale);
      document.head.appendChild(el);
    }
  }
  upsertMeta("name", "twitter:card", "summary_large_image");
  upsertMeta("name", "twitter:title", title);
  upsertMeta("name", "twitter:description", description);

  document.head
    .querySelectorAll('meta[property^="article:"][data-seo="1"]')
    .forEach((el) => el.remove());
  if (type === "article") {
    if (publishedTime) upsertMeta("property", "article:published_time", publishedTime);
    if (modifiedTime) upsertMeta("property", "article:modified_time", modifiedTime);
    if (section) upsertMeta("property", "article:section", section);
    for (const tag of (tags || []).slice(0, 12)) {
      const el = document.createElement("meta");
      el.setAttribute("property", "article:tag");
      el.setAttribute("content", tag);
      el.setAttribute(SEO_ATTR, "1");
      document.head.appendChild(el);
    }
  }

  {
    const social = serviceSocialForPath(path);
    const cover = discoveryCoverForPath(path);
    const resolvedImage = cover?.image ?? image ?? social?.image ?? "/og/home.jpg";
    const resolvedAlt = cover?.imageAlt ?? imageAlt ?? social?.imageAlt ?? title;
    const absImage = resolvedImage.startsWith("http") ? resolvedImage : `${BASE}${resolvedImage}`;
    upsertMeta("property", "og:image", absImage);
    upsertMeta("property", "og:image:secure_url", absImage);
    const generatedCover = new URL(absImage).pathname.startsWith("/og/");
    const width = cover ? 1200 : imageWidth ?? (generatedCover ? 1200 : undefined);
    const height = cover ? 630 : imageHeight ?? (generatedCover ? 630 : undefined);
    for (const [key, value] of [["width", width], ["height", height]] as const) {
      if (width && height) upsertMeta("property", `og:image:${key}`, String(value));
      else document.head.querySelector(`meta[property="og:image:${key}"]`)?.remove();
    }
    const format = new URL(absImage).pathname.match(/\.(png|webp|avif|gif|jpe?g)$/i)?.[1]?.toLowerCase();
    if (format) upsertMeta("property", "og:image:type", `image/${/^jpe?g$/.test(format) ? "jpeg" : format}`);
    else document.head.querySelector('meta[property="og:image:type"]')?.remove();
    upsertMeta("name", "twitter:image", absImage);
    upsertMeta("property", "og:image:alt", resolvedAlt);
    upsertMeta("name", "twitter:image:alt", resolvedAlt);
  }

  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.setAttribute("rel", "canonical");
    document.head.appendChild(canonical);
  }
  canonical.setAttribute(SEO_ATTR, "1");
  canonical.setAttribute("href", url);

  // Clear existing hreflang alternates before writing new ones.
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((el) => el.remove());

  if (alternates) {
    const absoluteUrl = (value: string) => value.startsWith("http") ? value : `${BASE}${value}`;
    const entries = Object.entries(alternates).filter(([code]) => code !== "x-default");
    const fallback = alternates["x-default"] ?? alternates.ro ?? path;
    const map: Array<[string, string]> = [
      ...entries.map(([code, value]) => [code, absoluteUrl(value)] as [string, string]),
      ["x-default", absoluteUrl(fallback)],
    ];
    for (const [code, href] of map) {
      const link = document.createElement("link");
      link.setAttribute("rel", "alternate");
      link.setAttribute("hreflang", code);
      link.setAttribute("href", href);
      link.setAttribute(SEO_ATTR, "1");
      document.head.appendChild(link);
    }
  }
}

function renderGraph() {
  let el = document.getElementById("ld-graph") as HTMLScriptElement | null;
  if (graphNodes.size === 0) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("script");
    el.type = "application/ld+json";
    el.id = "ld-graph";
    el.setAttribute(SEO_ATTR, "1");
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": Array.from(graphNodes.values()),
  });
}

/**
 * Adds/replaces one node of the current route's JSON-LD graph.
 * All nodes are serialised into a single <script id="ld-graph">.
 */
export function setJsonLd(id: string, data: unknown) {
  const node = { ...(data as Record<string, unknown>) };
  delete node["@context"];
  graphNodes.set(id, node);
  renderGraph();
}
