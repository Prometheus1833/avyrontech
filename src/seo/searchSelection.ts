import { categoryPaths, publicStudioCategories } from "../features/avyStudio/registry";

// Prefer a single landing page for each distinct search intent. Other tools
// remain reachable from the bilingual Studio catalogue.
const featured = new Set([
  "carte-de-vizita", "meniu-digital", "studio-produse", "ambalaje-personalizate", "colantari-auto-design",
]);

export const searchExcludedPaths = new Set([
  "/gdpr", "/en/privacy", "/termeni", "/en/terms", "/politica-cookies", "/en/cookie-policy",
  "/configurator", "/en/configurator", "/cariere", "/en/careers",
  ...publicStudioCategories.filter(category => !featured.has(category.id))
    .flatMap(category => Object.values(categoryPaths(category))),
]);
