import { PRODUCT_HUB_LOCALES } from "../features/produse/data/productLocales";
import { TOOL_COPY, TOOL_PATHS } from "../features/tools/locales";

const productNames = {
  ro: "Produse digitale", en: "Digital products", it: "Prodotti digitali",
  hu: "Digitális termékek", de: "Digitale Produkte", fr: "Produits numériques", pl: "Produkty cyfrowe",
};

function cover(path: string, lang: string, id: string, art: string, hue: number, title: string, topic: string) {
  return { path, lang, id, art, hue, title, topic };
}

export const discoveryCovers = [
  cover("/en/surveys", "en", "surveys", "qa", 255, "Project brief", "Questions for your digital project"),
  cover("/surveys", "ro", "surveys", "qa", 255, "Brief de proiect", "Întrebări adaptate proiectului tău"),
  ...PRODUCT_HUB_LOCALES.flatMap(({ path, code }) => [
    cover(path, code, "products-hub", "store", 267, productNames[code], "AVY Partner"),
    cover(TOOL_PATHS[code], code, "tools-hub", "apps", 187, TOOL_COPY[code].name, TOOL_COPY[code].groups[0]),
  ]),
  cover("/produse/ghid", "ro", "catalog-guide", "studio", 198, "Ghidul produselor", "Acces și licențe"),
  cover("/en/products/guide", "en", "catalog-guide", "studio", 198, "Product guide", "Access and licensing"),
  cover("/produse/intrebari-frecvente", "ro", "catalog-faq", "services", 253, "Întrebări frecvente", "Produse digitale"),
  cover("/en/products/faq", "en", "catalog-faq", "services", 253, "Product questions", "Digital products"),
  cover("/parteneri", "ro", "partners", "maintenance", 169, "Parteneri AVYRON", "Colaborări pentru agenții și profesioniști"),
  cover("/en/partners", "en", "partners", "maintenance", 169, "AVYRON partners", "Collaborations for agencies and professionals"),
  cover("/blog", "ro", "journal", "blog", 37, "Blogul AVYRON", "Ghiduri și analize pentru afaceri digitale"),
  cover("/en/blog", "en", "journal", "blog", 37, "AVYRON journal", "Guides and analysis for digital businesses"),
];
