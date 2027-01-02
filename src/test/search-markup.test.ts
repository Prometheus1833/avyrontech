import { describe, expect, it } from "vitest";
import { checkSearchMarkup } from "../../scripts/lib/search-markup.mjs";

const home = "https://avyron.ro/";
const canonical = home + "produse";
const allowed = new Set([home, canonical]);
const first = { "@type": "ListItem", name: "Acasă", position: 1, item: home };
const last = { "@type": "ListItem", name: "Produse", position: 2 };
const trail = (...items: unknown[]) => ({ "@type": "BreadcrumbList", itemListElement: items });

function audit(schema: unknown, html = "") {
  const page = document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  const script = page.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  page.head.append(script);
  return checkSearchMarkup(page, canonical, (url: string) => allowed.has(url));
}

describe("public search markup", () => {
  it("allows decorative images, @id and the optional last item URL", () => {
    const data = { "@graph": [trail({ ...first, item: { "@id": home } }, last)] };
    const result = audit(data, '<img alt="">');
    expect(result.issues).toEqual([]);
    expect([...result.types]).toEqual(["BreadcrumbList"]);
  });

  it("rejects utility links, broken order, missing names and an incorrect final URL", () => {
    const result = audit([trail({ ...first, item: home + "profil" }, { ...last, position: 3, name: "", item: home })]);
    expect(result.issues).toEqual([
      "breadcrumb outside public URLs: " + home + "profil",
      "invalid breadcrumb at position 2",
      "last breadcrumb differs from canonical",
    ]);
    expect(audit(trail(first)).issues).toHaveLength(1);
  });

  it("reports missing alt, overlong titles and reviews of the site operator", () => {
    const result = audit({ "@graph": [{ "@type": "Organization", aggregateRating: {} }] },
      "<title>" + "x".repeat(71) + "</title><img>");
    expect(result.issues).toEqual([
      "title exceeds the 70-character editorial limit",
      "image missing alt attribute",
      "self-serving organization review markup",
    ]);
    expect(audit({ "@type": "Product" }).issues).toEqual([]);
  });
});
