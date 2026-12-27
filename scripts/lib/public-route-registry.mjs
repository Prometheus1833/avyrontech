import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { serviceEditorialDates } from "../../src/data/serviceDecisionGuides.ts";
import { TOOL_BASE } from "../../src/features/produse/data/routes.ts";

// Dates belong to substantive copy revisions, never the build or every future tool.
export const editorialDates = new Map(serviceEditorialDates);
for (const slug of [
  "calculator-cost-proiect", "calculator-tva", "convertor-csv-json", "generator-cod-qr",
  "generator-meta-tag", "generator-palete-contrast", "validator-iban", "verificator-contrast",
]) {
  for (const base of Object.values(TOOL_BASE)) editorialDates.set(base + "/" + slug, "2026-12-27");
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
