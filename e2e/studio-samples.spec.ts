import {registerStudioSession,confirmFile,prepareStudioContact} from "./studio-account";
import { test, expect } from "@playwright/test";
import { studioInDevelopment } from "../src/features/avyStudio/registry";
import { readFile } from "node:fs/promises";
test("exports two renewal reminders with a registered account", async ({page}) => {
  test.skip(studioInDevelopment.has("monitorizare-expirari"), "Public expiry tracker is in development");
  await registerStudioSession(page);
  await page.goto("/monitorizare-expirari");
  for (const [title, date] of [
    ["Contract", "2028-04-04"],
    ["Garanție", "2027-01-02"],
  ]) {
    await page.getByLabel("Document sau contract").fill(title);
    await page.getByLabel("Data expirării").fill(date);
    await page.getByRole("button", { name: "Adaugă termenul" }).click();
  }
  const calendar = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descarcă termenele/ }).click();
  await confirmFile(page);
  const file = await readFile((await (await calendar).path())!, "utf8");
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(file.indexOf("SUMMARY:Garanție")).toBeLessThan(
    file.indexOf("SUMMARY:Contract"),
  );
  expect(file.match(/TRIGGER:-P7D/g)).toHaveLength(2);
  await page.getByText("Salvează sau redeschide lista").click();
  const backup = page.waitForEvent("download");
  await page.getByRole("button", { name: "Salvează copia JSON" }).click();
  await confirmFile(page);
  const archived = await (await backup).path();
  await page.reload();
  await expect(page.getByRole("link",{name:"Deschide Avy Cont"})).toBeVisible();
  await page.getByText("Salvează sau redeschide lista").click();
  await page.getByLabel("Deschide copia JSON").setInputFiles(archived!);
  await expect(
    page.getByRole("button", { name: "Elimină Contract" }),
  ).toHaveCount(1);
  await page.getByLabel("Deschide copia JSON").setInputFiles(archived!);
  await expect(
    page.getByRole("button", { name: "Elimină Contract" }),
  ).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("keeps a visitor's prepared file while they sign in", async ({page}) => {
  await page.route("**/api/auth/**", route => route.fulfill({status:401,json:{}}));
  await page.goto("/card-digital?format=emergency");
  const editor = page.locator("#service-editor");
  await editor.getByLabel("Titlul cardului").fill("Familie");
  await editor.getByLabel("Nume și relație").fill("Contact personal");
  await editor.getByLabel("Telefon").fill("+40711111222");
  await editor.getByRole("button", { name: "Descarcă VCF" }).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("link",{name:"Creează cont"})).toHaveAttribute("href","/auth?tab=register");
  await confirmFile(page);
  await expect(dialog.getByRole("status")).toContainText("Autentifică-te");
  await registerStudioSession(page);
  const download=page.waitForEvent("download");
  await confirmFile(page);
  expect(await readFile((await (await download).path())!,"utf8")).toContain("FN:Contact personal");
});

test("the card designer carries the print selection to the production enquiry and checkout", async ({ page }) => {
  await page.route("**/api/**", route => route.fulfill({ json: { data: [], total: 0 } }));
  await registerStudioSession(page);
  await page.route("**/api/public/digital/offers/carte-de-vizita", route => route.fulfill({ json: {
    offer: { revision: "a".repeat(64), name: "Card", assisted: false, whatsapp: false, amount: 1000, formats: ["svg", "html", "vcf"], terms: "" }
  }}));
  await page.route("**/api/public/digital/checkout", route => route.fulfill({ status: 409, json: { error: "offer_changed" } }));
  await prepareStudioContact(page);
  await page.goto("/carte-de-vizita", {waitUntil:"domcontentloaded"});
  await page.getByRole("button", { name: "Doar necesare" }).click();
  const designer = page.locator("#card-designer");
  await designer.getByLabel("Șablon grafic").selectOption("brass");
  await designer.getByLabel("Dimensiune finită").selectOption("compact");
  await designer.getByLabel("Orientare").selectOption("portrait");
  await designer.getByRole("checkbox", { name: /3 mm/ }).check();
  await designer.getByRole("checkbox", { name: "Adaugă un cod QR" }).check();
  await designer.getByLabel("Link către site sau profil social").fill("https://example.test/atelier");
  await designer.getByLabel("Nume", { exact: true }).fill("Ana Test");
  await designer.getByLabel("Companie").fill("Test Studio");
  await designer.getByLabel("E-mail profesional").fill("ana@example.test");
  await designer.getByLabel("Telefon").fill("+40712345678");
  await expect(page.locator("#export-sample")).toHaveCount(0);
  const production = page.locator("[data-studio-delivery=enquiry]");
  await expect(production).toContainText("55 × 85 mm");
  await production.getByText("Solicită o ofertă", {exact:true}).click();
  await production.getByLabel("Suprafața cartonului").selectOption("uncoated");
  await production.getByLabel("Localitate și cod poștal").fill("Iași 700001");
  await production.getByRole("button",{name:"Verifică cererea de tipar"}).click();
  await expect(production).toContainText("55 × 85 mm");
  await expect(production).toContainText("Necretată, pentru scris");
  await production.getByLabel("Nume",{exact:true}).fill("Client tipar");
  await production.getByLabel("E-mail",{exact:true}).fill("contact@example.test");
  await page.route("**/api/contact/demo", async route => {
    const data = await route.request().postDataBuffer();
    expect(data?.toString()).toContain("studio-print-carte-de-vizita");
    expect(data?.toString()).not.toContain("ana@example.test");
    await route.fulfill({json:{ok:true,saved:true,leadId:"ref-tipar",delivered:true}});
  });
  await production.getByRole("button",{name:"Cere oferta"}).click();
  await expect(production.getByRole("status")).toContainText("ref-tipar");
  await page.getByLabel(/Am verificat comanda/).check();
  const request = page.waitForRequest(req => req.url().endsWith("/digital/checkout"));
  await page.getByRole("button", { name: /Plătește cu cardul/ }).click();
  expect((await request).postDataJSON().fields).toEqual({ name: "Ana Test", company: "Test Studio", email: "ana@example.test", phone: "+40712345678", template: "brass", size: "compact", orientation: "portrait", bleed: "3", qrMode: "on", qrUrl: "https://example.test/atelier" });
});

test("Smart Card shows a phone profile and a dynamic contact QR without print settings", async ({ page }) => {
  await page.goto("/carte-de-vizita?format=smart");
  await expect(page).toHaveURL(/\/card-digital$/);
  const designer = page.locator("#card-designer");
  await expect(designer.getByRole("heading")).toHaveText("Configurează profilul Smart Card");
  await expect(designer.getByLabel("Dimensiune finită")).toHaveCount(0);
  const qr = designer.getByRole("img", { name: "Cod QR pentru contact" }).locator("path");
  await expect(qr).toHaveCount(0);
  await designer.getByLabel("Telefon").fill("+40711111222");
  await designer.getByLabel("Nume", { exact: true }).fill("Ana Test");
  await expect(qr).toHaveAttribute("d", /^M/);
  const original = await qr.getAttribute("d");
  await designer.getByLabel("Telefon").fill("+40733333444");
  await expect(qr).not.toHaveAttribute("d", original!);
});

test("Passport shows its three services and Digital Card preserves both configurations and exports emergency contacts", async ({ page }) => {
  await registerStudioSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await expect(page.getByRole("link", { name: "Deschide Avy Cont" })).toBeVisible();
  await page.getByRole("button", { name: "Doar necesare" }).click();
  const catalogue = page.locator("section[aria-labelledby=studio-categories]");
  const passport = catalogue.locator("article[aria-labelledby=studio-division-passport]");
  await expect(passport.getByRole("link")).toHaveText(["Card Digital", "Passport Home", "Passport Pet"]);
  await expect(catalogue.getByRole("link", { name: /pașaport.*lucrăr/i })).toHaveCount(0);
  await passport.getByRole("link", { name: "Card Digital", exact: true }).click();
  const card = page.locator("#card-designer");
  await card.getByLabel("Nume", { exact: true }).fill("Ana Test");
  await page.getByRole("button", { name: "Card de urgență", exact: true }).click();
  await expect(page).toHaveURL(/\/card-digital\?format=emergency$/);
  const editor = page.locator("#service-editor");
  await editor.getByLabel("Rubrici pentru acest dosar").selectOption({ label: "Un singur contact" });
  await editor.getByRole("button", { name: "Adaugă rubricile" }).click();
  const vcf = editor.getByRole("button", { name: "Descarcă VCF" });
  await expect(vcf).toBeDisabled();
  await editor.getByLabel("Telefon").fill("+40712345678");
  await expect(vcf).toBeEnabled();
  await page.getByRole("button", { name: "Smart Card", exact: true }).click();
  await expect(card.getByLabel("Nume", { exact: true })).toHaveValue("Ana Test");
  await page.getByRole("button", { name: "Card de urgență", exact: true }).click();
  await expect(editor.getByLabel("Telefon")).toHaveValue("+40712345678");
  const download = page.waitForEvent("download");
  await vcf.click();
  await confirmFile(page);
  expect(await readFile((await (await download).path())!, "utf8")).toContain("TEL:+40712345678");
});

test("Passport Home and Passport Pet load outlines specific to their purpose", async ({ page }) => {
  for (const [path, name, model, entry] of [
    ["/pasaport-locuinta", "Passport Home", "Predarea locuinței", "Instalații și revizii"],
    ["/identificare-animale", "Passport Pet", "Persoana care îl îngrijește", "Animalul în îngrijire temporară"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    const editor = page.locator("#service-editor");
    await editor.getByLabel("Rubrici pentru acest dosar").selectOption({ label: model });
    await editor.getByRole("button", { name: "Adaugă rubricile" }).click();
    await expect(editor.getByRole("textbox").nth(1)).toHaveValue(entry);
    await expect(editor.getByRole("textbox").nth(2)).toHaveValue("");
  }
});

for (const width of [390, 1440]) {
  test(`professional logo enquiry at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await prepareStudioContact(page);
    await page.route("**/api/contact/demo", async route => {
      expect(route.request().postData()).toContain("studio-quote-logo-design");
      await route.fulfill({ json: { saved: true, leadId: "logo-test", delivered: true } });
    });
    await page.goto("/logo-profesional");
    await page.getByRole("button", { name: "Doar necesare" }).click();
    await expect(page.locator(".studio-service-hero a")).toHaveCount(0);
    await expect(page.getByText("Planșă de prezentare a logo-ului")).toHaveCount(0);
    const form = page.locator("#logo-request");
    await form.getByLabel("Nume", { exact: true }).fill("Ana Test");
    await form.getByLabel("Numele brandului").fill("Atelier floral");
    await form.getByLabel("E-mail").fill("ana@example.test");
    await form.getByLabel("Ce face brandul").fill("Florărie cu logo pentru etichete și vitrină.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await form.screenshot({path: test.info().outputPath("logo-request.png"), animations: "disabled"});
    await form.getByRole("button", { name: "Cere oferta" }).click();
    await expect(form.getByRole("status")).toContainText("logo-test");
  });
}
test("applies a prompted background to both print faces and toggles the QR destination", async ({ page }) => {
  await page.route("**/api/**", route => route.fulfill({ json: {} }));
  await registerStudioSession(page);
  await page.route("**/api/studio/example-idea", route => {
    expect(route.request().postDataJSON().backgroundPrompt).toBe("Relief cinematic albastru");
    return route.fulfill({json: {image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAAIAAQAAAADcA+lXAAAANklEQVR4nO3BAQEAAACCIP+vbkhAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8G4IAAAHSeInwAAAAAElFTkSuQmCC"}});
  });
  await page.goto("/carte-de-vizita", {waitUntil:"domcontentloaded"});
  await page.getByRole("button", {name: "Doar necesare"}).click();
  const designer = page.locator("#card-designer");
  await designer.getByLabel("Șablon grafic").selectOption("brass");
  await designer.getByLabel("Fundal cu AI").fill("Relief cinematic albastru");
  await designer.getByRole("button", {name:"Generează", exact:true}).click();
  const proof = designer.getByRole("img", {name:/Simulare de tipar/});
  await expect(proof.locator("image")).toHaveAttribute("href", /^data:image\/jpeg;base64,/);
  await designer.getByRole("button", {name:"Verso",exact:true}).click();
  await expect(proof.locator("image")).toHaveCount(1);
  await designer.getByRole("button", {name:"Verso",exact:true}).click();
  const toggle = designer.getByRole("checkbox", {name:"Adaugă un cod QR"});
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  const link = designer.getByLabel("Link către site sau profil social");
  await link.fill("invalid");
  await expect(link).toHaveAttribute("aria-invalid","true");
  await link.fill("https://example.test/atelier");
  const code = proof.locator('svg[shape-rendering="crispEdges"]');
  await expect(code).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await designer.screenshot({path:test.info().outputPath("card-designer.png")});
  if ((page.viewportSize()?.width ?? 1440) < 1024) await designer.getByRole("link", {name:"Verifică previzualizarea"}).click();
  await proof.evaluate(el => el.scrollIntoView({block:"center", behavior:"instant"}));
  await proof.screenshot({path:test.info().outputPath("card-qr.png")});
  await toggle.uncheck();
  await expect(code).toHaveCount(0);
  await designer.getByRole("button", {name:"Elimină fundalul"}).click();
  await expect(proof.locator("image")).toHaveCount(0);
});
