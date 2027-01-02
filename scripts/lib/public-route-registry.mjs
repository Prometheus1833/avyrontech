import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { serviceEditorialDates } from "../../src/data/serviceDecisionGuides.ts";
import { SERVICE_ROUTES } from "../../src/data/serviceRoutes.ts";
import { publicStudioCategories, categoryPaths } from "../../src/features/avyStudio/registry.ts";
import { TOOL_BASE } from "../../src/features/produse/data/routes.ts";

// Dates belong to substantive copy revisions, never the build or every future tool.
export const editorialDates = new Map(serviceEditorialDates);
for (const path of ["/surveys", "/en/surveys", "/portofoliu", "/en/portfolio"]) editorialDates.set(path, "2027-01-02");
for (const path of ["/parteneri", "/en/partners", "/blog", "/en/blog"]) editorialDates.set(path, "2026-12-28");
for (const key of ["websiteSubscription", "logo3d", "logoStudio", "socialIdentity", "professionalBlog", "automationAi", "qa", "audit"]) {
  for (const path of Object.values(SERVICE_ROUTES[key])) editorialDates.set(path, "2026-12-27");
}
const reviewedCategories = new Set([
  "logo-profesional", "carte-de-vizita", "meniu-digital", "materiale-publicitare",
  "colantari-auto-design", "ambalaje-personalizate", "studio-produse", "card-digital-urgenta",
  "pasaport-locuinta", "identificare-animale", "evenimente-digitale", "cadouri-digitale",
  "pagini-comemorative", "carduri-fidelitate", "manager-fluxuri", "teste-profesionale",
]);
for (const category of publicStudioCategories) {
  if (!reviewedCategories.has(category.id)) continue;
  for (const path of Object.values(categoryPaths(category))) editorialDates.set(path, "2026-12-27");
}
for (const path of [
  "/despre-noi", "/en/about", "/mentenanta-si-colaborari", "/en/maintenance-and-partnerships",
  "/produse/logo/logo-studio-3d", "/en/products/logo/logo-studio-3d",
]) editorialDates.set(path, "2026-12-27");
for (const slug of [
  "calculator-cost-proiect", "calculator-tva", "convertor-csv-json", "generator-cod-qr",
  "generator-favicon", "generator-json-ld", "optimizator-imagini-webp",
  "generator-meta-tag", "generator-palete-contrast", "validator-iban", "verificator-contrast",
]) {
  for (const base of Object.values(TOOL_BASE)) editorialDates.set(base + "/" + slug, "2027-01-02");
}
for (const path of ["/produse/ghid", "/en/products/guide", "/produse/intrebari-frecvente", "/en/products/faq"]) {
  editorialDates.set(path, "2026-12-27");
}

// Load the same TypeScript registry and production feature flags as prerender.
// Audit can also run independently against an existing build.
export async function loadPublicRouteRegistry() {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const loader = await createServer({
    root,
    configFile: false,
    mode: "production",
    appType: "custom",
    resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, watch: null, ws: false },
  });
  try {
    return await loader.ssrLoadModule("/src/seo/publicRoutes.ts");
  } finally {
    await loader.close();
  }
}
