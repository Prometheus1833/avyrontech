import {registerStudioSession,confirmFile} from "./studio-account";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("downloads a contact sample and exports two renewal reminders with a registered account", async ({
  page,
}) => {
  await registerStudioSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await page.getByRole("searchbox").fill("vcf");
  await page
    .getByRole("link", { name: /Carte de Vizită & Carduri Inteligente/i })
    .last()
    .click();
  const contact = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exemplu VCF" }).click();
  await confirmFile(page);
  expect(await readFile((await (await contact).path())!, "utf8")).toContain(
    "FN:Ana Mureșan",
  );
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
  await page.goto("/carte-de-vizita?format=smart");
  await page.getByRole("button",{name:"Exemplu VCF"}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("link",{name:"Creează cont"})).toHaveAttribute("href","/auth?tab=register");
  await confirmFile(page);
  await expect(dialog.getByRole("status")).toContainText("Autentifică-te");
  await registerStudioSession(page);
  const download=page.waitForEvent("download");
  await confirmFile(page);
  expect(await readFile((await (await download).path())!,"utf8")).toContain("BEGIN:VCARD");
});
