/** Stable category keys. Historical product SKUs, order IDs and prices stay in the commercial catalogue. */
export const STUDIO_PATH = { ro: "/studio", en: "/en/studio" } as const;
export type StudioDivision = "brand" | "passport" | "memories" | "business";
type StudioCategory = {
  id: string;
  division: StudioDivision;
  ro: string;
  en: string;
  stage: "document-editor" | "existing-workshops" | "local-tool" | "digital-designer";
};

export const studioCategories = [
  { id: "logo-profesional", division: "brand", ro: "Logo Profesional", en: "Professional logo", stage: "existing-workshops" },
  { id: "carte-de-vizita", division: "brand", ro: "Carte de vizită", en: "Business cards", stage: "digital-designer" },
  { id: "meniu-digital", division: "brand", ro: "Meniuri digitale", en: "Digital menus", stage: "digital-designer" },
  { id: "materiale-publicitare", division: "brand", ro: "Marketing & Branding Evenimente", en: "Event marketing and branding", stage: "document-editor" },
  { id: "colantari-auto-design", division: "brand", ro: "Branding Auto & Flote", en: "Vehicle and fleet branding", stage: "document-editor" },
  { id: "ambalaje-personalizate", division: "brand", ro: "Studio Ambalaje & Etichete", en: "Packaging and labels", stage: "document-editor" },
  { id: "studio-produse", division: "brand", ro: "Studio Produse & Cataloage Digitale", en: "Product images and digital catalogues", stage: "digital-designer" },
  { id: "identitate-documentara", division: "brand", ro: "Identitate Documentară Digitală", en: "Digital stationery", stage: "digital-designer" },
  { id: "card-digital-urgenta", division: "passport", ro: "Card Digital", en: "Digital Card", stage: "document-editor" },
  { id: "pasaport-locuinta", division: "passport", ro: "Passport Home", en: "Passport Home", stage: "document-editor" },
  { id: "identificare-animale", division: "passport", ro: "Passport Pet", en: "Passport Pet", stage: "document-editor" },
  { id: "pasaport-produs", division: "passport", ro: "Pașaport Digital de Produs", en: "Product passport", stage: "local-tool" },
  { id: "pasaport-auto", division: "passport", ro: "Pașaport Digital Auto", en: "Vehicle passport", stage: "document-editor" },
  { id: "pasaport-lucrare", division: "passport", ro: "Pașaport Digital al Lucrărilor", en: "Work passport", stage: "document-editor" },
  { id: "identificare-plante", division: "passport", ro: "Identitate Digitală pentru Plante", en: "Plant identification", stage: "document-editor" },
  { id: "arhiva-familiei", division: "memories", ro: "Arhiva Digitală a Familiei", en: "Family archive", stage: "document-editor" },
  { id: "carti-personalizate-copii", division: "memories", ro: "Povești, Cărți & Activități pentru Familie", en: "Personalised books and family activities", stage: "document-editor" },
  { id: "evenimente-digitale", division: "memories", ro: "Evenimente Digitale", en: "Digital events", stage: "digital-designer" },
  { id: "jurnal-calatorie", division: "memories", ro: "Jurnal Digital de Călătorie", en: "Travel journal", stage: "local-tool" },
  { id: "cadouri-digitale", division: "memories", ro: "Cadouri Digitale Interactive", en: "Interactive digital gifts", stage: "document-editor" },
  { id: "pagini-comemorative", division: "memories", ro: "Pagini Comemorative Digitale", en: "Memorial pages", stage: "document-editor" },
  { id: "monitorizare-expirari", division: "business", ro: "Monitorizare Documente & Expirări", en: "Document expiry tracker", stage: "local-tool" },
  { id: "manager-rezervari", division: "business", ro: "Manager Programări, Cozi & Închirieri", en: "Reservations, queues and rentals", stage: "document-editor" },
  { id: "carduri-fidelitate", division: "business", ro: "Fidelizare Digitală", en: "Digital loyalty cards", stage: "document-editor" },
  { id: "obiecte-pierdute-gasite", division: "business", ro: "Obiecte Pierdute & Găsite", en: "Lost and found", stage: "document-editor" },
  { id: "manager-fluxuri", division: "business", ro: "Manager Aprobări & Urmărire Lucrări", en: "Approvals and job tracking", stage: "document-editor" },
  { id: "colectare-documente", division: "business", ro: "Colectare Inteligentă de Documente", en: "Document collection", stage: "document-editor" },
  { id: "calculator-costuri", division: "business", ro: "Calculator Costuri & Rentabilitate", en: "Cost and profitability calculator", stage: "local-tool" },
  { id: "teste-profesionale", division: "business", ro: "Teste & Evaluări Profesionale", en: "Professional assessments", stage: "document-editor" },
] as const satisfies readonly StudioCategory[];

export function divisionPaths(id: StudioDivision) {
  return { ro: "/studio/" + id, en: "/en/studio/" + id };
}

export const DIGITAL_CARD_PATH = { ro: "/card-digital", en: "/en/studio/passport/digital-card" } as const;

const stableEnglishSlugs: Partial<Record<(typeof studioCategories)[number]["id"], string>> = {
  "carte-de-vizita": "business-cards-and-smart-cards",
  "materiale-publicitare": "promotional-and-event-materials",
  "pasaport-locuinta": "home-passport",
  "identificare-animale": "pet-identification",
};

export function categoryPaths(category: (typeof studioCategories)[number]): { ro: string; en: string } {
  if (category.id === "card-digital-urgenta") return DIGITAL_CARD_PATH;
  const slug = stableEnglishSlugs[category.id] ?? category.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  return { ro: "/" + category.id, en: "/en/studio/" + category.division + "/" + slug };
}

export function legacySmartCardDestination(path: string, search: URLSearchParams) {
  if (search.get("format") !== "smart") return undefined;
  const lang = path === "/carte-de-vizita" ? "ro"
    : path === "/en/studio/brand/business-cards-and-smart-cards" ? "en" : undefined;
  if (!lang) return undefined;
  const query = new URLSearchParams(search);
  query.delete("format");
  const rest = query.toString();
  return DIGITAL_CARD_PATH[lang] + (rest ? "?" + rest : "");
}

export const divisionIds = ["brand", "passport", "memories", "business"] as const;
const developmentIds = [
  "identitate-documentara", "jurnal-calatorie", "pasaport-auto", "pasaport-produs",
  "identificare-plante", "arhiva-familiei", "carti-personalizate-copii",
  "monitorizare-expirari", "manager-rezervari", "obiecte-pierdute-gasite",
  "colectare-documente", "calculator-costuri", "pasaport-lucrare",
] as const;
export const studioInDevelopment: ReadonlySet<string> = new Set(developmentIds);
type PublicStudioCategory = Exclude<(typeof studioCategories)[number], { id: (typeof developmentIds)[number] }>;
export type PublicStudioService = PublicStudioCategory["id"];
export const publicStudioCategories = studioCategories.filter(
  (category): category is PublicStudioCategory => !studioInDevelopment.has(category.id),
);
export const studioDevelopmentPaths = new Set(studioCategories
  .filter(category => studioInDevelopment.has(category.id))
  .flatMap(category => Object.values(categoryPaths(category))));
export const studioDetailPaths = publicStudioCategories.map(categoryPaths);
export const studioDivisionRedirects = divisionIds.flatMap(id => {
  const paths = divisionPaths(id);
  return [[paths.ro, STUDIO_PATH.ro], [paths.en, STUDIO_PATH.en]] as const;
});
export const studioLegacyRedirects = [
  ...studioDivisionRedirects,
  ["/card-digital-urgenta", DIGITAL_CARD_PATH.ro + "?format=emergency"],
  ["/en/studio/passport/emergency-card", DIGITAL_CARD_PATH.en + "?format=emergency"],
] as const;


export type ShareService =
  "meniu-digital" | "carte-de-vizita" | "pasaport-produs";
export function isShareService(id: string): id is ShareService {
  return (
    id === "meniu-digital" ||
    id === "carte-de-vizita" ||
    id === "pasaport-produs"
  );
}
