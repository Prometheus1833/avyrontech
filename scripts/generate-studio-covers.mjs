// Service-specific social cards. Use the same titles and photographs as the public catalogue.
import { build } from "esbuild";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";

const bundle = await build({
  stdin: { contents: `export {publicStudioCategories} from "./src/features/avyStudio/registry";
    export {studioSearchCopy} from "./src/features/avyStudio/searchCopy";
    export {serviceImage} from "./src/features/avyStudio/serviceImage";`, resolveDir: process.cwd() },
  bundle: true, format: "esm", write: false,
});
const { publicStudioCategories, studioSearchCopy, serviceImage } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const root = "public/images/avy-studio/covers";
await mkdir(root, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: {width:1200,height:630} });
  for (const service of publicStudioCategories) {
    const photo = await readFile("public" + serviceImage(service.id, service.id === "card-digital-urgenta"));
    for (const lang of ["ro","en"]) {
      const [heading] = studioSearchCopy[service.id][lang];
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0b1725;color:#fff;font:30px system-ui}
        img{position:absolute;right:0;width:740px;height:630px;object-fit:cover}main{position:relative;width:100%;height:100%;background:linear-gradient(90deg,#0b1725 32%,rgba(11,23,37,.9) 43%,transparent 73%);display:flex;flex-direction:column;justify-content:center;padding:64px}
        p{font-size:28px;letter-spacing:1px;color:#c5d6e0;margin:0}h1{font-size:62px;line-height:1.04;letter-spacing:-2px;max-width:590px;margin:36px 0 0;text-wrap:balance}
      </style><img alt=""><main><p>AVY Studio</p><h1></h1></main>`);
      await page.evaluate(async ({title,src}) => {
        document.querySelector("h1").textContent=title;
        const image=document.querySelector("img");
        image.src=src;
        await image.decode();
      }, {title:heading,src:"data:image/webp;base64," + photo.toString("base64")});
      await page.screenshot({path:root + "/" + service.id + "-" + lang + ".jpg",quality:77});
    }
  }
} finally {
  await browser.close();
}
