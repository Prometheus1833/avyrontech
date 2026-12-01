import { categoryPaths, divisionIds, divisionPaths, studioCategories } from "../features/avyStudio/registry";

// Prefer a single landing page for each distinct search intent. Other tools
// remain reachable from the bilingual Studio catalogue.
const featured = new Set([
  "carte-de-vizita", "meniu-digital", "studio-produse", "pasaport-produs",
  "carti-personalizate-copii", "jurnal-calatorie", "monitorizare-expirari", "calculator-costuri",
]);

export const searchExcludedPaths = new Set([
  "/gdpr", "/en/privacy", "/termeni", "/en/terms", "/politica-cookies", "/en/cookie-policy",
  "/configurator", "/en/configurator", "/cariere", "/en/careers",
  ...divisionIds.flatMap(id => Object.values(divisionPaths(id))),
  ...studioCategories.filter(category => !featured.has(category.id))
    .flatMap(category => Object.values(categoryPaths(category))),
]);
