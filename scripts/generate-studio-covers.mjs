// Service-specific social cards for public pages without a rendered export example.
import { build } from "esbuild";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";

const bundle = await build({
  stdin: { contents: `export {studioCategories} from "./src/features/avyStudio/registry";
    export {serviceExamples} from "./src/features/avyStudio/serviceExamples";
    export {isStudioExport} from "./src/shared/digitalExports";`, resolveDir: process.cwd() },
  bundle: true, format: "esm", write: false,
});
const { studioCategories, serviceExamples, isStudioExport } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const root = "public/images/avy-studio";
await mkdir(root + "/covers", { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: {width:1200,height:630} });
  for (const service of studioCategories) {
    if (isStudioExport(service.id) || service.id === "jurnal-calatorie") continue;
    const icon = await readFile(root + "/icons/" + service.id + ".svg", "utf8");
    for (const lang of ["ro","en"]) {
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;padding:58px 70px;background:#0b1725;color:#fff;font:30px system-ui}
        header{display:flex;align-items:center;gap:22px;font-size:23px;letter-spacing:3px}header>svg{width:70px;height:70px}
        h1{font-size:64px;line-height:1.04;letter-spacing:-2px;max-width:1020px;margin:52px 0 24px}p{border-top:1px solid #53687a;padding-top:24px;color:#c5d6e0;line-height:1.35}
      </style><header>${icon} AVY STUDIO</header><h1></h1><p></p>`);
      await page.evaluate(({title,example}) => {
        document.querySelector("h1").textContent=title;
        document.querySelector("p").textContent=example;
      }, {title:service[lang],example:serviceExamples[service.id][lang][0]});
      await page.screenshot({path:root + "/covers/" + service.id + "-" + lang + ".jpg",quality:80});
    }
  }
} finally {
  await browser.close();
}
