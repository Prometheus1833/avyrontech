import {registerStudioSession,confirmFile} from "./studio-account";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { categoryPaths, publicStudioCategories, studioInDevelopment } from "../src/features/avyStudio/registry";
import { serviceExamples } from "../src/features/avyStudio/serviceExamples";

test("every service has a bilingual public page and a working primary destination in its initial HTML", async ({ request, page }) => {
  for (const category of publicStudioCategories) {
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
          destination: anchor !== "#studio-action" && !!anchor && !!document.getElementById(anchor.slice(1))?.querySelector("input, select, button, a"),
          linksResolve: [...header!.querySelectorAll<HTMLAnchorElement>("a[href^='#']")].every(link => document.querySelectorAll(link.hash).length === 1),
        };
      }, { html });
      expect(rendered, path).toEqual({ name: category[lang], example: serviceExamples[category.id][lang][0], canonical: "https://avyron.ro" + path, socialImage:expect.stringMatching(/^https:\/\/avyron\.ro\/images\/avy-studio\//), destination: true, linksResolve: true });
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
  test.skip(studioInDevelopment.has("pasaport-produs"), "Public product passport is in development");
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

test("a home record round trips through an editable backup and printable HTML", async ({page})=>{
  await registerStudioSession(page);
  await page.goto("/pasaport-locuinta");
  const editor=page.getByRole("region",{name:"Dosarul locuinței"});
  await editor.getByRole("button",{name:"Pornește de la un model"}).click();
  await expect(editor.getByLabel("Echipament și amplasare").first()).toHaveValue("Sistem de încălzire");
  await editor.getByLabel("Machetă pentru documentul imprimabil").selectOption("register");
  await editor.getByLabel("Titlul documentului").fill("Istoric apartament");
  await editor.getByLabel("Echipament și amplasare").first().fill("Centrală & boiler");

  await editor.getByRole("button",{name:"Adaugă · Instalație sau echipament"}).click();
  await editor.getByLabel("Echipament și amplasare").last().fill("Radiator");
  const backup=page.waitForEvent("download");
  await editor.getByRole("button",{name:"Salvează copia JSON"}).click();
  await confirmFile(page);
  const file=await (await backup).path();
  await page.reload();
  await expect(page.getByRole("link",{name:"Deschide Avy Cont"})).toBeVisible();
  await editor.getByLabel("Deschide o copie JSON").setInputFiles(file!);
  await expect(editor.getByLabel("Echipament și amplasare").last()).toHaveValue("Radiator");
  await expect(editor.getByLabel("Machetă pentru documentul imprimabil")).toHaveValue("register");
  const html=page.waitForEvent("download");
  await editor.getByRole("button",{name:"Descarcă documentul HTML"}).click();
  await confirmFile(page);
  expect(await readFile((await (await html).path())!,"utf8")).toContain("Centrală &amp; boiler");
});

test("menu preview and guest checkout use the same edited project", async ({ page }) => {
  await page.route("**/api/public/digital/offers/meniu-digital", route => route.fulfill({ json: {
    offer: { name: "Meniu", amount: 2100, terms: "", revision: "a".repeat(64), formats: ["html","txt"], assisted: false, whatsapp: false }
  }}));
  await page.route("**/api/public/digital/checkout", route => route.fulfill({ status: 409, json: {error:"offer_changed"} }));
  await page.route("**/api/auth/**", route => route.fulfill({status:401, json:{}}));
  await page.goto("/meniu-digital");
  await page.getByRole("button", {name:"Doar necesare"}).click();
  const editor = page.locator("#digital-designer");
  await editor.getByLabel("Pornește de la un șablon").selectOption({label:"Cafenea"});
  await editor.getByLabel("Numele localului").fill("Cafenea pe lac");
  await expect(editor.getByRole("complementary")).toContainText("Cafenea pe lac");
  const order = page.locator("#purchase-meniu-digital");
  await order.getByRole("checkbox").check();
  const request = page.waitForRequest(req => req.url().endsWith("/digital/checkout"));
  await order.getByRole("button", {name:/Plătește cu cardul/}).click();
  expect((await request).postDataJSON().fields).toEqual({ name:"Cafenea pe lac", lines:"Espresso · 12 RON\nFlat white · 18 RON\nCold brew · 20 RON" });
});

test("visitors can customise each digital product before an offer is available", async ({ page }) => {
  await page.route("**/api/**", route => route.fulfill({ json: {} }));
  for (const id of ["meniu-digital", "studio-produse", "evenimente-digitale"]) {
    const category = publicStudioCategories.find(category => category.id === id)!;
    await page.goto(categoryPaths(category).en);
    const editor = page.locator("#digital-designer");
    const templates = editor.getByLabel("Start from a template");
    await templates.selectOption("1");
    await expect(templates).toHaveValue("1");
    await editor.locator("input[name=name]").fill("North & South");
    await expect(templates.locator("option:checked")).toHaveText("Custom project");
    await expect(editor.getByRole("complementary").getByRole("heading")).toHaveText("North & South");
    await expect(page.locator("#purchase-" + id)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("packaging enquiry prepares the quantity and material in the visitor's email draft", async ({ page }) => {
  await page.goto("/ambalaje-personalizate");
  await page.locator("summary").filter({hasText: /^Solicită o ofertă$/}).click();
  await page.getByLabel("Tiraj estimat").fill("29");
  await expect(page.getByRole("link", {name:"Pregătește cererea prin e-mail"})).toHaveCount(0);
  await page.getByLabel("Tiraj estimat").fill("250");
  await page.getByLabel("Material, dimensiuni și termen").fill("Carton 300 g, 9 × 6 cm");
  const href = await page.getByRole("link", {name:"Pregătește cererea prin e-mail"}).getAttribute("href");
  const draft = new URL(href!);
  expect(draft.protocol + draft.pathname).toBe("mailto:contact@avyron.ro");
  expect(draft.searchParams.get("body")).toContain("250\nCarton 300 g, 9 × 6 cm");
});

test("print briefs expose the relevant format and run before opening an enquiry", async ({ page }) => {
  for (const [slug, format, minimum] of [
    ["carte-de-vizita", "90 × 50 mm", 100],
    ["materiale-publicitare", "105 × 148 mm", 50],
    ["meniu-digital", "210 × 297 mm", 25],
  ] as const) {
    await page.goto("/" + slug);
    const brief = page.locator("section").filter({has: page.locator("summary").filter({hasText: /^Solicită o ofertă$/})}).last();
    await expect(brief).toContainText(format);
    await expect(brief).toContainText("de la " + minimum + " de exemplare pe model");
    await expect(brief).toContainText("costul transportului");
  }
  await page.goto("/colantari-auto-design");
  await expect(page.getByText(/Indică localitatea pentru montaj/)).toBeVisible();
});

test("returning restores the filtered catalogue and focuses the service card", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Doar necesare" }).click();
  await page.getByRole("combobox", { name: "Domeniu" }).selectOption("brand");
  const search = page.getByRole("searchbox");
  await search.fill("ambalaje");
  const item = page.locator("#studio-card-ambalaje-personalizate");
  await item.click();
  await page.getByRole("link", { name: "Creează documentul" }).click();
  await page.getByRole("button", { name: "Înapoi", exact: true }).click();
  await expect(search).toHaveValue("ambalaje");
  await expect(page.getByRole("combobox", { name: "Domeniu" })).toHaveValue("brand");
  await expect(item).toBeFocused();
  await expect(item).toBeInViewport();
  await item.click();
  await page.goBack();
  await expect(item).toBeFocused();
});

test("returning to the home carousel restores its horizontal position", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#avy-studio");
  await page.getByRole("button", { name: "Doar necesare" }).click();
  const slide = page.getByRole("link", { name: "Configurează meniul · Meniu digital" });
  await slide.scrollIntoViewIfNeeded();
  await slide.click();
  await page.getByRole("button", { name: "Înapoi", exact: true }).click();
  await expect(slide).toBeFocused();
  await expect(slide).toBeInViewport();
  await expect.poll(() => page.locator("#studio-showcase").evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
});
