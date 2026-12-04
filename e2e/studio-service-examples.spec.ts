import { expect, test } from "@playwright/test";
import {
  categoryPaths,
  publicStudioCategories,
} from "../src/features/avyStudio/registry";

for (const lang of ["ro", "en"] as const) {
  test(
    "service artwork and public example access in " + lang,
    async ({ page }) => {
      test.setTimeout(240_000);
      // This journey exercises the signed-out public UI in a local preview.
      await page.route("**/api/auth/refresh", route => route.fulfill({ status: 204 }));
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
      for (const category of publicStudioCategories) {
        const path = categoryPaths(category)[lang];
        await page.goto(path, { waitUntil: "domcontentloaded" });
        await expect(page.locator("#studio-brief"), path).toHaveCount(0);
        await expect(page.locator('a[href="#studio-brief"]'), path).toHaveCount(0);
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
            ? "Direcție creativă cu AI"
            : "AI creative direction",
          { exact: true },
        );
        await idea.click();
        await expect(
          page.getByRole("link", {
            name:
              lang === "ro"
                ? "Intră în cont pentru o sugestie"
                : "Sign in to get a suggestion",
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
