import {prepareStudioContact,registerStudioSession,confirmFile} from "./studio-account";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { categoryPaths, publicStudioCategories, studioInDevelopment } from "../src/features/avyStudio/registry";
import { searchExcludedPaths } from "../src/seo/searchSelection";
import { studioSearchCopy } from "../src/features/avyStudio/searchCopy";

test("every service has a bilingual public page and a working primary destination in its initial HTML", async ({ request, page }) => {
  const descriptions = new Set<string>();
  const titles = new Set<string>();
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
          mainHeadings: document.querySelectorAll("main h1").length,
          action: header?.querySelector("a[href^='#']")?.textContent?.trim(),
          alternates: ["ro", "en"].map(lang => document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`)?.getAttribute("href")),
          genericNavOffer: !!document.querySelector("header a[title][href$='#cta']"),
          example: header?.querySelector("aside h2")?.textContent,
          title: document.title,
          noindex: /\bnoindex\b/.test(document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? ""),
          description: document.querySelector('meta[name="description"]')?.getAttribute("content"),
          answer: document.querySelector("#studio-answer")?.textContent,
          canonical: document.querySelector("link[rel=canonical]")?.getAttribute("href"),
          socialImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
          destination: document.querySelector("#logo-request form") !== null || anchor !== "#studio-action" && !!anchor && !!document.getElementById(anchor.slice(1))?.querySelector("input, select, button, a"),
          linksResolve: [...header!.querySelectorAll<HTMLAnchorElement>("a[href^='#']")].every(link => document.querySelectorAll(link.hash).length === 1),
        };
      }, { html });
      const [title, description, action, question] = studioSearchCopy[category.id][lang];
      expect(descriptions.has(description) || titles.has(rendered.title), path).toBe(false);
      descriptions.add(description);
      titles.add(rendered.title);
      const noindex = searchExcludedPaths.has(path);
      expect(rendered, path).toEqual({
        name: title,
        mainHeadings: 1,
        action: category.id === "logo-profesional" ? undefined : category.id === "card-digital-urgenta"
          ? (lang === "ro" ? "Configurează Smart Card" : "Set up your smart card") : action,
        noindex,
        alternates: noindex ? [undefined, undefined] : Object.values(categoryPaths(category)).map(route => "https://avyron.ro" + route),
        title: category.id === "pasaport-locuinta" || category.id === "identificare-animale"
          ? expect.stringMatching(/^Passport (?:Home|Pet) – .+ \| AVY Studio$/) : title + " | AVY Studio",
        description,
        answer: question,
        example: undefined,
        genericNavOffer: false,
        canonical: "https://avyron.ro" + path,
        socialImage: expect.stringMatching(/^https:\/\/avyron\.ro\/images\/avy-studio\//),
        destination: true,
        linksResolve: true,
      });
    }
  }
});

test("packaging quote reviews the selected material and submits it once to the lead pipeline", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await prepareStudioContact(page);
  let submissions = 0;
  await page.route("**/api/public/digital/offers/service-studio-assisted-ambalaje-personalizate", route => route.fulfill({ json: {
    offer: { name: "Personalizare etichetă", amount: 8000, terms: "", revision: "a".repeat(64), formats: ["svg"], assisted: true, whatsapp: false }
  }}));
  await page.route("**/api/public/digital/checkout", route => route.fulfill({ status: 409, json: { error: "offer_changed" } }));
  await page.route("**/api/contact/demo", async route => {
    submissions++;
    const body = route.request().postData() ?? "";
    expect(body).toContain("studio-quote-ambalaje-personalizate");
    expect(body).toContain("Miere de tei");
    expect(body).toContain("playwright-quote");
    await route.fulfill({ status: 502, json: { saved: true, delivered: false, leadId: "quote-test" } });
  });
  await page.goto("/ambalaje-personalizate");
  await page.getByRole("button", { name: "Doar necesare" }).click();
  await page.getByRole("link", { name: "Alege ambalajul produsului" }).click();
  const configurator = page.locator("#studio-quote");
  await configurator.getByLabel("Ce pregătim?").selectOption({ label: "Etichetă" });
  await configurator.getByLabel("Produsul și recipientul").fill("Miere de tei");
  await configurator.getByLabel("Dimensiuni în mm").fill("70 × 45");
  await configurator.getByRole("combobox", { name: "Material", exact: true }).selectOption({ label: "Hârtie" });
  await configurator.getByLabel(/Tiraj estimat/).fill("29");
  await configurator.getByRole("button", { name: "Vezi ce trimiți" }).click();
  await expect(configurator.getByLabel("Companie sau proiect")).toHaveCount(0);
  await configurator.getByLabel(/Tiraj estimat/).fill("250");
  await configurator.getByRole("button", { name: "Vezi ce trimiți" }).click();
  await expect(configurator.getByRole("complementary")).toContainText("Hârtie");
  const purchase = configurator.locator("#purchase-service-studio-assisted-ambalaje-personalizate");
  await expect(purchase.getByRole("heading")).toHaveText("Comandă personalizarea");
  await expect(purchase.locator("textarea")).toHaveCount(0);
  await purchase.getByRole("checkbox").check();
  const checkout = page.waitForRequest(request => request.url().endsWith("/digital/checkout"));
  await purchase.getByRole("button", { name: /Plătește cu cardul/ }).click();
  expect((await checkout).postDataJSON().fields.brief).toContain("Miere de tei");

  await configurator.getByLabel("Nume", { exact: true }).fill("Ana Test");
  await configurator.getByLabel("Companie sau proiect").fill("Atelier Test");
  await configurator.getByLabel("E-mail").fill("ana@example.test");
  await configurator.getByLabel("Telefon").fill("+40700000000");
  await configurator.getByRole("button", { name: "Cere oferta" }).click();
  await expect(configurator.getByRole("status")).toContainText("quote-test");
  expect(submissions).toBe(1);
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
  await editor.getByRole("button",{name:"Adaugă rubricile"}).click();
  await expect(editor.getByLabel("Echipament și amplasare").first()).toHaveValue("Sistem de încălzire");
  await editor.getByLabel("Machetă pentru documentul imprimabil").selectOption("register");
  await editor.getByLabel("Numele dosarului").fill("Istoric apartament");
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
  await editor.getByRole("button",{name:"Descarcă dosarul pentru tipărire"}).click();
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
  await editor.getByRole("button",{name:"Elimină 3",exact:true}).click();
  await editor.getByRole("button",{name:"Elimină 2",exact:true}).click();
  await editor.getByLabel("Poziție 1", {exact:true}).fill("Espresso");
  await editor.getByLabel("Titlul meniului").fill("Cafenea pe lac");
  await editor.getByLabel("Stilul paginii").selectOption("botanical");
  await editor.getByLabel("Preț 1", { exact: true }).fill("13 RON");
  await expect(editor.getByRole("complementary")).toContainText("Cafenea pe lac");
  await expect(editor.getByRole("complementary")).toContainText("13 RON");
  await editor.getByLabel("Titlu pagină sau secțiune").fill("Cafea");
  await editor.getByText("Descriere, porție și alergeni", { exact: true }).click();
  await editor.getByLabel("Descriere", { exact: true }).fill("Amestec arabica");
  await editor.getByLabel("Porție / durată", { exact: true }).fill("30 ml");
  await editor.getByLabel("Alergeni declarați", { exact: true }).fill("Lapte");
  await editor.getByRole("button", { name: "Adaugă o pagină", exact: true }).click();
  await editor.getByLabel("Titlu pagină sau secțiune").fill("Desert");
  await editor.getByLabel("Poziție 1", { exact: true }).fill("Tartă");
  await editor.getByLabel("Preț 1", { exact: true }).fill("22 RON");
  await editor.getByRole("checkbox", { name: "Adaugă copertă față" }).check();
  await editor.getByRole("checkbox", { name: "Adaugă copertă verso" }).check();
  await editor.getByLabel("Titlu copertă", { exact: true }).fill("Meniu pe lac");
  await editor.getByLabel("Text copertă verso", { exact: true }).fill("În fiecare zi de la 9");
  const preview = editor.locator("#menu-preview");
  await preview.getByRole("combobox", { name: "Pagina", exact: true }).selectOption({ label: "Pagină de conținut 2" });
  await expect(preview.locator(".menu-face img")).toHaveAccessibleName(/Pagină de conținut 2/);
  const previewSrc = await preview.locator(".menu-face img").getAttribute("src");
  expect(decodeURIComponent(previewSrc || "")).toContain("Desert");
  await preview.getByRole("combobox", { name: "Pagina", exact: true }).selectOption({ label: "Copertă verso" });
  await expect(preview.locator(".menu-stage")).toHaveAttribute("data-menu-page", "back");
  const order = page.locator("#purchase-meniu-digital");
  await order.getByRole("checkbox").check();
  const request = page.waitForRequest(req => req.url().endsWith("/digital/checkout"));
  await order.getByRole("button", {name:/Plătește cu cardul/}).click();
  const payload = (await request).postDataJSON().fields;
  expect(payload).toMatchObject({ name:"Cafenea pe lac", lines:"Espresso · 13 RON\nTartă · 22 RON", layout:"botanical",menuFormat:"sheet",menuActivity:"dining",menuModel:"0" });
  expect(JSON.parse(payload.menuComposition)).toMatchObject({
    front:true, back:true, coverTitle:"Meniu pe lac", backText:"În fiecare zi de la 9",
    pages:[
      { title:"Cafea", items:[{ name:"Espresso", price:"13 RON", description:"Amestec arabica", portion:"30 ml", allergens:"Lapte" }] },
      { title:"Desert", items:[{ name:"Tartă", price:"22 RON" }] },
    ],
  });
});

test("visitors can customise each digital product before an offer is available", async ({ page }) => {
  await page.route("**/api/**", route => route.fulfill({ json: {} }));
  for (const id of ["meniu-digital", "studio-produse", "evenimente-digitale"]) {
    const category = publicStudioCategories.find(category => category.id === id)!;
    await page.goto(categoryPaths(category).en);
    const editor = page.locator("#digital-designer");
    await expect(editor.locator("input[name=name]")).toHaveValue(id === "meniu-digital" ? "Sunday brunch" : "");
    await editor.locator("input[name=name]").fill("North & South");
    await expect(editor.getByRole("complementary").getByRole("heading")).toHaveText("North & South");
    await expect(page.locator("#purchase-" + id)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("print briefs expose the relevant format and run before opening an enquiry", async ({ page }) => {
  for (const [slug, format, minimum] of [
    ["carte-de-vizita", "90 × 50 mm", 100],
    ["meniu-digital", "210 × 297 mm", 25],
  ] as const) {
    await page.goto("/" + slug);
    const brief = page.locator("section").filter({has: page.locator("summary").filter({hasText: /^Solicită o ofertă$/})}).last();
    await expect(brief).toContainText(format);
    await expect(brief).toContainText("de la " + minimum + " de exemplare pe model");
    await expect(brief).toContainText("termenul de livrare de la aprobarea probei");
  }
  await page.goto("/colantari-auto-design");
  await expect(page.getByLabel("Localitatea pentru măsurători și montaj")).toBeVisible();
});

test("returning restores the open category and focuses the service link", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Doar necesare" }).click();
  const category = page.getByRole("article", { name: "Design și identitate vizuală" });
  await category.getByRole("button", { expanded: false }).click();
  const item = page.locator("#studio-card-ambalaje-personalizate");
  await item.click();
  await page.getByRole("link", { name: "Alege ambalajul produsului" }).click();
  await page.getByRole("button", { name: "Înapoi", exact: true }).click();
  await expect(category.getByRole("button", { expanded: true })).toBeVisible();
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

test("staff use the same Studio inventory for public offers and development services", async ({ page }) => {
  const { staffFixture } = await import("./staff-fixtures");
  await staffFixture(page);
  await page.route("**/api/public/digital/offers/carte-de-vizita", route => route.fulfill({ json:{offer:null} }));
  await page.goto("/profil?tab=studio-pending");
  const registry = page.getByRole("region", {name:"Catalog AVY Studio", exact:true});
  await registry.getByLabel("Caută un serviciu").fill("carte de vizita");
  await registry.getByRole("button", {name:"Verifică oferta"}).click();
  await expect(registry.getByRole("status")).toHaveText("Fără ofertă publică de plată");
  await registry.getByLabel("Caută un serviciu").fill("calculator");
  await expect(registry.getByText("În dezvoltare", {exact:true})).toBeVisible();
  await expect(registry.getByRole("link")).toHaveCount(0);
  await expect(registry.getByRole("button", {name:"Deschide configuratorul intern"})).toHaveCount(0);
});

test("loyalty totals follow the customer's card codes and signed entries", async ({page}) => {
  await page.goto("/carduri-fidelitate");
  const editor = page.locator("#service-editor");
  await editor.getByLabel("Codul cardului").fill("AVY-44");
  await editor.getByLabel("Puncte acordate sau utilizate").fill("35");
  await editor.getByRole("button",{name:"Adaugă · Operațiune"}).click();
  await editor.getByLabel("Codul cardului").last().fill("AVY-44");
  await editor.getByLabel("Puncte acordate sau utilizate").last().fill("-12");
  await expect(editor.getByRole("region",{name:"Solduri pe card"})).toContainText("23 puncte");
  await editor.getByLabel("Puncte acordate sau utilizate").last().fill("de verificat");
  await expect(editor.getByRole("region",{name:"Solduri pe card"})).not.toContainText("23 puncte");
});

test("an album page keeps its own photo in the offline edition",async({page})=>{
  await registerStudioSession(page);
  await page.goto("/cadouri-digitale");
  const editor=page.locator("#service-editor");
  await editor.getByRole("textbox").first().fill("Cadoul nostru");
  await editor.getByLabel("Titlul dedicației",{exact:false}).fill("Fotografie de familie");
  const pixels=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=64; canvas.height=64;
    const context=canvas.getContext("2d")!;
    context.fillStyle="#315767"; context.fillRect(0,0,64,64);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await editor.getByLabel("Fotografie pentru această pagină").setInputFiles({name:"familie.png",mimeType:"image/png",buffer:Buffer.from(pixels,"base64")});
  await expect(editor.getByRole("img",{name:"Fotografie de familie"})).toHaveAttribute("src",/^data:image\/jpeg;base64,/);
  const event=page.waitForEvent("download");
  await editor.getByRole("button",{name:"Descarcă albumul pentru browser"}).click();
  await confirmFile(page);
  const html=await readFile((await (await event).path())!,"utf8");
  expect(html).toContain('src="data:image/jpeg;base64,');
  expect(html).not.toContain("familie.png");
});

test("assessments recalculate the score when questions are moved and removed",async({page})=>{
  await page.goto("/teste-profesionale");
  const form=page.locator("#studio-quote");
  await form.getByLabel("Întrebare 1",{exact:true}).fill("Când se aprobă documentul?");
  await form.getByLabel("Punctaj maxim 1",{exact:true}).fill("25");
  await form.getByRole("button",{name:"Adaugă o întrebare"}).click();
  await form.getByLabel("Întrebare 2",{exact:true}).fill("Cine semnează?");
  await form.getByLabel("Punctaj maxim 2",{exact:true}).fill("10");
  await expect(form.locator("output")).toContainText("35");
  await form.getByRole("button",{name:"Mută mai sus · 2"}).click();
  await expect(form.getByLabel("Întrebare 1",{exact:true})).toHaveValue("Cine semnează?");
  await form.getByRole("button",{name:"Elimină · 2"}).click();
  await expect(form.locator("output")).toContainText("10");
});

test("keeps the prerendered card configurator visible while the Studio module downloads",async({page})=>{
  let release!:()=>void;
  const gate = new Promise<void>(resolve=>{release=resolve;});
  let intercepted!:()=>void;
  const requested = new Promise<void>(resolve=>{intercepted=resolve;});
  await page.route(/\/assets\/Studio-[\w-]+\.js$/,async route=>{
    intercepted();
    await gate;
    await route.continue();
  });
  const navigation=page.goto("/carte-de-vizita/",{waitUntil:"commit"});
  try {
    await navigation;
    await requested;
    await expect(page.locator("#card-designer")).toBeVisible();
    await expect(page.locator("#card-designer").getByLabel("Nume",{exact:true})).toBeDisabled();
    await expect(page.getByText("Se încarcă pagina…",{exact:true})).toHaveCount(0);
    await expect(page.locator('link[rel="modulepreload"][href*="/Studio-"]')).toHaveCount(1);
  } finally {release();}
  const card=page.locator("#card-designer");
  await card.getByLabel("Nume",{exact:true}).fill("Card personal");
  await expect(card.locator("svg text").filter({hasText:"Card personal"}).first()).toBeVisible();
});

test("menu models, physical formats, rotation and QR follow the edited menu", async ({page})=>{
  await page.route("**/api/**",route=>route.fulfill({json:{}}));
  await page.goto("/meniu-digital",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:"Doar necesare"}).click();
  const editor=page.locator("#digital-designer");
  for (const activity of ["dining","beauty","stay","experiences"]) {
    await editor.getByRole("combobox",{name:"Activitate",exact:true}).selectOption(activity);
    const models=editor.getByRole("combobox",{name:"Model",exact:true});
    await expect(models.locator("option")).toHaveCount(6);
    await models.selectOption("2");
    await expect(editor.getByLabel("Poziție 3",{exact:true})).not.toHaveValue("");
  }
  await editor.getByLabel("Titlul meniului",{exact:true}).fill("Atelier de weekend");
  await editor.getByRole("checkbox",{name:"Adaugă un cod QR"}).check();
  await editor.getByLabel("Ce să afișeze la scanare?").fill("https://example.test/atelier");
  for (const format of ["stand","banner","sheet","book"]) {
    await editor.getByLabel("Format de prezentare").selectOption(format);
    await expect(editor.locator(".menu-stage")).toHaveAttribute("data-format",format);
  }
  const rotation=editor.getByRole("slider");
  await expect(editor.locator(".menu-stage")).toHaveAttribute("data-menu-side", "front");
  await expect(editor.locator(".menu-face")).toHaveCSS("visibility", "visible");
  await expect(editor.locator(".menu-back")).toHaveCSS("visibility", "hidden");
  await rotation.focus();
  await rotation.press("End");
  await expect(rotation).toHaveValue("180");
  await expect(editor.locator(".menu-back")).toHaveCSS("visibility", "visible");
  await rotation.press("Home");
  await expect(rotation).toHaveValue("-180");
  await rotation.click();
  await editor.locator(".menu-stage").screenshot({path:test.info().outputPath("menu-preview.png")});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
