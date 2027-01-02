import type { Module, Lang, DocumentView } from "@/shared/webmetry";
export const heading = {
  ro: "Ce merită să repari prima dată pe site?",
  en: "What should you fix on your website first?",
};
export const intro = {
  ro: "Audit SEO, performanță și accesibilitate. Descoperă ce îi încurcă pe vizitatori și primește recomandări concrete pentru fiecare pagină.",
  en: "Check SEO, performance and accessibility. Find out what gets in your visitors’ way and get practical fixes for each page.",
};
export const examples: Record<Module, Record<Lang, string>> = {
  speed: {
    ro: "Imaginea principală apare după 4,1 s în testul pe mobil. Verifică dimensiunea fișierului și dacă browserul îl descarcă suficient de devreme.",
    en: "The main image appeared after 4.1 s in the mobile test. Check the file size and when the browser starts downloading it.",
  },
  field: {
    ro: "Datele reale descriu experiența vizitatorilor. Un domeniu cu puțin trafic poate avea date doar pentru întreaga origine.",
    en: "Field data describes visitors’ actual experience. A low-traffic page may only have origin-level data.",
  },
  seo: {
    ro: "Pagina răspunde, dar cere motoarelor să nu o indexeze. Verifică dacă directiva este intenționată.",
    en: "The page loads but asks search engines to skip indexing. Check whether this is intentional.",
  },
  ai: {
    ro: "Un ghid fără autor sau surse este greu de verificat. Caută semnătura și referințele în text.",
    en: "A guide without a byline or sources is hard to verify. Check the text for references.",
  },
  access: {
    ro: "Două imagini nu au atribut alt. Un cititor de ecran poate citi numele fișierului.",
    en: "Two images lack alt attributes. A screen reader may read the filename instead.",
  },
  quality: {
    ro: "Viteza poate fi observată din exterior. Fiabilitatea în timp cere date din interiorul produsului.",
    en: "Speed is visible from outside. Long-term reliability needs internal product data.",
  },
  shop: {
    ro: "Prețul vizibil diferă de oferta din datele structurate. Compară aceeași variantă de produs.",
    en: "The visible price differs from the structured offer. Compare the same product variant.",
  },
  journey: {
    ro: "Legătura „Livrare” din pagina produsului întoarce 404. Corectează destinația în șablonul produsului.",
    en: "The delivery link on the product page returns 404. Fix the destination in the product template.",
  },
};
export const demo: DocumentView = {
  version: 1,
  at: Date.UTC(2027, 0, 2),
  revision: 1,
  goal: "sales",
  extra: 0,
  eligible: false,
  full: true,
  pages: ["category", "product", "delivery"].map((p, i) => ({
    url: "https://shop.example/" + p,
    deep: true,
    status: i === 2 ? 404 : 200,
    kind: "sales",
    lab: i === 1 ? { mobile: { lcp: 4100, cls: 0.04, tbt: 230 } } : undefined,
  })),
  checks: [
    {
      rule: "route",
      state: "issue",
      url: "https://shop.example/product",
      target: "https://shop.example/delivery",
      evidence: "Livrare · 404",
    },
    {
      rule: "lcp",
      state: "issue",
      url: "https://shop.example/product",
      evidence: "img.hero · 4100 ms",
    },
    {
      rule: "alt",
      state: "issue",
      url: "https://shop.example/category",
      evidence: "img:not([alt]) × 2",
    },
    {
      rule: "keyboard",
      state: "manual",
      url: "https://shop.example/product",
      evidence: "WCAG 2.2 A/AA",
    },
  ],
};
export type Text = (ro: string, en: string) => string;
export function statusText(value: string, t: Text) {
  const map: Record<string, string> = {
    pass: t("Trecut", "Passed"),
    issue: t("Problemă", "Issue"),
    observe: t("Observație", "Observation"),
    manual: t("Verifică manual", "Check manually"),
    na: t("Neaplicabil", "Not applicable"),
    unknown: t("Date insuficiente", "Insufficient data"),
    partial: t("Parțial", "Partial"),
    queued: t("În așteptare", "Queued"),
    running: t("În lucru", "Running"),
    paused: t("Suspendat", "Paused"),
    cancelled: t("Anulat", "Cancelled"),
    review: t("De verificat", "Needs review"),
    ready: t("Finalizat", "Ready"),
    fixed: t("Rezolvat", "Fixed"),
    persistent: t("Persistă", "Persistent"),
    new: t("Nou", "New"),
    unverified: t("Neverificat", "Unverified"),
  };
  return map[value] || value;
}
