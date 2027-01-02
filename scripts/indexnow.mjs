import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { setTimeout as pause } from "node:timers/promises";
import { JSDOM } from "jsdom";
import { loadPublicRouteRegistry } from "./lib/public-route-registry.mjs";

const origin = "https://avyron.ro";
const store = ".security-private/indexnow.json";
const digest = value => createHash("sha256").update(value).digest("hex");

export function publicPath(location, registry) {
  const { pathname } = new URL(location);
  const article = /^\/(?:en\/)?blog\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathname);
  if (location !== origin + pathname || registry.isNoindexPath(pathname) ||
      (!registry.PRERENDER_ROUTES.includes(pathname) && !article)) {
    throw new Error("Unapproved URL in sitemap or checkpoint");
  }
  return pathname;
}

export function fingerprint(location, html, headers) {
  const { window } = new JSDOM(html);
  try {
    const doc = window.document;
    const canonical = doc.querySelectorAll('link[rel="canonical"]');
    const robots = [headers.get("x-robots-tag"), ...Array.from(
      doc.querySelectorAll('meta[name="robots" i],meta[name="bingbot" i]'), node => node.content)];
    if (canonical.length !== 1 || canonical[0].getAttribute("href") !== location ||
        robots.some(value => /\b(noindex|none)\b/i.test(value)) || !doc.title ||
        !doc.querySelector("h1") || headers.has("cf-mitigated")) throw new Error("Not indexable " + location);
    const main = doc.querySelector("main") || doc.body;
    main.querySelectorAll("script,style,svg,nav,footer,form,button,textarea,select,[aria-hidden=true]").forEach(node => node.remove());
    // Avoid bundle names, crawl timestamps, campaign data and rotating UI.
    const copy = Array.from(main.querySelectorAll("h1,h2,h3,p,dt,dd,li"), node => node.textContent.trim().replace(/\s+/g," "));
    return digest(JSON.stringify([doc.title, doc.querySelector('meta[name="description"]')?.content, copy]));
  } finally { window.close(); }
}

export function changedUrls(previous, current, removed) {
  return [...Object.keys(current).filter(url => previous[url] !== current[url]),
    ...Object.keys(previous).filter(url => !Object.hasOwn(current, url) && removed.has(url))].sort();
}

async function get(url, type) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
  if (response.status !== 200 || !response.headers.get("content-type")?.includes(type) || response.headers.has("cf-mitigated"))
    throw new Error("Unexpected response " + response.status + " for " + url);
  return response;
}

async function run() {
  const mode = process.argv[2] ?? "--dry-run";
  if (!["--baseline", "--dry-run", "--submit"].includes(mode)) throw new Error("Unknown mode");
  if (mode === "--baseline" ? existsSync(store) : !existsSync(store)) throw new Error("Create the baseline exactly once before a release");
  const registry = await loadPublicRouteRegistry();
  const previous = mode === "--baseline" ? {} : JSON.parse(readFileSync(store,"utf8"));
  const xml = await (await get(origin + "/sitemap.xml", "xml")).text();
  const { window } = new JSDOM(xml, { contentType: "application/xml" });
  const urls = Array.from(window.document.querySelectorAll("url > loc"), node => node.textContent.trim());
  window.close();
  if (!urls.includes(origin + "/") || new Set(urls).size !== urls.length) throw new Error("Invalid sitemap");
  for (const url of [...urls, ...Object.keys(previous)]) publicPath(url, registry);
  const current = {};
  const removed = new Set();
  for (const url of urls) {
    await pause(225);
    const res = await get(url, "text/html");
    current[url] = fingerprint(url, await res.text(), res.headers);
  }
  for (const url of Object.keys(previous)) {
    if (Object.hasOwn(current, url)) continue;
    await pause(225);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    await res.body?.cancel();
    if (![404,410].includes(res.status) || res.headers.has("cf-mitigated")) throw new Error("Review missing URL " + url);
    removed.add(url);
  }
  if (mode !== "--baseline") {
    const urlList = changedUrls(previous, current, removed);
    const review = digest(JSON.stringify([previous, current, urlList]));
    console.log(JSON.stringify({ mode, checked: urls.length, urlList, review }));
    if (!urlList.length || mode === "--dry-run") return;
    if (review !== process.argv[3] || urlList.length > 10000) throw new Error("Review the current dry run before submission");
    const key = process.env.INDEXNOW_KEY;
    if (!/^[a-zA-Z0-9-]{8,128}$/.test(key ?? "")) throw new Error("Missing IndexNow verification key");
    const keyLocation = origin + "/" + key + ".txt";
    if ((await (await get(keyLocation,"text/plain")).text()).trim() !== key) throw new Error("Key mismatch");
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: "avyron.ro", key, keyLocation, urlList }),
    });
    if (![200,202].includes(res.status)) throw new Error("IndexNow HTTP " + res.status);
    console.log("IndexNow HTTP", res.status, "Indexing remains unconfirmed");
  }
  writeFileSync(store + ".tmp", JSON.stringify(current), { mode: 0o600 });
  renameSync(store + ".tmp", store);
  console.log("Saved checkpoint", urls.length);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(".security-private", { recursive: true, mode: 0o700 });
  writeFileSync(store + ".lock", String(process.pid), { flag: "wx" });
  try { await run(); } finally { unlinkSync(store + ".lock"); }
}
