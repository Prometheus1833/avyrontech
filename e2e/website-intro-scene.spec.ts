import { expect, test } from "@playwright/test";

const pages = [
  ["ro", "/servicii/website-prezentare-profesional", "Un site care poartă semnătura ta.", "Apel", "/biblioteca", "Site de prezentare pe măsura afacerii tale.", "Tehnologia următoare"],
  ["en", "/en/services/professional-presentation-website", "A website with your signature.", "Call", "/en/library", "A bespoke website for your business.", "Next technology"],
] as const;

for (const [lang, path, title, call, library, hero, next] of pages) {
  test(`presentation website uses readable content and direct contact in ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/api/public/service-pages/**", route => route.fulfill({ json: { values: {} } }));
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    await page.goto(path);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.locator(".presentation-intro p")).toHaveCount(3);
    await expect(page.locator("#calculator")).toHaveCount(0);
    await expect(page.locator('[href="#calculator"]')).toHaveCount(0);
    await expect(page.locator('a[href^="' + library + '"]:not(footer a)').filter({ visible: true })).toHaveCount(0);
    await expect(page.locator('footer a[href="' + library + '"]')).toBeVisible();
    await expect(page.locator("[data-technology]")).toHaveCount(4);
    await expect(page.getByRole("heading", { name: hero })).toBeVisible();
    const scene = page.locator(".presentation-hero-scene img");
    await expect(scene).toBeVisible();
    expect(await scene.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain("atelier-mobile");
    const technology = page.locator(".presentation-technology");
    await page.getByRole("button", { name: next }).click();
    await expect.poll(() => technology.evaluate(lane => lane.scrollLeft)).toBeGreaterThan(100);
    const rail = page.getByTestId("floating-contact-bar");
    await expect(rail.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/40734605055");
    await expect(rail.getByRole("link", { name: call })).toHaveAttribute("href", "tel:+40734605055");
    await expect(rail.getByRole("link")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  });
}

test("service headers omit visible breadcrumb trails in both languages", async ({ request }) => {
  const routes = [
    "/servicii", "/en/services",
    "/servicii/website-prezentare-profesional", "/en/services/professional-presentation-website",
    "/servicii/identitate-social-media", "/en/services/social-media-identity",
    "/servicii/magazin-online", "/en/services/online-store",
    "/servicii/aplicatii-si-platforme", "/en/services/apps-and-platforms",
    "/servicii/automatizari-si-ai", "/en/services/automation-and-ai",
    "/servicii/website-prin-abonament", "/en/services/website-subscription",
    "/servicii/blog-profesional", "/en/services/professional-blog",
    "/servicii/creare-logo-3d-dinamic-cinematic", "/en/services/cinematic-dynamic-3d-logo-design",
    "/servicii/creare-logo-3d-dinamic-cinematic/creeaza", "/en/services/cinematic-dynamic-3d-logo-design/create",
    "/servicii/qa-testing-web-mobile", "/en/services/web-mobile-qa-testing",
    "/servicii/seo-ai-visibility-performance", "/en/services/seo-ai-visibility-performance",
    "/servicii/digital-marketing-ads", "/en/services/digital-marketing-ads",
    "/mentenanta-si-colaborari", "/en/maintenance-and-partnerships",
  ];
  for (const route of routes) {
    const response = await request.get(route + "/");
    expect(response.ok(), route).toBe(true);
    const html = await response.text();
    expect(html, route).toContain("<h1");
    expect(html, route).not.toContain('aria-label="Breadcrumb"');
  }
});
