/**
 * Build-time prerendering for AVYRON.
 *
 * Method: the real React app is executed once per public route inside a JSDOM
 * document seeded with the built `dist/index.html` template. Because the app's
 * own `setPageMeta` / `setJsonLd` effects run, the emitted HTML head is exactly
 * the head the SPA produces at runtime (no duplicated metadata source).
 * The resulting document (head + real DOM of the page, including the H1 and the
 * main content) is written as a static HTML file per route.
 *
 * The client bundle is untouched: on load React re-renders #root, so the app
 * stays fully interactive and every route/dashboard/auth flow keeps working.
 */

import { build } from "vite";
import glsl from "vite-plugin-glsl";
import { JSDOM } from "jsdom";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PRODUCT_HUB_LOCALES } from "../src/features/produse/data/productLocales.ts";
import { SERVICE_ROUTES } from "../src/data/serviceRoutes.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Static build -> dist/, Worker build (AVYRON_WORKER=1) -> dist/client/.
const distDir = existsSync(resolve(root, "dist/client/index.html"))
  ? resolve(root, "dist/client")
  : resolve(root, "dist");
const template = readFileSync(resolve(distDir, "index.html"), "utf8");
// Route-critical modules use content-addressed chunks from the clean build.
const portfolioModules = readdirSync(resolve(distDir, "assets")).filter((file) =>
  /^Portfolio-[\w-]+\.js$/.test(file),
);
if (portfolioModules.length !== 1) throw new Error("Expected one built Portfolio module for route preloading");
const subscriptionModules = readdirSync(resolve(distDir, "assets")).filter((file) =>
  /^WebsiteSubscriptionPage-[\w-]+\.js$/.test(file),
);
if (subscriptionModules.length !== 1) throw new Error("Expected one built website subscription module for route preloading");

const studioModules = readdirSync(resolve(distDir, "assets")).filter(file => /^Studio-[\w-]+\.js$/.test(file));
if (studioModules.length !== 1) throw new Error("Expected one AVY Studio module for route preloading");

// These page layouts need their own CSS even before the SPA loads the route.
// The same content-addressed URL is reused by Vite's client-side loader.
const routeStylesheets = new Map();
const builtAssets = readdirSync(resolve(distDir, "assets"));
const toolHubScript = builtAssets.find(file => /^ToolHub-[\w-]+\.js$/.test(file));
const toolsStylesheet = builtAssets.find(file => /^tools-[\w-]+\.css$/.test(file));
// Keep boot hints scoped to the matching prerender. The generic SPA shell
// and client-side navigations still use the router's lazy imports.
const initialRoutes = new Map();
for (const key of ["website", "socialIdentity", "onlineStore", "apps", "automationAi"]) {
  for (const route of Object.values(SERVICE_ROUTES[key])) initialRoutes.set(route, "ServicePage");
}
for (const pair of [SERVICE_ROUTES.seoAi, SERVICE_ROUTES.digitalMarketing]) {
  for (const route of Object.values(pair)) initialRoutes.set(route, "GrowthServicePage");
}
for (const { code, path } of PRODUCT_HUB_LOCALES) {
  initialRoutes.set(path, code === "ro" || code === "en" ? "ProduseApp" : "InternationalHome");
}
const initialModules = new Map();
for (const name of new Set([...initialRoutes.values(), "Home", "ServiceCinematicIntro"])) {
  const files = builtAssets.filter(file => file.startsWith(name + "-") && file.endsWith(".js"));
  if (files.length !== 1) throw new Error("Expected one route module for " + name);
  initialModules.set(name, "/assets/" + files[0]);
}
for (const [pattern, routes] of [
  [/^produse-[\w-]+\.css$/, PRODUCT_HUB_LOCALES.map(({ path }) => path)],
  [/^ServicePage-[\w-]+\.css$/, Object.values(SERVICE_ROUTES.website)],
  [/^GrowthServicePage-[\w-]+\.css$/, [
    ...Object.values(SERVICE_ROUTES.seoAi),
    ...Object.values(SERVICE_ROUTES.digitalMarketing),
  ]],
]) {
  const stylesheets = builtAssets.filter((file) => pattern.test(file));
  if (stylesheets.length !== 1) throw new Error(`Expected one route stylesheet matching ${pattern}`);
  for (const route of routes) routeStylesheets.set(route, `/assets/${stylesheets[0]}`);
}

// Keep the first frame independent of the React entry and compatible with
// script-src 'self'. Emit only the canvas runtime, with a content-hashed URL.
const homeMark = builtAssets.find(file => /^avyron-mark-ai-[\w-]+\.png$/.test(file));
const introBuild = await build({
  configFile: false,
  root,
  publicDir: false,
  logLevel: "warn",
  resolve: { alias: { "@": resolve(root, "src") } },
  build: {
    outDir: distDir,
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(root, "src/components/site/homeIntroEntry.ts"),
      output: { format: "iife", entryFileNames: "assets/home-intro-[hash].js" },
    },
  },
});
const introScript = introBuild.output.find(chunk => chunk.type === "chunk" && chunk.isEntry);
if (!homeMark || !introScript) throw new Error("Missing homepage intro assets");

const outDir = resolve(root, "node_modules/.avyron-prerender");

// 1. Bundle the app for Node (single React instance, CJS deps interop handled
//    by rollup). Browser conditions so we get the same code the client runs.
await build({
  configFile: false,
  root,
  // The client build already writes public assets to the deployment directory.
  publicDir: false,
  mode: "production",
  logLevel: "warn",
  esbuild: {
    jsx: "automatic",
    jsxImportSource: "react",
    tsconfigRaw: { compilerOptions: { useDefineForClassFields: true } },
  },
  plugins: [glsl()],
  resolve: {
    alias: { "@": resolve(root, "src") },
    conditions: ["browser", "module", "import", "default"],
  },
  ssr: { noExternal: true, target: "webworker" },
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    ssr: resolve(root, "scripts/prerender-entry.tsx"),
    outDir,
    emptyOutDir: true,
    minify: false,
    target: "node20",
    rollupOptions: { output: { format: "es", entryFileNames: "entry.mjs" } },
  },
});

// ---------------------------------------------------------------- DOM setup
const dom = new JSDOM(template, {
  url: "https://avyron.ro/",
  pretendToBeVisual: true,
  runScripts: "outside-only",
});
const { window } = dom;

class ImmediateIntersectionObserver {
  constructor(cb) {
    this.cb = cb;
  }
  observe(el) {
    // Includem `boundingClientRect` pentru că observatorii reali îl au, iar
    // componentele care îl citesc nu trebuie să cadă la prerender.
    const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
    this.cb([{ isIntersecting: true, intersectionRatio: 1, target: el, boundingClientRect: rect, intersectionRect: rect, rootBounds: rect, time: 0 }], this);
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

window.IntersectionObserver = ImmediateIntersectionObserver;
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia = (query) => ({
  // reduced motion -> reveal animations render in their final, visible state
  matches: /prefers-reduced-motion/.test(query),
  media: query,
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {
    return false;
  },
});
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};
// The preloader treats a missing 2D context as a supported no-animation path.
// Stubbing it avoids JSDOM's noisy "not implemented" diagnostic without
// adding a native canvas dependency to the production toolchain.
window.HTMLCanvasElement.prototype.getContext = () => null;
// No network during prerender: auth/pricing calls resolve to an empty answer.
window.fetch = async () => new window.Response("{}", { status: 200 });

const globals = [
  "window",
  "document",
  "navigator",
  "location",
  "history",
  "localStorage",
  "sessionStorage",
  "HTMLElement",
  "Element",
  "Node",
  "Event",
  "CustomEvent",
  "MutationObserver",
  "IntersectionObserver",
  "ResizeObserver",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "matchMedia",
  "fetch",
  "DOMParser",
  "Image",
];
for (const key of globals) {
  try {
    Object.defineProperty(globalThis, key, {
      value: window[key],
      configurable: true,
      writable: true,
    });
  } catch {
    /* read-only global (e.g. navigator on newer Node) */
  }
}
globalThis.self = window;

const templateHead = window.document.head.innerHTML;
const templateBody = window.document.body.innerHTML;

// ------------------------------------------------------------- render loop
const { mount, homeIntroMarkup, PRERENDER_ROUTES, STATUS_PAGES, WEBSITE_SUBSCRIPTION_PATH } = await import(
  pathToFileURL(resolve(outDir, "entry.mjs")).href
);

const tick = (ms) => new Promise((r) => setTimeout(r, ms));

async function renderRoute(route) {
  const doc = window.document;
  doc.head.innerHTML = templateHead;
  doc.body.innerHTML = templateBody;
  window.history.pushState({}, "", route);

  const container = doc.getElementById("root");
  const rootInstance = mount(container);

  // Wait for lazy chunks + head effects to settle.
  for (let i = 0; i < 60; i++) {
    await tick(25);
    const hasH1 = !!container.querySelector("h1");
    const hasLd = !!doc.getElementById("ld-graph");
    const hasCanonical = !!doc.querySelector('link[rel="canonical"]');
    const deferredSettled = !container.querySelector('[data-deferred-pending="true"], [data-deferred-lazy="true"]');
    if (hasH1 && hasCanonical && deferredSettled && (hasLd || i > 20)) break;
  }
  await tick(120);

  if (route === "/" || route === "/en") {
    const intro = doc.createElement("template");
    intro.setAttribute("data-home-intro", "");
    intro.innerHTML = homeIntroMarkup(route === "/", "/assets/" + homeMark);
    const entry = doc.createElement("script");
    entry.setAttribute("data-home-intro", "");
    entry.setAttribute("defer", "");
    entry.setAttribute("fetchpriority", "high");
    entry.src = "/" + introScript.fileName;
    // WebKit can postpone an async script behind a pending app module.
    // Order the deferred entry first while both downloads run in parallel.
    const app = doc.head.querySelector('script[type="module"][src]');
    if (!app) throw new Error("Missing homepage application entry");
    // Give the original mark time to decode before the short reveal ends.
    // The animation still runs independently of the image response.
    const logo = doc.createElement("link");
    logo.rel = "preload";
    logo.setAttribute("as", "image");
    logo.media = "(prefers-reduced-motion: no-preference) and (scripting: enabled)";
    logo.setAttribute("fetchpriority", "high");
    logo.href = "/assets/" + homeMark;
    doc.head.insertBefore(logo, app);
    doc.head.insertBefore(entry, app);
    doc.body.prepend(intro);
    // Keep the underlying static hero visible during startup and without JS.
    container.querySelector(".avy-route-transition").style.animation = "none";
  }

  const studioMain = container.querySelector("main[data-studio-section]");
  if (studioMain) {
    // The static document cannot save edits. React creates the live controls once the module is ready.
    for (const control of studioMain.querySelectorAll("input,textarea,select,button")) control.disabled = true;
    const preload = doc.createElement("link");
    preload.rel = "modulepreload";
    preload.setAttribute("crossorigin", "");
    preload.href = `/assets/${studioModules[0]}`;
    doc.head.appendChild(preload);
  }
  const toolDirectory = container.querySelector("main[data-tool-directory]");
  if (toolDirectory) {
    if (!toolHubScript || !toolsStylesheet) throw new Error("Missing prerendered tool directory assets");
    const search = toolDirectory.querySelector('input[type="search"]');
    if (search) search.disabled = true;

    const stylesheet = doc.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = `/assets/${toolsStylesheet}`;
    stylesheet.setAttribute("crossorigin", "");
    doc.head.appendChild(stylesheet);

    const preload = doc.createElement("link");
    preload.rel = "modulepreload";
    preload.href = `/assets/${toolHubScript}`;
    preload.setAttribute("crossorigin", "");
    doc.head.appendChild(preload);
  }
  if (route === "/portofoliu" || route === "/en/portfolio") {
    const preload = doc.createElement("link");
    preload.rel = "modulepreload";
    preload.setAttribute("crossorigin", "");
    preload.href = `/assets/${portfolioModules[0]}`;
    doc.head.appendChild(preload);
  }
  if (Object.values(WEBSITE_SUBSCRIPTION_PATH).includes(route)) {
    const preload = doc.createElement("link");
    preload.rel = "modulepreload";
    preload.setAttribute("crossorigin", "");
    preload.href = `/assets/${subscriptionModules[0]}`;
    doc.head.appendChild(preload);
  }
  const routeStylesheet = routeStylesheets.get(route);
  if (routeStylesheet) {
    const stylesheet = doc.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = routeStylesheet;
    stylesheet.setAttribute("crossorigin", "");
    doc.head.appendChild(stylesheet);
  }
  const initialRoute = initialRoutes.get(route);
  if (initialRoute) {
    // The static copy is the settled frame. Leave the actual reveal to React
    // so the hero isn't initially transparent or animated twice at startup.
    const transition = container.querySelector(".avy-route-transition");
    if (!transition) throw new Error("Missing route transition for " + route);
    transition.dataset.initialRoute = initialRoute;
    transition.style.animation = "none";
    const modules = [initialRoute];
    if (initialRoute === "ProduseApp") modules.push("Home");
    if (initialRoute === "ServicePage" || initialRoute === "GrowthServicePage") modules.push("ServiceCinematicIntro");
    for (const name of modules) {
      const preload = doc.createElement("link");
      preload.rel = "modulepreload";
      preload.setAttribute("crossorigin", "");
      preload.href = initialModules.get(name);
      doc.head.appendChild(preload);
    }
  }
  // The simulated observer intersects everything. Visibility is runtime state:
  // never ship a hidden contact rail, or a false hydration-ready signal.
  doc.documentElement.removeAttribute("data-footer-contact-visible");
  const html = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}\n`;
  rootInstance.unmount();
  return html;
}

function outFile(route) {
  if (route === "/") return resolve(distDir, "index.html");
  return resolve(distDir, `.${route}/index.html`);
}

function write(file, html) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html, "utf8");
}

// The untouched SPA shell, served by the Worker for private/auth routes.
write(resolve(distDir, "_shell.html"), template);

const report = [];
for (const route of PRERENDER_ROUTES) {
  const html = await renderRoute(route);
  if (!/<h1/i.test(html)) {
    throw new Error(`Prerender failed for ${route}: no <h1> in output`);
  }
  write(outFile(route), html);
  report.push(route);
}

for (const page of STATUS_PAGES) {
  const html = await renderRoute(page.route);
  write(resolve(distDir, page.file), html);
  report.push(`${page.route} -> ${page.file} (${page.status})`);
}

console.log(`prerender: ${report.length} documents written`);
for (const r of report) console.log(`  ${r}`);
process.exit(0);
