// Regenerate after changing a Studio sample or its renderer.
import { build } from "esbuild";
import * as icons from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const bundle = await build({
  stdin: {
    contents:
      'export {studioCategories} from "./src/features/avyStudio/registry"; export {exportGuides} from "./src/features/avyStudio/exportGuides"; export {generateDigitalFile} from "./src/shared/digitalExportFiles"; export {studioExports} from "./src/shared/digitalExports";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "browser",
  format: "esm",
  write: false,
});
const { studioCategories, exportGuides, generateDigitalFile, studioExports } =
  await import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].contents).toString("base64")
  );
const symbols = {
  "logo-profesional": "PenTool",
  "carte-de-vizita": "Contact",
  "ambalaje-personalizate": "Package",
  "materiale-publicitare": "Megaphone",
  "meniu-digital": "Utensils",
  "colantari-auto-design": "Truck",
  "studio-produse": "ShoppingBag",
  "identitate-documentara": "Signature",
  "pasaport-produs": "Tag",
  "pasaport-locuinta": "House",
  "pasaport-auto": "Car",
  "pasaport-lucrare": "HardHat",
  "identificare-animale": "PawPrint",
  "identificare-plante": "Sprout",
  "card-digital-urgenta": "HeartPulse",
  "arhiva-familiei": "Images",
  "carti-personalizate-copii": "BookOpen",
  "evenimente-digitale": "CalendarDays",
  "jurnal-calatorie": "Compass",
  "cadouri-digitale": "Gift",
  "pagini-comemorative": "Flower2",
  "monitorizare-expirari": "CalendarClock",
  "manager-rezervari": "CalendarCheck",
  "carduri-fidelitate": "Ticket",
  "obiecte-pierdute-gasite": "MapPin",
  "manager-fluxuri": "Workflow",
  "colectare-documente": "Files",
  "calculator-costuri": "Calculator",
  "teste-profesionale": "ClipboardCheck",
};
const colours = {
  brand: "#66499b",
  passport: "#1e6688",
  memories: "#99496e",
  business: "#276856",
};
const iconDir = "public/images/avy-studio/icons";
await mkdir(iconDir, { recursive: true });
for (const category of studioCategories) {
  const symbol = icons[symbols[category.id]];
  if (!symbol) throw Error("Missing symbol for " + category.id);
  const mark = renderToStaticMarkup(
    createElement(symbol, {
      x: 6,
      y: 6,
      width: 36,
      height: 36,
      color: "white",
      strokeWidth: 1.75,
    }),
  );
  await writeFile(
    iconDir + "/" + category.id + ".svg",
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="' +
      colours[category.division] +
      '"/>' +
      mark +
      "</svg>",
  );
}
const browser = await chromium.launch();
const dir = "public/images/avy-studio/examples";
await mkdir(dir, { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  for (const [key, guide] of Object.entries(exportGuides))
    for (const lang of ["ro", "en"]) {
      const data = guide.example(lang === "en");
      const format = studioExports[key].formats.includes("svg")
        ? "svg"
        : studioExports[key].formats.includes("html")
          ? "html"
          : "ics";
      const file = generateDigitalFile(
        key,
        format,
        data,
        "avy-demo-" + key,
        Date.UTC(2026, 0, 1),
        lang,
      );
      let visual = file.content;
      if (format === "html")
        visual = visual
          .replace(/^[\s\S]*?<\/title>/, "")
          .replace(/<style>[\s\S]*?<\/style>/, "")
          .replace(/<\/?(?:main|html|body)>/g, "");
      if (format === "ics")
        visual =
          '<span class="date">15</span><p>' +
          (lang === "en" ? "MAY 2027" : "MAI 2027") +
          "</p><h1>" +
          data.name +
          "</h1><p>" +
          data.location +
          "</p>";
      await page.setContent(
        `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;display:grid;place-items:center;background:radial-gradient(ellipse at 18% 0%,#506788 0%,transparent 55%),linear-gradient(115deg,#182032,#352d49);font:28px system-ui;color:#172135}.sheet{width:800px;min-height:290px;max-height:510px;padding:48px 58px;border-radius:12px;background:#fffdf9;box-shadow:0 25px 60px #10101a77}.svg{padding:0;display:grid;place-items:center;overflow:hidden}.sheet svg{width:100%;height:auto;max-height:450px}h1{font:56px Georgia,serif;margin:12px 0 24px}ul{padding:0;list-style:none}li{padding:14px 0;border-top:1px solid #d5cfc4}.date{font:100px Georgia;color:#664265}p{margin:5px 0}table{transform-origin:top left;transform:scale(2);margin-top:20px}footer{position:absolute;left:48px;bottom:25px;color:white;font:16px system-ui;letter-spacing:2px}</style><div class="sheet ${format === "svg" ? "svg" : ""}">${visual}</div><footer>AVYRON · AVY STUDIO</footer>`,
      );
      await page.screenshot({
        path: dir + "/" + key + "-" + lang + ".jpg",
        type: "jpeg",
        quality: 80,
      });
    }
} finally {
  await browser.close();
}
