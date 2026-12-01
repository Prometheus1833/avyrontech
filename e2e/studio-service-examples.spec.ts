import { expect, test } from "@playwright/test";
import {
  categoryPaths,
  studioCategories,
} from "../src/features/avyStudio/registry";

for (const lang of ["ro", "en"] as const) {
  test(
    "service artwork and public example access in " + lang,
    async ({ page }) => {
      test.setTimeout(240_000);
      await page.addInitScript(() =>
        localStorage.setItem(
          "avyron-cookie-consent-v2",
          JSON.stringify({
            necessary: true,
            analytics: false,
            marketing: false,
            savedAt: new Date().toISOString(),
            policyVersion: "2026-09-12",
          }),
        ),
      );
      await page.setViewportSize({ width: 390, height: 844 });
      for (const category of studioCategories) {
        const path = categoryPaths(category)[lang];
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const digital = category.id === "calculator-costuri";
        const guide = page.locator('[data-studio-delivery="' + (digital ? "digital" : "enquiry") + '"]');
        await expect(guide.getByRole("heading"), path).toBeVisible();
        if (digital) {
          await expect(guide).toContainText("CSV");
          await expect(page.locator('[data-studio-delivery="enquiry"]')).toHaveCount(0);
        } else {
          await expect(guide.locator("summary"), path).toHaveText(lang === "ro" ? "Solicită o ofertă" : "Request a quote");
        }
        const hero = page.locator(".studio-artwork-image");
        await expect(hero, path).toBeVisible();
        await expect
          .poll(
            () => hero.evaluate((img: HTMLImageElement) => img.naturalWidth),
            { message: path },
          )
          .toBeGreaterThan(0);
        const idea = page.getByText(
          lang === "ro"
            ? "Explorează o idee de proiect cu AI"
            : "Explore a project idea with AI",
          { exact: true },
        );
        await idea.click();
        await expect(
          page.getByRole("link", {
            name:
              lang === "ro"
                ? "Autentifică-te pentru un exemplu AI"
                : "Sign in to generate an AI example",
          }),
          path,
        ).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          path,
        ).toBe(true);
      }
    },
  );
}
