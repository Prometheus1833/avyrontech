import { fileURLToPath } from "node:url";
import { createServer } from "vite";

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
