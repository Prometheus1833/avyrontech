import type {
  Module,
  Check,
  DocumentView,
  Page,
  Goal,
  Policy,
} from "./webmetry";
function rule(
  module: Module,
  severity: number,
  ro: string,
  en: string,
  fixRo: string,
  fixEn: string,
  method = "HTML",
  effort = 1,
) {
  return {
    module,
    severity,
    ro,
    en,
    fix: { ro: fixRo, en: fixEn },
    method,
    source: method,
    version: 1,
    effort,
    confidence: method === "Manual" ? 0 : method === "HTML" ? 2 : 3,
    cost: 0,
    applies: module === "shop" ? "sales" : "all",
    retest: "same-url-method-version",
  };
}
export const rules: Record<string, ReturnType<typeof rule>> = {
  route: rule(
    "journey",
    4,
    "Legătura spre pasul următor",
    "Link to the next step",
    "Corectează legătura în șablon. Confirmă că deschide pagina dorită cu răspuns 200.",
    "Update the template link. Confirm a 200 response on the intended page.",
    "HTTP",
  ),
  http: rule(
    "seo",
    4,
    "Răspunsul paginii",
    "Page response",
    "Verifică adresa și restaurează pagina corectă cu status 200.",
    "Check the address and restore the correct page with status 200.",
    "HTTP",
  ),
  sitemap: rule(
    "seo",
    1,
    "Descoperire prin sitemap",
    "Sitemap discovery",
    "Compară sitemapul cu paginile canonice publicate. Eșantionul poate fi incomplet.",
    "Compare the sitemap with published canonical URLs. The sample may be incomplete.",
    "XML",
  ),
  incoming: rule(
    "seo",
    2,
    "Legături primite în eșantion",
    "Incoming links in the sample",
    "Caută o cale de la pagina de pornire. Absența unei legături aici nu dovedește o pagină orfană.",
    "Check for a path from home. A missing link here does not prove a page is orphaned.",
  ),
  pagination: rule(
    "seo",
    1,
    "Navigare între pagini",
    "Pagination",
    "Verifică linkurile către paginile vecine și canonical pentru fiecare adresă.",
    "Check links to adjacent pages and each page’s canonical.",
  ),
  metadata: rule(
    "seo",
    1,
    "Descriere și distribuire",
    "Description and sharing",
    "Verifică dacă descrierea și datele Open Graph prezintă conținutul real.",
    "Check that the description and Open Graph data reflect the actual content.",
  ),
  semantic: rule(
    "seo",
    1,
    "Structura și ancorele paginii",
    "Page structure and anchors",
    "Citește titlurile în ordine și verifică numele accesibile ale linkurilor în context.",
    "Review heading order and the accessible names of links in context.",
  ),
  vocabulary: rule(
    "seo",
    2,
    "Entități din JSON-LD",
    "JSON-LD entities",
    "Verifică tipurile și proprietățile Schema.org. Testează separat cerințele Google pentru fiecare rezultat.",
    "Validate Schema.org types and properties. Test Google eligibility separately for each result.",
  ),
  rendering: rule(
    "seo",
    2,
    "Conținut inițial și randat",
    "Initial and rendered content",
    "Compară textul principal cu și fără JavaScript. Verifică dacă oferta rămâne accesibilă.",
    "Compare the main copy with and without JavaScript. Check whether the offer remains accessible.",
    "DOM",
  ),
  answer: rule(
    "ai",
    1,
    "Întrebări, răspunsuri și surse",
    "Questions, answers and sources",
    "Oferă un răspuns direct și trimite cititorul la o sursă verificabilă. Citările AI se verifică separat.",
    "Give a direct answer and cite a verifiable source. Check AI citations separately.",
  ),
  commerce: rule(
    "shop",
    2,
    "Preț, stoc și livrare",
    "Price, stock and delivery",
    "Compară prețul și disponibilitatea vizibile cu Offer pentru aceeași variantă. Verifică livrarea înainte de coș.",
    "Compare price and stock with Offer for the same variant. Check shipping information before cart.",
  ),
  dependency: rule(
    "quality",
    1,
    "Volum HTML și surse externe",
    "HTML size and external dependencies",
    "Măsoară impactul resurselor terțe înainte de eliminarea lor. Verifică transferul în browser.",
    "Measure third-party impact before removing resources. Check actual transfer in the browser.",
  ),
  title: rule(
    "seo",
    2,
    "Titlul paginii",
    "Page title",
    "Scrie un titlu descriptiv și verifică elementul title din HTML.",
    "Write a descriptive title and check the title element in the source.",
  ),
  canonical: rule(
    "seo",
    1,
    "Adresa preferată",
    "Preferred URL",
    "Verifică dacă varianta preferată este accesibilă și declarată prin canonical.",
    "Confirm the preferred URL is reachable and declared as canonical.",
  ),
  index: rule(
    "seo",
    3,
    "Permisiunea de indexare",
    "Indexing directive",
    "Verifică intenția înainte de a elimina noindex din antet sau HTML.",
    "Check intent before removing noindex from headers or HTML.",
  ),
  alternate: rule(
    "seo",
    2,
    "Legături reciproce între limbi",
    "Reciprocal language links",
    "Confirmă că ambele versiuni se referă una la cealaltă.",
    "Confirm both language versions point back to each other.",
  ),
  duplicate: rule(
    "seo",
    1,
    "Text principal repetat",
    "Repeated main text",
    "Compară paginile și diferențiază scopul fiecăreia.",
    "Compare the pages and distinguish the purpose of each.",
  ),
  json: rule(
    "seo",
    2,
    "Sintaxă JSON-LD",
    "JSON-LD syntax",
    "Repară sintaxa și verifică separat vocabularul și eligibilitatea Google.",
    "Fix the syntax and separately validate vocabulary and Google eligibility.",
  ),
  alt: rule(
    "access",
    2,
    "Imagini fără atribut alt · 1.1.1",
    "Missing alt attribute · 1.1.1",
    "Descrie imaginea utilă. Pentru decor folosește alt gol și verifică prin cititor de ecran.",
    "Describe meaningful images. Use empty alt for decoration and check with a screen reader.",
  ),
  language: rule(
    "access",
    2,
    "Limba paginii · 3.1.1",
    "Page language · 3.1.1",
    "Setează lang pe html și verifică pronunția.",
    "Set lang on html and check pronunciation.",
  ),
  labels: rule(
    "access",
    3,
    "Câmpuri fără etichetă vizibilă în sursă · 3.3.2",
    "Fields without a source label · 3.3.2",
    "Leagă fiecare label de câmp. Verifică numele accesibil la focus.",
    "Associate each label with its field. Check the accessible name on focus.",
  ),
  keyboard: rule(
    "access",
    1,
    "Parcurgere manuală",
    "Manual walkthrough",
    "Verifică Tab, focus, cititor de ecran, erori, reflow și toți pașii.",
    "Test Tab, focus, screen reader, errors, reflow and all steps.",
    "Manual",
  ),
  contrast: rule(
    "access",
    2,
    "Contrast · 1.4.3",
    "Contrast · 1.4.3",
    "Măsoară din nou textul normal la minimum 4,5 la 1.",
    "Recheck normal text at 4.5 to 1 or higher.",
    "Lighthouse",
  ),
  lcp: rule(
    "speed",
    3,
    "Când apare conținutul principal",
    "When main content appears",
    "Identifică elementul LCP, prioritizează resursa și repetă testul pe același dispozitiv.",
    "Identify the LCP element, prioritise its resource and rerun on the same device.",
    "Lighthouse",
    2,
  ),
  vitals: rule(
    "field",
    2,
    "Experiența vizitatorilor la p75",
    "Visitor experience at p75",
    "Compară LCP ≤ 2,5 s, INP ≤ 200 ms și CLS ≤ 0,1 pe o perioadă nouă.",
    "Compare LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 over a new period.",
    "CrUX",
    3,
  ),
  source: rule(
    "ai",
    1,
    "Surse și autor",
    "Sources and author",
    "Verifică răspunsurile, entitățile, autorul, data și sursele. Citările se verifică în Bing.",
    "Check answers, entities, byline, date and sources. Verify citations in Bing.",
  ),
  quality: rule(
    "quality",
    1,
    "Calitatea produsului",
    "Product quality",
    "Verifică funcțiile, performanța, compatibilitatea, interacțiunea, fiabilitatea, securitatea, mentenabilitatea, flexibilitatea și siguranța cu echipa internă.",
    "Review functionality, performance, compatibility, interaction, reliability, security, maintainability, flexibility and safety with the internal team.",
    "Manual",
  ),
  mixed: rule(
    "quality",
    2,
    "Resurse fără HTTPS",
    "Resources without HTTPS",
    "Verifică încărcarea resurselor prin HTTPS.",
    "Check that resources load over HTTPS.",
  ),
  product: rule(
    "shop",
    2,
    "Informații despre produs",
    "Product information",
    "Compară prețul, stocul, livrarea și variantele vizibile cu Product, Offer și ProductGroup. Testează manual coșul.",
    "Compare price, stock, delivery and variants with Product, Offer and ProductGroup. Test the cart manually.",
  ),
  cta: rule(
    "journey",
    2,
    "Acțiunea vizitatorului",
    "Visitor action",
    "Verifică manual oferta, apelul, contactul sau calendarul, fără trimiterea formularului.",
    "Check the offer, call, contact or calendar manually without submitting the form.",
  ),
};
export function rank(checks: Check[], overrides: Policy["rules"] = {}) {
  const byRule = new Map<string, Check[]>();
  for (const x of checks.filter((x) => x.state === "issue"))
    byRule.set(x.rule, [...(byRule.get(x.rule) || []), x]);
  const severity = (id: string) =>
    overrides[id]?.severity ?? rules[id].severity;
  const count = (l: Check[]) => new Set(l.map((x) => x.url)).size;
  return [...byRule.values()].sort((a, b) => {
    const x = a[0].rule,
      y = b[0].rule;
    return (
      Number(y === "route") - Number(x === "route") ||
      severity(y) - severity(x) ||
      count(b) - count(a) ||
      rules[y].confidence - rules[x].confidence ||
      rules[x].effort - rules[y].effort ||
      x.localeCompare(y)
    );
  });
}
export function interpret(
  pages: Page[],
  checks: Check[],
  goal: Goal,
  policy: Policy,
  at: number,
): DocumentView {
  const visible = checks.filter((x) => !policy.disabled.includes(x.rule));
  const doc = {
    pages,
    checks: visible,
    goal,
    at,
    version: 1,
    revision: policy.revision,
    overrides: policy.rules,
    full: true,
    extra: 0,
    eligible: false,
  };
  const required = pages.filter((x) => x.deep);
  doc.eligible =
    required.length > 0 &&
    required.every(
      (p) =>
        p.status !== undefined &&
        p.reason === undefined &&
        p.lab?.mobile?.performance != null &&
        p.lab.mobile.access != null &&
        p.lab.mobile.seo != null &&
        p.lab.mobile.best != null,
    ) &&
    preview(doc).extra > 0;
  return doc;
}
export function preview(doc: DocumentView): DocumentView {
  const groups = rank(doc.checks, doc.overrides);
  const checks = groups
    .filter(
      (x, i) =>
        i < 3 ||
        (doc.overrides?.[x[0].rule]?.severity ?? rules[x[0].rule].severity) ===
          4,
    )
    .map(([x]) => ({ ...x, target: undefined }));
  if (!checks.length) {
    const one = doc.checks.find((c) => c.state === "pass");
    if (one) checks.push({ ...one, target: undefined });
  }
  const pages = doc.pages.map(
    ({ url, deep, status, reason, kind, lab, field }) => ({
      url,
      deep,
      status,
      reason,
      kind,
      field,
      lab: lab
        ? Object.fromEntries(
            Object.entries(lab).map(([k, v]) => [
              k,
              { lcp: v?.lcp, performance: v?.performance },
            ]),
          )
        : undefined,
    }),
  );
  return {
    ...doc,
    pages,
    checks,
    extra:
      doc.checks.filter((x) => ["issue", "observe", "manual"].includes(x.state))
        .length - checks.filter((x) => x.state === "issue").length,
    full: false,
  };
}
