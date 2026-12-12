/** Build the private shadcn registry consumed by the API Worker. */
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://avyron.ro";
const output = join(root, "cloudflare/workers/api/src/productRegistry.generated.json");

const bundle = await build({
  entryPoints: [join(root, "scripts/produse-catalog-entry.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  logLevel: "silent",
});
const { ITEMS, TYPES } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);

/** slug → fișierul sursă, citit din `lib/source.ts` ca să existe o singură listă. */
const sourceMap = (() => {
  const file = readFileSync(join(root, "src/features/produse/lib/source.ts"), "utf8");
  const block = file.slice(file.indexOf("SOURCE_FILE: Record<string, string> = {"), file.indexOf("\n};"));
  return Object.fromEntries([...block.matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((match) => [match[1], match[2]]));
})();

const REGISTRY_TYPE = { component: "registry:component", section: "registry:block", template: "registry:block", effect: "registry:component", tool: "registry:component", api: "registry:lib", doc: "registry:file", logo: "registry:component" };

const segmentFor = (type) => TYPES.find((entry) => entry.id === type)?.seg.ro ?? "componente";

const registry = {};

const published = [];
for (const item of ITEMS) {
  const file = sourceMap[item.slug];
  if (!file || item.access !== "free") continue;
  const content = readFileSync(join(root, "src/features/produse/source", file), "utf8");
  const entry = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: item.slug,
    type: REGISTRY_TYPE[item.type] ?? "registry:component",
    title: item.name.en,
    description: item.short.en,
    author: "Avyron (https://avyron.ro)",
    dependencies: item.deps ?? [],
    files: [{ path: `components/avyron/${file}`, type: REGISTRY_TYPE[item.type] ?? "registry:component", content }],
    meta: {
      docs: item.type === "tool" ? `${BASE}/unelte/${item.slug}` : `${BASE}/produse/${segmentFor(item.type)}/${item.slug}`,
      licence: "Utilizare nelimitată în proiecte proprii și ale clienților.",
      weightKb: item.weightKb,
    },
  };
  registry[item.slug] = entry;
  published.push(item);
}

registry.index = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "avyron",
  homepage: BASE + "/produse",
  items: published.map(item => ({ name: item.slug, type: REGISTRY_TYPE[item.type], title: item.name.en, description: item.short.en })),
};
const content = JSON.stringify(registry, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== content) throw new Error("Run node scripts/produse-registry.mjs");
} else {
  writeFileSync(output, content);
}
console.log("Private registry:", published.length, "packages");
