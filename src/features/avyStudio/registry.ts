/** Stable category keys. Historical product SKUs, order IDs and prices stay in the commercial catalogue. */
export const STUDIO_PATH = { ro: "/studio", en: "/en/studio" } as const;
export type StudioDivision = "brand" | "passport" | "memories" | "business";
type StudioCategory = {
  id: string;
  division: StudioDivision;
  ro: string;
  en: string;
  stage: "development" | "existing-workshops" | "local-tool";
};

export const studioCategories = [
  { id: "logo-profesional", division: "brand", ro: "Logo Profesional", en: "Professional logo", stage: "existing-workshops" },
  { id: "carte-de-vizita", division: "brand", ro: "Carte de Vizită & Carduri Inteligente", en: "Business cards and smart cards", stage: "development" },
  { id: "ambalaje-personalizate", division: "brand", ro: "Studio Ambalaje & Etichete", en: "Packaging and labels", stage: "development" },
  { id: "materiale-publicitare", division: "brand", ro: "Studio Marketing & Branding pentru Evenimente", en: "Promotional and event materials", stage: "development" },
  { id: "meniu-digital", division: "brand", ro: "Meniuri Digitale & HoReCa", en: "Digital menus", stage: "development" },
  { id: "colantari-auto-design", division: "brand", ro: "Branding Auto & Flote", en: "Vehicle and fleet branding", stage: "development" },
  { id: "studio-produse", division: "brand", ro: "Studio Produse & Cataloage Digitale", en: "Product images and digital catalogues", stage: "development" },
  { id: "identitate-documentara", division: "brand", ro: "Identitate Documentară Digitală", en: "Digital stationery", stage: "development" },
  { id: "pasaport-produs", division: "passport", ro: "Pașaport Digital de Produs", en: "Product passport", stage: "development" },
  { id: "pasaport-locuinta", division: "passport", ro: "Pașaport Digital al Locuinței", en: "Home passport", stage: "development" },
  { id: "pasaport-auto", division: "passport", ro: "Pașaport Digital Auto", en: "Vehicle passport", stage: "development" },
  { id: "pasaport-lucrare", division: "passport", ro: "Pașaport Digital al Lucrărilor", en: "Work passport", stage: "development" },
  { id: "identificare-animale", division: "passport", ro: "Identitate Digitală pentru Animale", en: "Pet identification", stage: "development" },
  { id: "identificare-plante", division: "passport", ro: "Identitate Digitală pentru Plante", en: "Plant identification", stage: "development" },
  { id: "card-digital-urgenta", division: "passport", ro: "Card Digital de Urgență", en: "Emergency card", stage: "development" },
  { id: "arhiva-familiei", division: "memories", ro: "Arhiva Digitală a Familiei", en: "Family archive", stage: "development" },
  { id: "carti-personalizate-copii", division: "memories", ro: "Povești, Cărți & Activități pentru Familie", en: "Personalised books and family activities", stage: "development" },
  { id: "evenimente-digitale", division: "memories", ro: "Evenimente Digitale", en: "Digital events", stage: "development" },
  { id: "jurnal-calatorie", division: "memories", ro: "Jurnal Digital de Călătorie", en: "Travel journal", stage: "development" },
  { id: "cadouri-digitale", division: "memories", ro: "Cadouri Digitale Interactive", en: "Interactive digital gifts", stage: "development" },
  { id: "pagini-comemorative", division: "memories", ro: "Pagini Comemorative Digitale", en: "Memorial pages", stage: "development" },
  { id: "monitorizare-expirari", division: "business", ro: "Monitorizare Documente & Expirări", en: "Document expiry tracker", stage: "development" },
  { id: "manager-rezervari", division: "business", ro: "Manager Programări, Cozi & Închirieri", en: "Reservations, queues and rentals", stage: "development" },
  { id: "carduri-fidelitate", division: "business", ro: "Fidelizare Digitală", en: "Digital loyalty cards", stage: "development" },
  { id: "obiecte-pierdute-gasite", division: "business", ro: "Obiecte Pierdute & Găsite", en: "Lost and found", stage: "development" },
  { id: "manager-fluxuri", division: "business", ro: "Manager Aprobări & Urmărire Lucrări", en: "Approvals and job tracking", stage: "development" },
  { id: "colectare-documente", division: "business", ro: "Colectare Inteligentă de Documente", en: "Document collection", stage: "development" },
  { id: "calculator-costuri", division: "business", ro: "Calculator Costuri & Rentabilitate", en: "Cost and profitability calculator", stage: "local-tool" },
  { id: "teste-profesionale", division: "business", ro: "Teste & Evaluări Profesionale", en: "Professional assessments", stage: "development" },
] as const satisfies readonly StudioCategory[];

export function divisionPaths(id: StudioDivision) {
  return { ro: "/studio/" + id, en: "/en/studio/" + id };
}

export function categoryPaths(category: (typeof studioCategories)[number]) {
  const slug = category.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  return { ro: "/" + category.id, en: "/en/studio/" + category.division + "/" + slug };
}

export const divisionIds = ["brand", "passport", "memories", "business"] as const;
export const studioDetailPaths = [...divisionIds.map(divisionPaths), ...studioCategories.map(categoryPaths)];
