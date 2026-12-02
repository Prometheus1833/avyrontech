/** Stable category keys. Historical product SKUs, order IDs and prices stay in the commercial catalogue. */
export const STUDIO_PATH = { ro: "/studio", en: "/en/studio" } as const;
export type StudioDivision = "brand" | "passport" | "memories" | "business";
type StudioCategory = {
  id: string;
  division: StudioDivision;
  ro: string;
  en: string;
  stage: "document-editor" | "existing-workshops" | "local-tool" | "sample";
};

export const studioCategories = [
  { id: "logo-profesional", division: "brand", ro: "Logo Profesional", en: "Professional logo", stage: "existing-workshops" },
  { id: "carte-de-vizita", division: "brand", ro: "Carte de Vizită & Carduri Inteligente", en: "Business cards and smart cards", stage: "sample" },
  { id: "ambalaje-personalizate", division: "brand", ro: "Studio Ambalaje & Etichete", en: "Packaging and labels", stage: "document-editor" },
  { id: "materiale-publicitare", division: "brand", ro: "Studio Marketing & Branding pentru Evenimente", en: "Promotional and event materials", stage: "document-editor" },
  { id: "meniu-digital", division: "brand", ro: "Meniuri Digitale & HoReCa", en: "Digital menus", stage: "sample" },
  { id: "colantari-auto-design", division: "brand", ro: "Branding Auto & Flote", en: "Vehicle and fleet branding", stage: "document-editor" },
  { id: "studio-produse", division: "brand", ro: "Studio Produse & Cataloage Digitale", en: "Product images and digital catalogues", stage: "sample" },
  { id: "identitate-documentara", division: "brand", ro: "Identitate Documentară Digitală", en: "Digital stationery", stage: "sample" },
  { id: "pasaport-produs", division: "passport", ro: "Pașaport Digital de Produs", en: "Product passport", stage: "local-tool" },
  { id: "pasaport-locuinta", division: "passport", ro: "Pașaport Digital al Locuinței", en: "Home passport", stage: "document-editor" },
  { id: "pasaport-auto", division: "passport", ro: "Pașaport Digital Auto", en: "Vehicle passport", stage: "document-editor" },
  { id: "pasaport-lucrare", division: "passport", ro: "Pașaport Digital al Lucrărilor", en: "Work passport", stage: "document-editor" },
  { id: "identificare-animale", division: "passport", ro: "Identitate Digitală pentru Animale", en: "Pet identification", stage: "document-editor" },
  { id: "identificare-plante", division: "passport", ro: "Identitate Digitală pentru Plante", en: "Plant identification", stage: "document-editor" },
  { id: "card-digital-urgenta", division: "passport", ro: "Card Digital de Urgență", en: "Emergency card", stage: "document-editor" },
  { id: "arhiva-familiei", division: "memories", ro: "Arhiva Digitală a Familiei", en: "Family archive", stage: "document-editor" },
  { id: "carti-personalizate-copii", division: "memories", ro: "Povești, Cărți & Activități pentru Familie", en: "Personalised books and family activities", stage: "document-editor" },
  { id: "evenimente-digitale", division: "memories", ro: "Evenimente Digitale", en: "Digital events", stage: "sample" },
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

export function categoryPaths(category: (typeof studioCategories)[number]) {
  const slug = category.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  return { ro: "/" + category.id, en: "/en/studio/" + category.division + "/" + slug };
}

export const divisionIds = ["brand", "passport", "memories", "business"] as const;
const developmentIds = [
  "identitate-documentara", "jurnal-calatorie", "pasaport-auto", "pasaport-produs",
  "identificare-plante", "arhiva-familiei", "carti-personalizate-copii",
  "monitorizare-expirari", "manager-rezervari", "obiecte-pierdute-gasite",
  "colectare-documente", "calculator-costuri",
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

export type ShareService =
  "meniu-digital" | "carte-de-vizita" | "pasaport-produs";
export function isShareService(id: string): id is ShareService {
  return (
    id === "meniu-digital" ||
    id === "carte-de-vizita" ||
    id === "pasaport-produs"
  );
}
