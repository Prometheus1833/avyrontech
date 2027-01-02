/**
 * Validates the RAW prerendered HTML (no JavaScript execution).
 * Run `npm run build` first; the suite skips itself when dist/ is absent.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DELEGATED_PUBLIC_ROUTES, isNoindexPath, PRERENDER_ROUTES } from "@/seo/publicRoutes";
import { categoryPaths, publicStudioCategories } from "@/features/avyStudio/registry";
import { studioSearchCopy } from "@/features/avyStudio/searchCopy";
import { BLOG_INDEX } from "@/data/blogIndex";
import { BLOG_SLUGS } from "@/data/blogSlugs";
import { SERVICE_DECISION_GUIDES } from "@/data/serviceDecisionGuides";
import { TOOL_BASE, TOOL_SLUGS } from "@/features/produse/data/routes";
import { PRODUCT_HUB_LOCALES } from "@/features/produse/data/productLocales";
import { PRODUCT_SEARCH_COPY } from "@/features/produse/data/searchCopy";
import { PORTFOLIO_PROJECTS } from "@/data/portfolioShowcase";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import { serviceEnquiryHref, type ServiceEnquiryKey } from "@/shared/serviceEnquiries";

const root = process.cwd();
const distDir = existsSync(resolve(root, "dist/client/index.html"))
  ? resolve(root, "dist/client")
  : resolve(root, "dist");
const hasBuild = existsSync(resolve(distDir, "index.html"));

const read = (route: string) =>
  readFileSync(resolve(distDir, route === "/" ? "index.html" : `${route.slice(1)}/index.html`), "utf8");

const head = (html: string) => html.split("</head>")[0];
const attr = (html: string, re: RegExp) => html.match(re)?.[1];

describe.skipIf(!hasBuild)("prerendered HTML", () => {
  it("renders the editorial hero, matching guide and image before hydration", () => {
    for (const path of ["/blog", "/en/blog"]) {
      const html = read(path);
      expect(head(html)).toContain('id="avyron-blog-hero"');
      expect(html).toContain('id="insights-heading"');
      expect(html).toContain(`href="${path}/seo-2026-google-ai-search"`);
      expect(html).toContain('class="insights-book"');
      expect(html).toContain('id="blog-search"');
      expect(read(path + "/seo-2026-google-ai-search")).not.toContain('id="insights-heading"');
    }
  });

  it("keeps the dependency-light Worker slug registry aligned with source articles", () => {
    expect([...BLOG_SLUGS]).toEqual(BLOG_INDEX.map((post) => post.slug));
  });

  it("links each editorial guide to a relevant offer in its language before hydration", () => {
    for (const slug of BLOG_SLUGS) {
      for (const prefix of ["", "/en"]) {
        const path = prefix + "/blog/" + slug;
        const doc = new DOMParser().parseFromString(read(path), "text/html");
        const label = prefix ? "Apply this to your project" : "Aplică ideile din ghid în proiectul tău";
        const prompt = [...doc.querySelectorAll("article p")].find(node => node.textContent?.startsWith(label));
        const href = prompt?.parentElement?.querySelector("a")?.getAttribute("href");
        expect(href, path).toMatch(prefix ? /^\/en\/(services\/|maintenance-)/ : /^\/(servicii\/|mentenanta-)/);
        expect(PRERENDER_ROUTES, path).toContain(href);
      }
    }
  });

  it("exposes the localised usage answer and publisher for every public Studio offer", () => {
    for (const item of publicStudioCategories) {
      for (const lang of ["ro", "en"] as const) {
        const path = categoryPaths(item)[lang];
        const doc = new DOMParser().parseFromString(read(path), "text/html");
        const answer = doc.querySelector("#studio-answer")?.nextElementSibling;
        expect(answer?.textContent, path).toBe(studioSearchCopy[item.id][lang][4]);
        const schema = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(script => script.textContent).join("");
        expect(schema, path).toContain("https://avyron.ro" + path + "#webpage");
        expect(schema, path).toContain("DIGITAL ECOTECH SOLUTIONS");
      }
    }
  });

  it("gives every source article a distinct optimized editorial cover", () => {
    const covers = BLOG_INDEX.map((post) => post.cover_image_url);
    expect(covers.every((cover) => cover?.startsWith("/news/") && cover.endsWith(".webp"))).toBe(true);
    expect(new Set(covers).size).toBe(BLOG_INDEX.length);
    for (const cover of covers) expect(existsSync(resolve(root, "public", cover!.slice(1)))).toBe(true);
  });

  it("links both growth services before expanding the homepage and connects their public project evidence", () => {
    for (const lang of ["ro", "en"] as const) {
      const parse = (path: string) => new DOMParser().parseFromString(read(path), "text/html");
      const home = parse(lang === "ro" ? "/" : "/en");
      const portfolioPath = lang === "ro" ? "/portofoliu" : "/en/portfolio";
      const portfolio = parse(portfolioPath);
      for (const [route, id] of [[SERVICE_ROUTES.seoAi[lang], "masajlabirou"], [SERVICE_ROUTES.digitalMarketing[lang], "cutiutamagica"]]) {
        const link = home.querySelector(`[data-testid="service-list"] a[href="${route}"]`);
        expect(link, route).not.toBeNull();
        expect(link?.closest("[hidden], .hidden"), route).toBeNull();
        expect(parse(route).querySelector(`a[href="${portfolioPath}#proiect-${id}"]`), route).not.toBeNull();
        expect(portfolio.querySelector(`#proiect-${id} a[hreflang="ro"][href^="/blog/"]`), id).not.toBeNull();
      }
    }
  });

  it("links both homepages without opening the language menu", () => {
    for (const [path, destination, lang] of [["/", "/en", "en"], ["/en", "/", "ro"]]) {
      const doc = new DOMParser().parseFromString(read(path), "text/html");
      expect(doc.querySelector('footer a[hreflang="' + lang + '"][href="' + destination + '"]')).not.toBeNull();
    }
  });

  it("keeps editorial dates in the sitemap without stamping the release date on undated URLs", () => {
    const sitemap = new DOMParser().parseFromString(readFileSync(resolve(distDir, "sitemap.xml"), "utf8"), "application/xml");
    const rows = new Map([...sitemap.querySelectorAll("url")].map((url) => [url.querySelector("loc")?.textContent, url]));
    const article = BLOG_INDEX.find(({ slug }) => slug === "importanta-website-afacere-2026")!;
    expect(rows.get(`https://avyron.ro/blog/${article.slug}`)?.querySelector("lastmod")?.textContent)
      .toBe(new Date(article.updated_at).toISOString());
    for (const path of ["/produse/ghid", "/en/products/faq", ...Object.values(SERVICE_ROUTES.automationAi), "/meniu-digital"]) {
      expect(rows.get(`https://avyron.ro${path}`)?.querySelector("lastmod")?.textContent).toBe("2026-12-27");
    }
    expect(rows.get("https://avyron.ro/surveys")?.querySelector("lastmod")?.textContent).toBe("2027-01-02");
    for (const path of ["/unelte/calculator-cost-proiect", "/en/tools/calculator-cost-proiect", "/unelte/generator-favicon", "/en/tools/generator-favicon", "/portofoliu", "/en/portfolio", "/en/surveys"]) {
      expect(rows.get("https://avyron.ro" + path)?.querySelector("lastmod")?.textContent).toBe("2027-01-02");
    }
    for (const path of ["/", "/servicii", "/en/services"]) {
      const row = rows.get(`https://avyron.ro${path}`);
      expect(row).toBeDefined();
      expect(row?.querySelector("lastmod")).toBeNull();
    }
  });

  it("exposes a useful answer and a localised next step in every static editor", () => {
    for (const slug of TOOL_SLUGS) {
      for (const lang of ["ro", "en"] as const) {
        const path = TOOL_BASE[lang] + "/" + slug;
        const doc = new DOMParser().parseFromString(read(path), "text/html");
        const copy = PRODUCT_SEARCH_COPY[slug as keyof typeof PRODUCT_SEARCH_COPY][lang];
        expect(doc.title, path).toContain(copy.title);
        const graph = JSON.parse(doc.querySelector("#ld-graph")!.textContent!)["@graph"];
        expect(graph, path).toContainEqual(expect.objectContaining({
          "@type": "WebApplication",
          "@id": "https://avyron.ro" + path + "#application",
          publisher: { "@id": "https://avyron.ro/#organization" },
        }));
        expect(doc.querySelector("main")?.textContent, path).toContain(copy.answer);
        const href = doc.querySelector("main section p a[href]")?.getAttribute("href");
        expect(href, path).toBeTruthy();
        expect(href?.startsWith("/en/"), path).toBe(lang === "en");
        expect(PRERENDER_ROUTES, path).toContain(href);
        expect(isNoindexPath(href!), path).toBe(false);
      }
    }
  });

  it("connects the website and shop offers to published Romanian case studies", () => {
    for (const [routes, id] of [[SERVICE_ROUTES.website, "masajlabirou"], [SERVICE_ROUTES.onlineStore, "cutiutamagica"]] as const) {
      const article = PORTFOLIO_PROJECTS.find(project => project.id === id)?.caseStudyRo;
      expect(article).toBeTruthy();
      for (const path of Object.values(routes)) {
        const doc = new DOMParser().parseFromString(read(path), "text/html");
        expect(doc.querySelector(`a[hreflang="ro"][href="${article}"]`), path).not.toBeNull();
      }
    }
    const seo = new DOMParser().parseFromString(read(SERVICE_ROUTES.seoAi.en), "text/html");
    const subjects = [...seo.querySelectorAll(".growth-one-time-list a")].map(link => new URL(link.getAttribute("href")!).searchParams.get("subject"));
    expect(subjects.length).toBeGreaterThan(0);
    for (const subject of subjects) expect(subject).toMatch(/^SEO optimization for .* pages/);
  });

  it("publishes bilingual service guides, contextual enquiries and scoped editorial dates", () => {
    const sitemap = new DOMParser().parseFromString(readFileSync(resolve(distDir, "sitemap.xml"), "utf8"), "application/xml");
    const dates = new Map([...sitemap.querySelectorAll("url")].map((row) => [row.querySelector("loc")?.textContent, row.querySelector("lastmod")?.textContent]));
    for (const [service, guide] of Object.entries(SERVICE_DECISION_GUIDES)) {
      for (const lang of ["ro", "en"] as const) {
        const path = SERVICE_ROUTES[guide.route][lang];
        const document = new DOMParser().parseFromString(read(path), "text/html");
        const section = document.querySelector("section[aria-labelledby='service-decision-title']");
        expect(section?.querySelector("h2")?.textContent, path).toBe(guide[lang].title);
        expect(section?.querySelector("a")?.getAttribute("href"), path).toBe(guide[lang].related.path);
        if (service !== "seo-ai") {
          const prefix = lang === "ro" ? "/surveys" : "/en/surveys";
          expect(section?.querySelector('a[href^="' + prefix + '?service="][href$="#brief-details"]'), path).not.toBeNull();
        }
        if (service === "apps") {
          const qa = lang === "ro" ? "/blog/qa-website-browsere-dispozitive-2026" : "/en/blog/cross-browser-website-testing-devices-2026";
          expect(section?.querySelector(`a[href="${qa}"]`), path).not.toBeNull();
        }
        const resource = guide[lang].resource;
        if (resource) {
          expect(section?.querySelector(`a[href="${resource.path}"]`), path).not.toBeNull();
          expect(PRERENDER_ROUTES).toContain(resource.path);
        }
        const enquiry = serviceEnquiryHref(service as ServiceEnquiryKey, lang);
        expect(document.querySelector(`a[href="${enquiry}"]`), path).not.toBeNull();
        expect(dates.get(`https://avyron.ro${path}`), path).toBe(guide.updatedOn);
      }
    }
    expect([...dates.keys()].some((url) => url?.includes("?request="))).toBe(false);
  });

  it("only preloads the entry modules and CSS needed for each initial route", () => {
    const verify = (path: string, modules: string[], catalogue = false) => {
      const doc = new DOMParser().parseFromString(read(path), "text/html");
      const entry = doc.querySelector<HTMLElement>(".avy-route-transition[data-initial-route]");
      expect(entry?.dataset.initialRoute, path).toBe(modules[0]);
      if (entry) expect(entry.style.animation, path).toBe("none");
      const preload = [...doc.querySelectorAll('head link[rel="modulepreload"]')]
        .map((link) => link.getAttribute("href") || "")
        .filter((href) => /\/(ServicePage|GrowthServicePage|ServiceCinematicIntro|ProduseApp|Home|InternationalHome)-/.test(href));
      expect(preload.map((href) => href.split("/").pop()?.split("-")[0]), path).toEqual(modules);
      const styles = [...doc.querySelectorAll('head link[rel="stylesheet"][href^="/assets/produse-"]')];
      expect(styles, path).toHaveLength(catalogue ? 1 : 0);
      for (const asset of [...preload, ...styles.map((link) => link.getAttribute("href")!)]) {
        expect(existsSync(resolve(distDir, asset.slice(1))), path).toBe(true);
      }
    };
    for (const key of ["website", "socialIdentity", "onlineStore", "apps", "automationAi", "seoAi", "digitalMarketing"] as const) {
      const growth = key === "seoAi" || key === "digitalMarketing";
      for (const path of Object.values(SERVICE_ROUTES[key])) {
        verify(path, [growth ? "GrowthServicePage" : "ServicePage", "ServiceCinematicIntro"]);
      }
    }
    for (const { code, path } of PRODUCT_HUB_LOCALES) {
      verify(path, code === "ro" || code === "en" ? ["ProduseApp", "Home"] : ["InternationalHome"], true);
    }
    for (const path of ["/", "/en", "/servicii", "/portofoliu", "/produse/logo"]) verify(path, []);
  });

  it("ships the service styles with the initial HTML where its layout depends on them", () => {
    for (const [expected, ...pairs] of [
      [/\/assets\/ServicePage-[\w-]+\.css$/, SERVICE_ROUTES.website],
      [/\/assets\/GrowthServicePage-[\w-]+\.css$/, SERVICE_ROUTES.seoAi, SERVICE_ROUTES.digitalMarketing],
    ] as const) {
      for (const pair of pairs) {
        for (const path of Object.values(pair)) {
          const document = new DOMParser().parseFromString(read(path), "text/html");
          const stylesheets = [...document.querySelectorAll('head link[rel="stylesheet"]')];
          const matches = stylesheets.map((link) => link.getAttribute("href") || "").filter((href) => expected.test(href));
          expect(matches, path).toHaveLength(1);
          expect(existsSync(resolve(distDir, matches[0].slice(1))), path).toBe(true);
        }
      }
    }
    expect(head(read("/"))).not.toMatch(/\/assets\/(?:ServicePage|GrowthServicePage)-[\w-]+\.css/);
  });

  it("ships crawlable editorial links to the relevant service in the reader's language", () => {
    for (const [article, service, label] of [
      ["/blog/variante-produs-magazin-online-ux-seo", "/servicii/magazin-online", "Dezvoltare magazin online"],
      ["/en/blog/importanta-website-afacere-2026", "/en/services/professional-presentation-website", "A professional website for your business"],
    ]) {
      const document = new DOMParser().parseFromString(read(article), "text/html");
      const links = [...document.querySelectorAll(`article a[href="${service}"]`)];
      expect(links.some((link) => link.textContent?.trim() === label), article).toBe(true);
    }
  });

  const cases: Array<[string, string, string]> = [
    ["/", "ro", "https://avyron.ro/"],
    ["/servicii", "ro", "https://avyron.ro/servicii"],
    ["/configurator", "ro", "https://avyron.ro/configurator"],
    ["/en/configurator", "en", "https://avyron.ro/en/configurator"],
    ["/servicii/website-prezentare-profesional", "ro", "https://avyron.ro/servicii/website-prezentare-profesional"],
    ["/en/services/professional-presentation-website", "en", "https://avyron.ro/en/services/professional-presentation-website"],
    ["/en/services", "en", "https://avyron.ro/en/services"],
    ["/despre-noi", "ro", "https://avyron.ro/despre-noi"],
    ["/en/about", "en", "https://avyron.ro/en/about"],
    ["/termeni", "ro", "https://avyron.ro/termeni"],
    ["/en/terms", "en", "https://avyron.ro/en/terms"],
    ["/it/prodotti", "it", "https://avyron.ro/it/prodotti"],
    ["/hu/termekek", "hu", "https://avyron.ro/hu/termekek"],
    ["/de/produkte", "de", "https://avyron.ro/de/produkte"],
    ["/fr/produits", "fr", "https://avyron.ro/fr/produits"],
    ["/pl/produkty", "pl", "https://avyron.ro/pl/produkty"],
    ["/en/surveys", "en", "https://avyron.ro/en/surveys"],
    ["/surveys", "ro", "https://avyron.ro/surveys"],
  ];

  it.each(cases)("%s ships lang, title, description and self-canonical", (route, lang, canonical) => {
    const html = read(route);
    const h = head(html);
    expect(attr(html, /<html[^>]*lang="([^"]+)"/)).toBe(lang);
    expect(attr(h, /<title>([^<]+)<\/title>/)!.length).toBeGreaterThan(10);
    expect(attr(h, /<meta name="description"[^>]*content="([^"]+)"/)!.length).toBeGreaterThan(30);
    expect(attr(h, /<link rel="canonical"[^>]*href="([^"]+)"/)).toBe(canonical);
    expect(attr(h, /<meta property="og:url"[^>]*content="([^"]+)"/)).toBe(canonical);
    expect(attr(h, /<meta name="robots"[^>]*content="([^"]+)"/)).toMatch(isNoindexPath(route) ? /^noindex, follow/ : /^index, follow/);
    // Real content, not an empty shell.
    expect(html).toMatch(/<h1[\s>]/);
    expect(html.length).toBeGreaterThan(20000);
  });

  it("titles and descriptions are unique per route", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const route of PRERENDER_ROUTES) {
      const h = head(read(route));
      const title = attr(h, /<title>([^<]+)<\/title>/);
      const description = attr(h, /<meta name="description"[^>]*content="([^"]+)"/);
      expect(title, route).toBeTruthy();
      expect(description, route).toBeTruthy();
      expect(titles.has(title!), route).toBe(false);
      expect(descriptions.has(description!), route).toBe(false);
      titles.add(title!);
      descriptions.add(description!);
    }
  });

  it("RO/EN pairs cross-link with hreflang + x-default", () => {
    for (const route of ["/servicii", "/en/services"]) {
      const h = head(read(route));
      expect(h).toContain('hreflang="ro" href="https://avyron.ro/servicii"');
      expect(h).toContain('hreflang="en" href="https://avyron.ro/en/services"');
      expect(h).toContain('hreflang="x-default" href="https://avyron.ro/servicii"');
    }
  });

  it("exposes the real domain checker to search and AI consumers without a separate thin page", () => {
    for (const route of ["/", "/en"]) {
      const html = read(route);
      expect(html).toContain('id="verificare-domeniu"');
      expect(html).toContain('"@type":"WebApplication"');
      expect(html).toContain('"url":"https://avyron.ro/#verificare-domeniu"');
      expect(html).not.toContain('"@type":"ProfessionalService"');
    }
    const llms = readFileSync(resolve(distDir, "llms.txt"), "utf8");
    expect(llms).toContain("[Verificare disponibilitate domeniu](https://avyron.ro/#verificare-domeniu)");
    for (const [lang, path] of Object.entries({ ro: "/unelte", en: "/en/tools", de: "/de/werkzeuge", it: "/it/strumenti", fr: "/fr/outils", hu: "/hu/eszkozok", pl: "/pl/narzedzia" })) {
      expect(llms).toContain(`](https://avyron.ro${path}) (${lang}):`);
    }
    expect(llms.split("](https://avyron.ro/surveys)")).toHaveLength(2);
  });

  it("serves localized tool descriptions and labels the English editor links before hydration", () => {
    const examples = {
      "/de/werkzeuge": "Verwandle eine Webadresse",
      "/fr/outils": "Transformez une adresse web",
      "/it/strumenti": "Trasforma un indirizzo web",
      "/hu/eszkozok": "Alakíts egy webcímet",
      "/pl/narzedzia": "Zamień adres strony",
    };
    for (const [path, qrDescription] of Object.entries(examples)) {
      const html = read(path);
      expect(html).toContain(qrDescription);
      expect(html.match(/class="tool-card-text"/g)).toHaveLength(11);
      expect(html.match(/hrefLang="en"/gi)?.length).toBeGreaterThanOrEqual(11);
    }
  });

  it("international Products hubs publish reciprocal seven-language hreflang", () => {
    const expected = {
      ro: "/produse",
      en: "/en/products",
      it: "/it/prodotti",
      hu: "/hu/termekek",
      de: "/de/produkte",
      fr: "/fr/produits",
      pl: "/pl/produkty",
    };
    for (const route of Object.values(expected)) {
      const h = head(read(route));
      for (const [language, alternate] of Object.entries(expected)) {
        expect(h).toContain(`hreflang="${language}" href="https://avyron.ro${alternate}"`);
      }
      expect(h).toContain('hreflang="x-default" href="https://avyron.ro/en/products"');
    }
  });

  it("publishes reciprocal language alternates and representative images in the sitemap", () => {
    const sitemap = readFileSync(resolve(distDir, "sitemap.xml"), "utf8");
    expect(sitemap).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(sitemap).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="ro" href="https://avyron.ro/servicii" />',
    );
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="en" href="https://avyron.ro/en/services" />',
    );
    expect(sitemap).toContain('<loc>https://avyron.ro/de/produkte</loc>');
    expect(sitemap).toContain(
      '<xhtml:link rel="alternate" hreflang="pl" href="https://avyron.ro/pl/produkty" />',
    );
    expect(sitemap).toContain("<loc>https://avyron.ro/</loc>");
    expect(sitemap).toContain(
      "<image:loc>https://avyron.ro/og/produse/logo-studio-3d.jpg</image:loc>",
    );
    expect(sitemap).toContain("<image:loc>https://avyron.ro/og/home.jpg</image:loc>");
    const locations = [...sitemap.matchAll(/<loc>https:\/\/avyron\.ro([^<]*)<\/loc>/g)].map((match) => match[1] || "/");
    const expected = PRERENDER_ROUTES.filter((route) => !isNoindexPath(route) && !DELEGATED_PUBLIC_ROUTES[route]);
    expect(new Set(locations).size).toBe(locations.length);
    expect(new Set(locations)).toEqual(new Set(expected));
    expect(locations.some((route) => isNoindexPath(route))).toBe(false);

    const surveyPage = readFileSync(resolve(distDir, "surveys/index.html"), "utf8");
    expect(surveyPage).not.toContain('class="survey-error"');
    expect(surveyPage.match(/class="survey-service (?:selected)?"/g)).toHaveLength(12);
    expect(locations).toContain("/surveys");
    expect(locations.some(route => route.startsWith("/s/"))).toBe(false);
  });

  it("keeps product utility pages usable without publishing them as separate search results", () => {
    const routes = [
      "/produse/documente",
      "/produse/colectii/kit-landing-page",
      "/produse/componente/buton-magnetic",
      "/en/products/components/buton-magnetic",
    ];
    const sitemap = readFileSync(resolve(distDir, "sitemap.xml"), "utf8");

    for (const route of routes) {
      const html = read(route);
      const h = head(html);
      expect(h, route).toContain('name="robots" content="noindex, follow"');
      expect(h, route).not.toContain('rel="alternate" hreflang=');
      expect(html, route).toMatch(/<h1[\s>]/);
      expect(sitemap, route).not.toContain(`<loc>https://avyron.ro${route}</loc>`);
    }
  });

  it("ships distinct product content and reciprocal URLs for the favicon editor", () => {
    const ro = "/unelte/generator-favicon";
    const en = "/en/tools/generator-favicon";
    expect(head(read(ro))).toContain("Generator favicon online gratuit");
    expect(head(read(en))).toContain("Free online favicon generator");
    expect(head(read(ro))).toContain(`hreflang="en" href="https://avyron.ro${en}"`);
    expect(head(read(en))).toContain(`hreflang="ro" href="https://avyron.ro${ro}"`);
    expect(read(ro)).toContain("Ce fișier favicon folosești pentru fiecare dispozitiv?");
    expect(read("/unelte")).toContain(`href="${ro}"`);
    expect(read("/produse")).not.toContain(`href="${ro}"`);
  });

  it("keeps public metadata free of private implementation details", () => {
    const forbidden = /(?:localhost|127\.0\.0\.1|service_role|sb_secret_|MFA_ENCRYPTION_KEY|Lovable|instrucțiuni interne)/i;
    for (const route of PRERENDER_ROUTES.filter((path) => !isNoindexPath(path))) {
      const description = attr(head(read(route)), /<meta name="description"[^>]*content="([^"]+)"/)!;
      expect(description, route).not.toMatch(forbidden);
    }
  });

  it("keeps the About page entity with reciprocal hreflang", () => {
    const aboutRo = read("/despre-noi");
    const aboutEn = read("/en/about");
    for (const html of [aboutRo, aboutEn]) {
      const h = head(html);
      expect(h).toContain('hreflang="ro" href="https://avyron.ro/despre-noi"');
      expect(h).toContain('hreflang="en" href="https://avyron.ro/en/about"');
      expect(h).toContain('"@type":"AboutPage"');
      expect(html).toContain("Cybersecurity");
      expect(html).toContain("QA Testing");
      expect(html).toContain("Vibe Development");
    }
  });

  it("publishes the canonical LinkedIn profile and omits the retired company URL", () => {
    const html = read("/");
    expect(html).toContain("https://www.linkedin.com/in/avyron-solutions-757595406");
    expect(html).not.toContain("https://www.linkedin.com/company/avyron");
  });

  it("keeps the complete English privacy notice available outside search", () => {
    const html = read("/en/privacy");
    const h = head(html);
    expect(h).toContain('content="noindex, follow');
    expect(h).not.toContain('rel="alternate" hreflang=');
    expect(html).toContain("Legal identity and collaboration structure");
    expect(html).toContain("Your GDPR rights");
    expect(html).not.toContain("translation is being prepared");
  });

  it("ships bilingual terms with legal identity, no search alternates and WebPage schema", () => {
    const ro = read("/termeni");
    const en = read("/en/terms");
    for (const html of [ro, en]) {
      const h = head(html);
      expect(h).not.toContain('rel="alternate" hreflang=');
      expect(h).toContain('"@type":"WebPage"');
      expect(html).toContain("DIGITAL ECOTECH SOLUTIONS S.R.L.");
      expect(html).toContain("FV Tech Solutions SRL");
      expect(html.indexOf("DIGITAL ECOTECH SOLUTIONS S.R.L.")).toBeLessThan(html.indexOf("FV Tech Solutions SRL"));
    }
    expect(ro).toContain("Drepturile consumatorilor");
    expect(en).toContain("Consumer rights");
    expect(ro).toContain("https://reclamatiisal.anpc.ro/");
    expect(ro).not.toContain("ec.europa.eu/consumers/odr");
  });

  it("prerenders complete RO/EN article bodies with reciprocal hreflang", () => {
    const slug = "importanta-website-afacere-2026";
    const ro = read(`/blog/${slug}`);
    const en = read(`/en/blog/${slug}`);
    for (const html of [ro, en]) {
      const h = head(html);
      expect(h).toContain('content="index, follow');
      expect(h).toContain(`hreflang="ro" href="https://avyron.ro/blog/${slug}"`);
      expect(h).toContain(`hreflang="en" href="https://avyron.ro/en/blog/${slug}"`);
      expect(h).toContain('"@type":"BlogPosting"');
      expect(html.length).toBeGreaterThan(30000);
    }
    expect(ro).toContain("Ce face un website util");
    expect(en).toContain("What makes a website useful");
  });

  it("prerenders the sourced AI Act article as a complete bilingual publication", () => {
    const slug = "ai-act-reguli-transparenta-2-august-2026";
    const ro = read(`/blog/${slug}`);
    const en = read(`/en/blog/${slug}`);
    expect(ro).toContain("Ce ar trebui să facă o afacere acum");
    expect(ro).toContain("digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act");
    expect(en).toContain("What a business should do now");
    expect(head(ro)).toContain('"wordCount":');
    expect(head(en)).toContain(`hreflang="ro" href="https://avyron.ro/blog/${slug}"`);
  });

  it("ships exactly one JSON-LD graph with no duplicated global nodes", () => {
    for (const route of ["/", "/servicii", "/servicii/website-prezentare-profesional", "/servicii/qa-testing-web-mobile"]) {
      const h = head(read(route));
      const scripts = h.match(/<script[^>]*application\/ld\+json[^>]*>/g) || [];
      expect(scripts.length).toBe(1);
      const graph = JSON.parse(
        h.match(/<script[^>]*id="ld-graph"[^>]*>([\s\S]*?)<\/script>/)![1],
      );
      const types = graph["@graph"].map((n: { "@type": string }) => n["@type"]);
      expect(new Set(types).size).toBe(types.length);
      const org = graph["@graph"].find((n: { "@type": string }) => n["@type"] === "Organization");
      expect(org.logo.url ?? org.logo).toContain("/avyron-logo.jpg");
      expect(org.legalName).toBe("DIGITAL ECOTECH SOLUTIONS S.R.L.");
      expect(org.alternateName).toBe("Avyron Development");
      expect(org.identifier.value).toBe("55055976");
      expect(JSON.stringify(org)).not.toContain("FV Tech Solutions SRL");
      expect(org.sameAs).toContain("https://www.instagram.com/avyrontech/");
      expect(org.sameAs).toContain("https://www.tiktok.com/@avyron4");
      expect(org.sameAs).not.toContain("avyron.tech");
    }
  });

  it("keeps the full legal context on the GDPR page and leads with the primary entity", () => {
    const html = read("/gdpr");
    expect(html).toContain("FV Tech Solutions SRL");
    expect(html).toContain("Municipiul Pașcani, județul Iași");
    expect(html).toContain("DIGITAL ECOTECH SOLUTIONS S.R.L.");
    expect(html).toContain("55055976");
    expect(html).toContain("Bd. Independenței nr. 20");
    expect(html.indexOf("DIGITAL ECOTECH SOLUTIONS S.R.L.")).toBeLessThan(
      html.indexOf("FV Tech Solutions SRL"),
    );
  });

  it("keeps the collaboration disclosure out of the public homepage footer", () => {
    const html = read("/");
    expect(html).not.toContain("Avyron este dezvoltat și operat prin colaborarea dintre");
    expect(html).not.toContain("FV Tech Solutions SRL");
  });

  it("keeps the approved Romanian hero copy and removes the rejected location-led labels", () => {
    const body = read("/").split("</head>")[1];

    expect(body).toContain("Prezență digitală care lucrează pentru tine");
    expect(body).toContain("Soluții digitale");
    expect(body).toContain("care extind online activitatea");
    expect(body).toContain("automatizând procesele.");
    expect(body).toContain("Soluții digitale gândite pentru rezultate");
    expect(body).not.toContain("Agenție web Iași · site-uri pentru afaceri din România și UE");
    expect(body).not.toContain("Agenție web din Iași · proiecte în România și UE");
  });

  it("keeps the Meta subscriptions article titles focused in both languages", () => {
    for (const prefix of ["", "/en"]) {
      const html = read(`${prefix}/blog/meta-conturi-platite-facebook-instagram-2026`);
      const title = head(html).match(/<title>([^<]+)<\/title>/)?.[1];
      expect(title).toMatch(/Facebook.*Instagram/);
      expect(title!.length).toBeLessThan(70);
    }
  });

  it("ships a professional, location-neutral homepage social preview", () => {
    const roHead = head(read("/"));
    const enHead = head(read("/en"));

    expect(roHead).toContain('property="og:title" content="AVYRON | Agenție de dezvoltare web și aplicații pentru firme"');
    expect(roHead).toContain('property="og:description" content="AVYRON dezvoltă site-uri de prezentare');
    expect(enHead).toContain('property="og:title" content="AVYRON | Web and app development agency for businesses"');
    expect(enHead).toContain('property="og:description" content="Explore business websites, online stores');
    expect(roHead).not.toContain("Agenție web din Iași");
    expect(enHead).not.toContain("Web agency in Iași");
  });

  it("ships an inert bilingual intro only on the two home documents", () => {
    for (const path of PRERENDER_ROUTES) {
      const html = read(path);
      if (path !== "/" && path !== "/en") {
        expect(html.includes("data-home-intro"), path).toBe(false);
        continue;
      }
      const doc = new DOMParser().parseFromString(html, "text/html");
      const entry = doc.querySelector<HTMLScriptElement>("script[data-home-intro]");
      const frame = doc.querySelector<HTMLTemplateElement>("template[data-home-intro]")?.content;
      expect(entry?.hasAttribute("defer")).toBe(true);
      expect(doc.querySelector("head script[src]")).toBe(entry);
      const mark = doc.querySelector('link[rel="preload"][as="image"][href*="avyron-mark-ai-"]');
      expect(mark?.getAttribute("href")).toBe(frame?.querySelector("img")?.getAttribute("src"));
      expect(mark?.getAttribute("media")).toContain("prefers-reduced-motion: no-preference");
      expect(entry?.getAttribute("src")).toMatch(/^\/assets\/home-intro-[\w-]+\.js$/);
      expect(frame?.querySelector("button")?.textContent?.trim()).toBe(path === "/" ? "Omite introducerea" : "Skip introduction");
      for (const asset of [entry, frame?.querySelector("img")]) {
        expect(existsSync(resolve(distDir, asset!.getAttribute("src")!.slice(1)))).toBe(true);
      }
      expect(doc.querySelector(".avy-home-intro")).toBeNull();
      expect(doc.querySelector("#hero h1")).not.toBeNull();
    }
    expect(readFileSync(resolve(distDir, "_shell.html"), "utf8")).not.toContain("data-home-intro");
  });

  it("keeps non-critical third-party and private UI code out of the homepage critical path", () => {
    const html = read("/");
    const h = head(html);
    const preloads = [...h.matchAll(/<link rel="modulepreload"[^>]*href="([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(h).not.toContain("fonts.googleapis.com");
    expect(h).not.toContain("fonts.gstatic.com");
    expect(h).not.toContain("challenges.cloudflare.com/turnstile");
    expect(preloads).toHaveLength(2);
    expect(preloads.every((href) => /\/(react|router)-/.test(href))).toBe(true);
    expect(html).not.toContain("examples-section-bg");
  });

  it("describes the paid Logo 3D pack consistently across the product routes", () => {
    for (const route of ["/produse/logo", "/produse/logo/logo-studio-3d", "/en/products/logo", "/en/products/logo/logo-studio-3d"]) {
      expect(read(route)).not.toMatch(/previzualizar[^.!?<>]{0,60}gratuit|free preview|the preview is free|browser for free/i);
    }
  });

  it("keeps Product/Service schema off non-product pages", () => {
    for (const route of ["/", "/servicii"]) {
      const h = head(read(route));
      expect(h).not.toContain('"@type":"Product"');
    }
  });

  it("does not render the removed concrete-project examples on the premium website page", () => {
    expect(read("/servicii/website-prezentare-profesional")).not.toContain("Exemple concrete de proiecte");
    expect(read("/en/services/professional-presentation-website")).not.toContain(
      "Examples of what this looks like in practice",
    );
  });

  it("error pages are prerendered with noindex", () => {
    for (const file of ["404.html", "403.html", "500.html", "mentenanta.html"]) {
      const html = readFileSync(resolve(distDir, file), "utf8");
      expect(head(html)).toMatch(/<meta name="robots"[^>]*content="noindex/);
      expect(html).toMatch(/<h1[\s>]/);
    }
  });

  it("does not prerender private routes", () => {
    for (const p of ["auth", "profil", "intern"]) {
      expect(existsSync(resolve(distDir, p, "index.html"))).toBe(false);
    }
  });
});

it.skipIf(!hasBuild)('prerenders the bilingual quality presentation after benefits without the removed RoTLD handoff copy',()=>{
 for(const [route,title] of [['/','Standardul de calitate Avyron'],['/en','The Avyron quality standard']]){
  const html=read(route);expect(html).toContain(title);expect(html).toContain('Avyron Quality Standard');expect(html.indexOf('id="avyron-quality-standard"')).toBeGreaterThan(html.indexOf('id="avantaje"'));expect(html).not.toContain('Pentru .ro poți confirma direct');expect(html).not.toContain('For .ro, you can confirm directly');
  const viewport = html.match(/<div class="avy-quality-viewport"[^>]*>/)?.[0];
  expect(viewport).toContain('tabindex="0"');
  expect(viewport).not.toContain('data-carousel-ready');
 }
});

it.skipIf(!hasBuild)('prerenders the free example and latest blog before discovery links and socials in both languages',()=>{
 for(const [route,base] of [['/','/blog'],['/en','/en/blog']]){
  const html=read(route), start=html.indexOf('id="blog-avyron"'),end=html.indexOf('id="descopera-avyron"');
  expect(start).toBeGreaterThan(html.indexOf('id="cta"'));expect(end).toBeGreaterThan(start);expect(html.indexOf('id="social"')).toBeGreaterThan(end);
  const preview=html.slice(start,end);expect(preview).toContain(`href="${base}"`);
  expect((preview.match(/class="avy-blog-preview-slide"/g)||[]).length).toBe(6);
  expect(preview).toContain(`href="${base}/variante-produs-magazin-online-ux-seo"`);
 }
});
