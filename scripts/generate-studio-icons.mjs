// Regenerate the per-service icons after changing the Studio registry or artwork.
import { build } from "esbuild";
import * as icons from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mkdir, writeFile } from "node:fs/promises";

const bundle = await build({
  stdin: {
    contents:
      'export {studioCategories} from "./src/features/avyStudio/registry";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "browser",
  format: "esm",
  write: false,
});
const { studioCategories } =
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
