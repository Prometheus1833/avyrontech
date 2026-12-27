// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { setPageMeta, setJsonLd, resetManagedHead } from "@/lib/seo";
import { productLd, organizationLd, breadcrumbLd } from "@/lib/structuredData";
import { productHubAlternates } from "@/features/produse/data/productLocales";

const graph = () => {
  const el = document.getElementById("ld-graph");
  return el ? JSON.parse(el.textContent!)["@graph"] : [];
};
const types = () => graph().map((n: { "@type": string }) => n["@type"]);

describe("SPA head cleanup between routes", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    resetManagedHead();
  });

  it("preserves matching prerendered metadata until the route effect replaces it", () => {
    const meta = { title: "Tools", description: "Tools", path: "/en/tools", alternates: { ro: "/unelte", en: "/en/tools" } };
    setPageMeta(meta);
    setJsonLd("tools", { "@type": "CollectionPage" });
    resetManagedHead(meta.path + "/");
    expect(document.querySelectorAll("link[hreflang]")).toHaveLength(3);
    expect(types()).toEqual(["CollectionPage"]);
    setPageMeta(meta);
    setJsonLd("tools", { "@type": "CollectionPage" });
    expect(document.querySelectorAll("link[hreflang]")).toHaveLength(3);
    expect(document.querySelectorAll("#ld-graph")).toHaveLength(1);
    resetManagedHead("/en/services");
    expect(document.querySelectorAll("link[hreflang]")).toHaveLength(0);
    expect(types()).toEqual([]);
  });

  it("drops Product schema and stale alternates when leaving a product page", () => {
    // product page
    setPageMeta({
      title: "Website Prezentare Premium",
      description: "d",
      path: "/servicii/website-prezentare-profesional",
      alternates: { ro: "/servicii/website-prezentare-profesional", en: "/en/services/professional-presentation-website" },
    });
    setJsonLd("organization", organizationLd);
    setJsonLd("product", productLd({ name: "Website Prezentare Premium", description: "d", path: "/servicii/website-prezentare-profesional" }));
    expect(types()).toContain("Product");

    // -> pricing
    resetManagedHead();
    setPageMeta({
      title: "Prețuri",
      description: "d",
      path: "/servicii",
      alternates: { ro: "/servicii", en: "/en/services" },
    });
    setJsonLd("organization", organizationLd);
    setJsonLd("breadcrumb", breadcrumbLd([{ name: "Acasă", path: "/" }]));
    expect(types()).not.toContain("Product");
    expect(document.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe(
      "https://avyron.ro/servicii",
    );
    expect(
      [...document.querySelectorAll('link[hreflang="en"]')].map((l) => l.getAttribute("href")),
    ).toEqual(["https://avyron.ro/en/services"]);

    // -> homepage
    resetManagedHead();
    setPageMeta({ title: "Avyron", description: "d", path: "/", alternates: { ro: "/", en: "/en" } });
    setJsonLd("organization", organizationLd);
    expect(types()).toEqual(["Organization"]);
    expect(document.querySelectorAll('script[type="application/ld+json"]').length).toBe(1);
    expect(document.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(3);
  });

  it("switches document lang and robots per route", () => {
    setPageMeta({ title: "EN", description: "d", path: "/en/services" });
    expect(document.documentElement.lang).toBe("en");
    setPageMeta({ title: "404", description: "d", path: "/404", robots: "noindex, follow" });
    expect(document.documentElement.lang).toBe("ro");
    expect(document.querySelector('meta[name="robots"]')!.getAttribute("content")).toBe(
      "noindex, follow",
    );
  });

  it("writes all reciprocal language signals for the international Products hub", () => {
    setPageMeta({
      title: "Avyron Produkte",
      description: "Digitale Produkte für europäische Teams.",
      path: "/de/produkte",
      locale: "de_DE",
      alternates: productHubAlternates(),
    });

    expect(document.documentElement.lang).toBe("de");
    expect(document.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://avyron.ro/de/produkte");
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]').length).toBe(8);
    expect(document.querySelector('link[hreflang="fr"]')!.getAttribute("href")).toBe("https://avyron.ro/fr/produits");
    expect(document.querySelector('link[hreflang="x-default"]')!.getAttribute("href")).toBe("https://avyron.ro/en/products");
    expect(document.querySelectorAll('meta[property="og:locale:alternate"]').length).toBe(6);
  });
});

it("uses true custom image dimensions/MIME and clears them when the next size is unknown", () => {
  setPageMeta({ title: "Configurator", description: "d", path: "/configurator", image: "/assets/preview.webp", imageWidth: 704, imageHeight: 704 });
  expect(document.querySelector('meta[property="og:image:width"]')).toHaveAttribute("content", "704");
  expect(document.querySelector('meta[property="og:image:type"]')).toHaveAttribute("content", "image/webp");
  setPageMeta({ title: "Article", description: "d", path: "/blog/test", image: "https://example.test/unknown" });
  expect(document.querySelector('meta[property="og:image:width"]')).toBeNull();
  expect(document.querySelector('meta[property="og:image:type"]')).toBeNull();
  setPageMeta({ title: "Home", description: "d", path: "/" });
  expect(document.querySelector('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
});
