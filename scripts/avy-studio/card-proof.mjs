// Staff prepress, local only. Read the approved CardDesigner fields from stdin.
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createServer } from "vite";
import { chromium } from "playwright";

const [profile, output] = process.argv.slice(2);
if (!profile || !output)
  throw new Error(
    "Usage: node scripts/avy-studio/card-proof.mjs output-profile.icc proof.pdf < fields.json",
  );
let input = "";
for await (const chunk of process.stdin) {
  input += chunk;
  if (Buffer.byteLength(input) > 32768)
    throw new Error("Input exceeds the card field limit");
}
const fields = JSON.parse(input);
const dir = await mkdtemp(join(tmpdir(), "avy-prepress-"));
let server, browser;
try {
  server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true, entries: [] },
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "error",
  });
  const { generateDigitalFile } = await server.ssrLoadModule(
    "/src/shared/digitalExportFiles.ts",
  );
  const { cardGeometry, validCardOption } = await server.ssrLoadModule("/src/shared/cardTemplates.ts");
  if (["size", "orientation"].some(key => fields[key] !== undefined && !validCardOption(key,fields[key])))
    throw new Error("Unrecognised trim size or orientation");
  const {w,h,bleed,stacked} = cardGeometry({...fields,bleed:"3"});
  const viewport = {width:(w+2*bleed)*1.5,height:(h+2*bleed)*1.5};
  browser = await chromium.launch();
  const page = await browser.newPage({viewport,deviceScaleFactor:1});
  await page.route("**/*", (route) => route.abort());
  for (const [side, format] of [
    ["front", "svg"],
    ["back", "back.svg"],
  ]) {
    const file = generateDigitalFile(
      "carte-de-vizita",
      format,
      { ...fields, bleed: "3" },
      "proof",
      0,
      "ro",
    );
    await page.setContent(
      `<style>*{margin:0}body>svg{display:block;width:${viewport.width}px;height:${viewport.height}px}</style>` +
        file.content,
    );
    await page.evaluate(({w,h,stacked}) => {
      const svg = document.querySelector("body > svg");
      // 10 SVG units per mm. Keep a 5 mm trim inset on the production proof.
      const qr = svg.querySelector(
        ':scope > svg[shape-rendering="crispEdges"]',
      );
      const qrWidth = qr ? Number(qr.getAttribute("width")) : 0;
      if (qr && !stacked) qr.setAttribute("x", String(w - 50 - qrWidth));
      if (qr && stacked) qr.setAttribute("y", String(h - 50 - qrWidth));
      for (const text of svg.querySelectorAll("text")) {
        if (text.parentElement.tagName.toLowerCase() === "g") text.setAttribute("x", "52");
        const box = text.getBBox(),
          bound = qr && !stacked ? Number(qr.getAttribute("x")) - 12 : w - 50;
        if (
          box.x < 50 ||
          box.y < 50 ||
          box.x + box.width > bound ||
          box.y + box.height > (qr && stacked ? Number(qr.getAttribute("y"))-12 : h-50)
        )
          throw new Error(
            "Text outside the safe area. Shorten the line or revise the layout.",
          );
      }
    },{w,h,stacked});
    await page.screenshot({ path: join(dir, side + ".png") });
  }
  const vcf = generateDigitalFile(
    "carte-de-vizita",
    "vcf",
    fields,
    "proof",
    0,
    "ro",
  ).content;
  const qrPayload = fields.qrMode === "on" && fields.qrUrl ? new URL(fields.qrUrl).href : vcf;
  const expectedQr = createHash("sha256").update(qrPayload).digest("hex");
  const renderer = fileURLToPath(new URL("card-proof.py", import.meta.url));
  const result = spawnSync(
    process.env.AVY_PREPRESS_PYTHON || "python3",
    [
      renderer,
      join(dir, "front.png"),
      join(dir, "back.png"),
      resolve(profile),
      resolve(output),
      "--trim", String(w/10), String(h/10),
      "--assume-srgb",
      ...(fields.qrMode === "off" ? [] : ["--qr-sha256", expectedQr]),
    ],
    { stdio: "inherit" },
  );
  if (result.status !== 0) throw new Error("CMYK proof generation failed");
} finally {
  try {
    await browser?.close();
  } finally {
    try {
      await server?.close();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
