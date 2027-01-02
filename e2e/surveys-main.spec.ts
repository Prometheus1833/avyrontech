import { expect, test } from "@playwright/test";
import { seedTemplates } from "../src/shared/surveys/templates";
import { hiddenPublicTemplates, seedPresentations } from "../src/shared/surveys/catalog";

const data = seedTemplates.filter(t => !hiddenPublicTemplates.has(t.id)).map(({ id, template }) => ({
  id, service: template.service, title: template.title,
  description: template.description, presentation: seedPresentations[id],
}));

for (const width of [390, 1440]) {
  test(`Surveys stays on AVYRON from services to private interview at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    await page.route("https://challenges.cloudflare.com/turnstile/**", route => route.fulfill({
      contentType: "application/javascript",
      body: "window.turnstile = {render(el, options) {options.callback('test');return '1'},reset(){},remove(){}}",
    }));
    const token = "b".repeat(64);
    let submitted = "";
    await page.route("**/api/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/surveys/templates") return route.fulfill({ json: { data } });
      if (path === "/api/surveys/start") {
        submitted = route.request().postDataJSON().template;
        return route.fulfill({ json: { token } });
      }
      return route.fulfill({ status: 401, json: { error: { code: "unauthorized" } } });
    });
    await page.goto("/servicii");
    await page.locator('a[href="/surveys#alege"]').first().click();
    await expect(page).toHaveURL("/surveys#alege");
    await expect(page.locator(".survey-service")).toHaveCount(12);
    await expect(page.locator(".survey-service-grid")).not.toContainText(/SEO|Onboarding|Feedback proiect|Colectare materiale/i);
    await expect(page.locator('footer a[href^="tel:"]').first()).toBeAttached();
    await expect(page.locator('footer a[href^="mailto:"]').first()).toBeAttached();
    await expect(page.locator('.survey-more a[href^="https://wa.me/"]')).toBeVisible();
    await page.locator(".survey-service").filter({ hasText: "Digital Marketing & Ads" }).click();
    await expect(page.locator("#brief-title")).toHaveText("Digital Marketing & Ads");
    await expect(page.locator(".survey-details-link")).toHaveAttribute("href", "/servicii/digital-marketing-ads");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator("#brief-details button.primary").click();
    await expect(page).toHaveURL("/s/" + token);
    expect(submitted).toBe("ads");
  });
}

for (const width of [390, 1440]) {
  test("English store brief reaches an editable quote without creating a survey at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    const writes: string[] = [];
    await page.route("**/api/**", route => {
      if (route.request().method() === "POST") writes.push(new URL(route.request().url()).pathname);
      return route.fulfill({ json: { data: [] } });
    });
    await page.goto("/en/surveys?service=ecommerce&utm_source=fixture#brief-details");
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://avyron.ro/en/surveys");
    await expect(page.locator("#brief-title")).toHaveText("Online store");
    await expect(page.locator("#brief-details li")).toHaveCount(3);
    await expect(page.locator(".survey-service")).toHaveCount(12);
    await page.getByRole("link", { name: "Continue to the enquiry form" }).click();
    await expect(page.locator("#description")).toHaveValue(/^Online store[\s\S]*stock levels/);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href","https://avyron.ro/en");
    expect(writes).not.toContain("/api/surveys/start");
  });
}
