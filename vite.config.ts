import { defineConfig } from "vite";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { cloudflare } from "@cloudflare/vite-plugin";
import glsl from "vite-plugin-glsl";

// https://vitejs.dev/config/
export default defineConfig(async ({ command, mode }) => ({
  // Production uses Vite's esbuild JSX transform. SWC provides development refresh.
  esbuild: command === "build" ? {
    jsx: "automatic",
    jsxImportSource: "react",
    tsconfigRaw: { compilerOptions: { useDefineForClassFields: true } },
  } : undefined,
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    command === "serve" && (await import("@vitejs/plugin-react-swc")).default(),
    // Shaderele Bibliotecii sunt fișiere .glsl importate ca string-uri.
    glsl(),
    mode === "development" && componentTagger(),
    // Lovable and Cloudflare Pages use the plain static Vite build. The
    // Cloudflare plugin is enabled only for the optional standalone site
    // Worker build; otherwise it emits an unrelated generated Worker config
    // into dist/ and can make Pages deploy the wrong runtime.
    mode !== "development" &&
      process.env.AVYRON_WORKER === "1" &&
      cloudflare({ configPath: "./wrangler.worker.jsonc" }),
  ].filter(Boolean),

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
  build: {
    // A previous Worker build writes dist/client and dist/avyron_site. Always
    // remove those artifacts before a static Lovable/Pages build so the wrong
    // Wrangler configuration cannot leak into a later deployment.
    emptyOutDir: true,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Ajutorul de preîncărcare al Vite e importat de entry pentru fiecare
          // import dinamic. Dacă îl lăsăm pe Rollup să-l grupeze singur, poate
          // ateriza în chunk-ul 3D — și atunci homepage-ul ajunge să preîncarce
          // 850 kB de three. Îl fixăm lângă React, care oricum e critic.
          if (id.includes("vite/preload-helper")) return "react";
          if (!id.includes("node_modules")) return;
          // React core + its runtime deps MUST live in the same chunk,
          // otherwise `scheduler` / `use-sync-external-store` load before
          // React and `React.createContext` becomes undefined in prod.
          if (
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/") ||
            id.includes("/node_modules/scheduler/") ||
            id.includes("/node_modules/use-sync-external-store/")
          ) {
            return "react";
          }
          // Motorul 3D și post-procesarea sunt încărcate doar de rutele care
          // le folosesc. Același chunk evită ciclul ESM postfx <-> three,
          // care ar opri scena în buildul de producție.
          if (
            id.includes("/node_modules/@react-three/postprocessing/") ||
            id.includes("/node_modules/postprocessing/")
          ) {
            return "three";
          }
          if (
            id.includes("/node_modules/three/") ||
            id.includes("/node_modules/@react-three/")
          ) {
            return "three";
          }
          if (id.includes("framer-motion")) return "framer";
          if (id.includes("recharts") || id.includes("d3-")) return "charts";
          if (id.includes("react-router")) return "router";
          if (id.includes("@tanstack")) return "query";
          if (id.includes("@supabase")) return "supabase";
          // Let Rollup keep the remaining packages beside the route that
          // actually uses them. Broad `vendor`, Radix and icon chunks forced
          // dashboard/editor code into the public homepage preload graph.
          return;
        },
      },
    },
  },
}));
