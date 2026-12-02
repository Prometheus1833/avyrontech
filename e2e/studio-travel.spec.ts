import {registerStudioSession,confirmFile} from "./studio-account";
import { test, expect } from "@playwright/test";
import { studioInDevelopment } from "../src/features/avyStudio/registry";
import { readFile } from "node:fs/promises";
test("reopens a travel journal and shares only explicitly selected details", async ({
  page,
}) => {
  test.skip(studioInDevelopment.has("jurnal-calatorie"), "Public travel journal is in development");
  await registerStudioSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/jurnal-calatorie");
  await page.getByLabel("Destinație", { exact: true }).fill("Brașov");
  await page.getByLabel("Capitol (opțional)").fill("Transilvania");
  await page.getByLabel("Data vizitei").fill("2027-02-13");
  await page.getByLabel("Ce vrei să îți amintești?").fill("Atelierul <local>");
  await page.getByText("Fotografie sau video, hartă și cheltuieli").click();
  await page.getByLabel("Latitudine").fill("45.6");
  await page.getByLabel("Longitudine").fill("25.6");
  await page.getByLabel("Sumă cheltuită").fill("83.25");
  await page.getByRole("button", { name: "Salvează etapa" }).click();
  const saved = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Salvează jurnalul complet (JSON)" })
    .click();
  await confirmFile(page);
  const backup = await (await saved).path();
  await page.reload();
  await expect(page.getByRole("link",{name:"Deschide Avy Cont"})).toBeVisible();
  await page.getByLabel("Redeschide o copie JSON").setInputFiles(backup!);
  await page.getByLabel("Include în album · Brașov").check();
  const result = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descarcă albumul (1)" }).click();
  await confirmFile(page);
  const html = await readFile((await (await result).path())!, "utf8");
  expect(html).toContain("Atelierul &lt;local&gt;");
  expect(html).not.toContain("83.25");
  expect(html).not.toContain("openstreetmap");
  expect(html).not.toContain("45.6");
  expect(html).not.toContain("Transilvania");
  await page.getByLabel("Include titlurile capitolelor în album").check();
  const chapterAlbum = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descarcă albumul (1)" }).click();
  await confirmFile(page);
  expect(
    await readFile((await (await chapterAlbum).path())!, "utf8"),
  ).toContain("Transilvania");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/en/studio/memories/travel-journal");
  await expect(page.getByLabel("Destination", { exact: true })).toBeVisible();
});
