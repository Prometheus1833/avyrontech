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
  entryNames: "app-[hash]",
  outdir: dir,
  metafile: true,
});
const files = Object.keys(assets.metafile.outputs).map((file) =>
  basename(file),
);
const ssr = resolve("node_modules/.webmetry/ssr.cjs");
await build({
  ...shared,
  platform: "node",
  entryPoints: ["src/features/webmetry/render.tsx"],
  outfile: ssr,
});
const { render } = createRequire(import.meta.url)(ssr);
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
}
writeFileSync(
  dir + "/card.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"><rect width="1200" height="630" fill="#061019"/><text x="90" y="200" fill="#fff" font-size="108" font-family="sans-serif">Webmetry</text><text x="96" y="263" fill="#70ffdb" font-size="32" font-family="sans-serif">by AVYRON</text>${Array.from({ length: 44 }, (_, i) => '<path fill="none" stroke="' + (i === 7 ? "#ffc68a" : "#55e4d4") + '" d="M0 ' + (400 + i * 5) + " C450 780 820 " + i * 5 + " 1200 " + (260 + i * 8) + '"/>').join("")}</svg>`,
);
console.log("Webmetry • RO/EN", files);
