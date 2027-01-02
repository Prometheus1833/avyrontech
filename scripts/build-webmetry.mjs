import sharp from "sharp";
import { build } from "esbuild";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, basename } from "node:path";
import { createRequire } from "node:module";

const dir = resolve(
  (existsSync("dist/client/index.html") ? "dist/client" : "dist") + "/_wm",
);
mkdirSync(dir, { recursive: true });
const shared = {
  bundle: true,
  jsx: "automatic",
  alias: { "@": resolve("src") },
  minify: true,
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.env": JSON.stringify({
      VITE_TURNSTILE_SITE_KEY: process.env.VITE_TURNSTILE_SITE_KEY || "",
    }),
  },
};
const assets = await build({
  ...shared,
  entryPoints: ["src/features/webmetry/entry.tsx"],
  splitting: true,
  format: "esm",
  chunkNames: "app-[hash]",
  entryNames: "app-[hash]",
  outdir: dir,
  metafile: true,
});
const files = Object.keys(assets.metafile.outputs)
  .filter(
    (f) =>
      assets.metafile.outputs[f].entryPoint ===
        "src/features/webmetry/entry.tsx" || f.endsWith(".css"),
  )
  .map((file) => basename(file));
const ssr = resolve("node_modules/.webmetry/ssr.cjs");
await build({
  ...shared,
  platform: "node",
  entryPoints: ["src/features/webmetry/render.tsx"],
  outfile: ssr,
});
const { render, topics, emblem } = createRequire(import.meta.url)(ssr);
for (const lang of ["ro", "en"]) {
  const html = render(
    lang,
    files.find((f) => f.endsWith(".js")),
    files.find((f) => f.endsWith(".css")),
  );
  if (
    html.match(/<h1>/g)?.length !== 1 ||
    !html.includes("<form") ||
    !html.includes("noindex,nofollow") ||
    html.includes("undefined.")
  )
    throw Error("webmetry_prerender");
  writeFileSync(dir + "/" + lang + ".wm", html);

  for (const topic of topics) {
    const html = render(
      lang,
      files.find((f) => f.endsWith(".js")),
      files.find((f) => f.endsWith(".css")),
      topic,
    );
    if (html.match(/<h1>/g)?.length !== 1 || !html.includes("noindex,nofollow"))
      throw Error("webmetry_guide");
    writeFileSync(dir + "/" + lang + "-" + topic + ".wm", html);
  }
  const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#061019"/><g transform="translate(80 70)">${emblem(162)}</g>
 <text x="80" y="338" font-size="108" font-weight="bold" font-family="sans-serif" fill="#fff">Webmetry</text><text x="83" y="414" font-size="38" font-family="sans-serif" fill="#76f7da">${lang === "ro" ? "Audit SEO, performanță și accesibilitate" : "SEO, performance and accessibility audit"}</text>
 ${Array.from({ length: 64 }, (_, i) => '<path fill="none" stroke="' + (i === 7 ? "#ffc68a" : "#55e4d4") + '" opacity=".65" d="M0 ' + (540 + i * 5) + " C650 750 850 " + (199 + i * 7) + " 1230 " + (330 + i * 5) + '"/>').join("")}</svg>`;
  await sharp(Buffer.from(card))
    .png()
    .toFile(dir + "/card-" + lang + ".png");
}
writeFileSync(dir + "/w.svg", emblem(7680));
if (process.env.WEBMETRY_BRAND_DIR) {
  mkdirSync(process.env.WEBMETRY_BRAND_DIR, { recursive: true });
  for (const size of [3840, 7680])
    await sharp(Buffer.from(emblem(size)))
      .png()
      .toFile(
        resolve(process.env.WEBMETRY_BRAND_DIR, "Webmetry-W-" + size + ".png"),
      );
}
console.log("Webmetry • RO/EN", files, topics.length * 2, "guides");
