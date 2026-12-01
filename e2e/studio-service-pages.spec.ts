import {registerStudioSession,confirmFile} from "./studio-account";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { categoryPaths, studioCategories } from "../src/features/avyStudio/registry";
import { serviceExamples } from "../src/features/avyStudio/serviceExamples";

test("every service has a bilingual public page and a working primary destination in its initial HTML", async ({ request, page }) => {
  for (const category of studioCategories) {
    for (const lang of ["ro", "en"] as const) {
      const path = categoryPaths(category)[lang];
      // Vite preview serves directory indexes with a trailing slash.
      const response = await request.get(path + "/");
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      const rendered = await page.evaluate(({ html }) => {
        const document = new DOMParser().parseFromString(html, "text/html");
        const header = document.querySelector("main header");
        const anchor = header?.querySelector("a[href^='#']")?.getAttribute("href");
        return {
          name: header?.querySelector("h1")?.textContent,
          example: header?.querySelector("aside h2")?.textContent,
          canonical: document.querySelector("link[rel=canonical]")?.getAttribute("href"),
          socialImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
          destination: !!anchor && !!document.getElementById(anchor.slice(1)),
        };
      }, { html });
      expect(rendered, path).toEqual({ name: category[lang], example: serviceExamples[category.id][lang][0], canonical: "https://avyron.ro" + path, socialImage:expect.stringMatching(/^https:\/\/avyron\.ro\/images\/avy-studio\//), destination: true });
    }
  }
});

test("mobile project example can be edited and exported from the service page", async ({ page }) => {
  await registerStudioSession(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/ambalaje-personalizate");
  await page.getByRole("link", { name: "Pregătește fișa proiectului" }).click();
  await page.getByRole("button", { name: "Folosește exemplul de proiect" }).click();
  await expect(page.getByLabel("Produs și recipient")).toHaveValue("Etichetă pentru un borcan de miere");
  await page.getByLabel("Produs și recipient").fill("Miere de tei");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descarcă fișa (.txt)" }).click();
  await confirmFile(page);
  expect(await readFile((await (await download).path())!, "utf8")).toContain("Miere de tei");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a registered user can take an English product passport offline with their text intact", async ({ page }) => {
  await registerStudioSession(page);
  await page.goto("/en/studio/passport/product-passport");
  const downloadButton = page.getByRole("button", { name: "Download HTML passport" });
  await expect(downloadButton).toBeDisabled();
  await page.getByLabel("Product name (required)").fill("Cup <C-24>");
  await page.getByLabel("Origin", {exact:true}).fill("Brașov");
  const download = page.waitForEvent("download");
  await downloadButton.click();
  await confirmFile(page);
  const exported = await readFile((await (await download).path())!, "utf8");
  expect(exported).toContain('lang="en"');
  expect(exported).toContain("Cup &lt;C-24&gt;");
  expect(exported).toContain("Brașov");
});

test("a vehicle service log round trips through an editable backup and printable HTML", async ({page})=>{
  await registerStudioSession(page);
  await page.goto("/pasaport-auto");
  const editor=page.getByRole("region",{name:"Carnet de întreținere auto"});
  await editor.getByRole("button",{name:"Pornește de la un model"}).click();
  await expect(editor.getByLabel("Lucrare efectuată").first()).toHaveValue("Revizie periodică");
  await editor.getByLabel("Machetă pentru documentul imprimabil").selectOption("register");
  await editor.getByLabel("Titlul documentului").fill("Istoric mașină");
  await editor.getByLabel("Lucrare efectuată").first().fill("Ulei & filtre");

  await editor.getByRole("button",{name:"Adaugă · Intervenție"}).click();
  await editor.getByLabel("Lucrare efectuată").last().fill("Anvelope");
  const backup=page.waitForEvent("download");
  await editor.getByRole("button",{name:"Salvează copia JSON"}).click();
  await confirmFile(page);
  const file=await (await backup).path();
  await page.reload();
  await expect(page.getByRole("link",{name:"Deschide Avy Cont"})).toBeVisible();
  await editor.getByLabel("Deschide o copie JSON").setInputFiles(file!);
  await expect(editor.getByLabel("Lucrare efectuată").last()).toHaveValue("Anvelope");
  await expect(editor.getByLabel("Machetă pentru documentul imprimabil")).toHaveValue("register");
  const html=page.waitForEvent("download");
  await editor.getByRole("button",{name:"Descarcă documentul HTML"}).click();
  await confirmFile(page);
  expect(await readFile((await (await html).path())!,"utf8")).toContain("Ulei &amp; filtre");
});
