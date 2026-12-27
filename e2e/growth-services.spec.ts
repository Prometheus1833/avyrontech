import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const socialImages: Record<string, string> = JSON.parse(readFileSync(join(process.cwd(), "src/seo/serviceSocialImages.json"), "utf8"));

const pages = [
  {
    path: "/servicii/seo-ai-visibility-performance",
    name: "SEO & AI Performance and Visibility",
    image: socialImages["seo:ro"],
    faqQuestion: "De ce Google a descoperit o pagină, dar nu a indexat-o?",
    faqQuestionEn: "Why has Google discovered a page but not indexed it?",
  },
  {
    path: "/servicii/digital-marketing-ads",
    name: "Digital Marketing & Ads",
    image: socialImages["ads:ro"],
    faqQuestion: "Cum aleg între Google Ads și Meta Ads?",
    faqQuestionEn: "How do I choose between Google Ads and Meta Ads?",
  },
] as const;

test("a Romanian SEO enquiry opens the contextual form and measures a saved request", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    // WebKit exposes the beacon request without its body to Playwright.
    // Exercise the fetch fallback so the test can assert its serialized data.
    Object.defineProperty(navigator, "sendBeacon", { value: undefined });
    localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: true, marketing: false,
      savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    }));
    window.turnstile = {
      render: (_element, options) => {
        queueMicrotask(() => (options.callback as (token: string) => void)("playwright-turnstile-token"));
        return "playwright-widget";
      },
      remove: () => undefined,
      reset: () => undefined,
    };
  });
  await page.route("https://www.googletagmanager.com/**", (route) => route.abort());
  await page.route("**/api/public/service-pages/**", (route) => route.fulfill({ json: { values: {} } }));
  let attempts = 0;
  await page.route("**/api/contact/demo", async (route) => {
    expect(route.request().postData()).toContain('name="product"\r\n\r\nenquiry-seo-ai');
    expect(route.request().postData()).toContain("playwright-turnstile-token");
    if (++attempts === 1) {
      await route.fulfill({ status: 429, json: { saved: false } });
      return;
    }
    await route.fulfill({ status: 503, json: { saved: true, delivered: false, leadId: "test-seo-lead" } });
  });
  const conversionEvents: unknown[] = [];
  await page.route("**/api/analytics/event", async (route) => {
    if (route.request().method() === "POST") conversionEvents.push(route.request().postDataJSON());
    await route.fulfill({
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type",
      },
    });
  });

  await page.goto(pages[0].path);
  await page.locator('a[href="/?request=seo-ai#cta"]').first().click();
  await expect(page).toHaveURL("/?request=seo-ai#cta");
  const section = page.locator("#cta");
  await expect(section.getByRole("heading", { name: "Solicită auditul SEO gratuit" })).toBeVisible();
  await expect(section.locator("#phone")).not.toHaveAttribute("required");
  await section.locator("#name").fill("Ana Test");
  await section.locator("#business").fill("Firma de test");
  await section.locator("#email").fill("lead@example.test");
  await section.locator("#description").fill("Vreau să verific indexarea paginilor de servicii.");
  await section.getByRole("button", { name: "Trimite solicitarea" }).click();
  await expect(section.locator("#demo-form-error")).toBeVisible();
  expect(attempts).toBe(1);
  expect(conversionEvents).toEqual([]);
  await section.getByRole("button", { name: "Trimite solicitarea" }).click();
  await expect.poll(() => attempts).toBe(2);
  await expect(section.getByRole("status")).toContainText("Am înregistrat solicitarea.");
  await expect.poll(() => conversionEvents).toEqual([
    expect.objectContaining({ event: "generate_lead", page: "seo-ai", lang: "ro", path: "/" }),
  ]);
  expect(JSON.stringify(conversionEvents)).not.toContain("lead@example.test");
});

test("new services are linked from the catalog and extended homepage list", async ({ page }) => {
  const homepageHtml = readFileSync(join(process.cwd(), "dist/index.html"), "utf8");
  for (const service of pages) {
    expect(homepageHtml).toContain(`href="${service.path}"`);
  }
  const englishHomepageHtml = readFileSync(join(process.cwd(), "dist/en/index.html"), "utf8");
  for (const service of pages) {
    expect(englishHomepageHtml).toContain(`href="${service.path.replace("/servicii/", "/en/services/")}"`);
  }
  await page.goto("/servicii");
  for (const service of pages) {
    await expect(page.locator('[data-testid="services-list"] a[href="' + service.path + '"]')).toBeVisible();
  }

  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/");
  const serviceList = page.locator('[data-testid="service-list"]');
  const seo = serviceList.getByRole("link", { name: /SEO & AI Performance/ });
  const ads = serviceList.locator('a[href="/servicii/digital-marketing-ads"]');
  await expect(seo).toBeVisible();
  await expect(ads).toBeVisible();
  const listId = await serviceList.getByRole("button", { name: "Vezi toate serviciile" }).getAttribute("aria-controls");
  const firstRows = serviceList.locator(`[id="${listId}"] a:visible`);
  await expect(firstRows).toHaveCount(4);
  await expect(firstRows.nth(0)).toContainText("Blog Profesional");
  await expect(firstRows.nth(1)).toContainText("Identitate Social Media");
  await expect(firstRows.nth(2)).toContainText("SEO & AI Performance");
  await serviceList.getByRole("button", { name: "Vezi toate serviciile" }).click();
  for (const service of pages) {
    await expect(serviceList.locator('a[href="' + service.path + '"]')).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("catalog card content opens details and the contact action remains separate", async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/public/service-pages/**", route => route.fulfill({ json: { values: {} } }));
  for (const { width, catalog, key, path, feature } of [
    { width: 1440, catalog: "/servicii", key: "seo-ai", path: pages[0].path, feature: "SEO/GEO/AEO extins" },
    { width: 320, catalog: "/en/services", key: "marketing-ads", path: "/en/services/digital-marketing-ads", feature: "search terms and negative keywords" },
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(catalog);
    const hero = page.locator("#prezentare");
    await expect(hero).not.toContainText(/690|990|free initial|inițial gratuit/i);
    const card = page.getByTestId("service-card").and(page.locator(`[data-service="${key}"]`));
    await expect(card).toContainText(feature);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const contact = card.locator('a[href^="https://wa.me/"]');
    await contact.scrollIntoViewIfNeeded();
    expect(await contact.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest("a") === el;
    })).toBe(true);
    await card.screenshot({ path: info.outputPath(`catalog-${width}.png`) });
    await card.getByRole("heading", { level: 2 }).click({ force: true });
    await expect(page).toHaveURL(path);
  }
});

test("the service catalogue keeps the requested card order and fits both actions on one row", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/public/service-pages/**", route => route.fulfill({ json: { values: {} } }));
  for (const [catalog, offer] of [
    ["/servicii", "/servicii/website-prin-abonament"],
    ["/en/services", "/en/services/website-subscription"],
  ]) {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(catalog);
    const services = page.getByTestId("services-list");
    const card = services.locator('[data-service="website-subscription"]');
    await expect(card.getByRole("heading", { level: 2 })).toBeVisible();
    const keys = await services.getByTestId("service-card").evaluateAll(cards => cards.map(card => card.dataset.service));
    expect(keys.slice(keys.indexOf("apps"), keys.indexOf("apps") + 4)).toEqual(["apps", "blog", "social", "website-subscription"]);
    expect(keys.slice(-2)).toEqual(["ai", "qa"]);
    await expect(card.locator('a[href="' + offer + '"]')).toHaveCount(1);
    for (const service of await services.getByTestId("service-card").all()) {
      const [details, contact] = await service.getByRole("link").all();
      const [first, second] = await Promise.all([details.boundingBox(), contact.boundingBox()]);
      expect(second!.y).toBeCloseTo(first!.y);
      expect(second!.x).toBeGreaterThanOrEqual(first!.x + first!.width);
      expect(second!.x + second!.width).toBeLessThanOrEqual(320);
    }
  }
});

for (const service of pages) {
  test(service.name + " has a complete indexable mobile page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(service.path);
    await expect(page.locator("h1")).toContainText(service.name);
    await expect(page.locator(".growth-faq")).toContainText(service.faqQuestion);
    await expect(page.locator(".growth-offer")).toHaveCount(3);
    await expect(page.getByRole("link", { name: /Configuratorul AVYRON/ })).toHaveAttribute("href", "/configurator");
    if (service.path.includes("seo-ai")) {
      await expect(page.locator(".growth-one-time-list a")).toHaveCount(3);
      await expect(page.locator(".growth-pricing")).toContainText("690 lei");
      await expect(page.locator(".growth-pricing")).toContainText("550 lei");
    } else {
      await expect(page.locator(".growth-pricing")).toContainText("495 lei");
      await expect(page.locator(".growth-pricing")).toContainText("845 lei");
      await expect(page.locator(".growth-pricing")).toContainText("de la 1.495 lei");
    }
    await expect(page.locator('[data-service-intro]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro" + service.path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://avyron.ro" + service.image);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test(service.name + " keeps a three-column pricing layout on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(service.path);
    const cards = page.locator(".growth-offer");
    await expect(cards).toHaveCount(3);
    const positions = await cards.evaluateAll(elements => elements.map(element => Math.round(element.getBoundingClientRect().x)));
    expect(new Set(positions).size).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  });
}

test("English service pages retain translated offers and reciprocal language metadata", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const service of pages) {
    const englishPath = service.path.replace("/servicii/", "/en/services/");
    await page.goto(englishPath);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText(service.name);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro" + englishPath);
    await expect(page.locator('link[rel="alternate"][hreflang="ro"]')).toHaveAttribute("href", "https://avyron.ro" + service.path);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", "https://avyron.ro" + englishPath);
    await expect(page.locator(".growth-offer")).toHaveCount(3);
    await expect(page.locator(".growth-faq")).toContainText(service.faqQuestionEn);
    if (service.path.includes("seo-ai")) {
      await expect(page.locator(".growth-pricing")).toContainText("free");
      await expect(page.locator(".growth-one-time-list")).toContainText("1,290 RON");
    } else {
      await expect(page.locator(".growth-pricing")).toContainText("495 RON");
      await expect(page.locator(".growth-pricing")).toContainText("from 1,495 RON");
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Media spend is separate/);
    }
  }
});

test("SEO and Ads plans appear in the subscription catalog", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/mentenanta-si-colaborari#abonamente-seo");
  await expect(page.locator("#abonamente-seo")).toContainText("Essential");
  await expect(page.locator("#abonamente-seo")).toContainText("2.490 RON");
  await expect(page.locator("#abonamente-ads")).toContainText("Ads Performance");
  await expect(page.locator("#abonamente-ads")).toContainText("de la 1.495 RON");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
