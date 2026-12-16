import { expect, test } from "@playwright/test";

const path = "/mentenanta-si-colaborari";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
    necessary: true, analytics: false, marketing: false,
    savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
  })));
  await page.route("**/api/**", route => route.fulfill({ status: 401, json: {} }));
});

test("maintenance intro uses the lightweight renderer without WebGL and dismisses", async ({ page }) => {
  await page.addInitScript(() => {
    const nav = performance.getEntriesByType.bind(performance);
    performance.getEntriesByType = type => type === "navigation" ? [] : nav(type);
    const canvas = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value(type: string, options?: unknown) {
      return type === "webgl2" ? null : Reflect.apply(canvas, this, [type, options]);
    } });
    const observer = new MutationObserver(() => {
      const intro = document.querySelector('[data-testid="maintenance-intro"][data-intro-tier="none"]');
      const button = intro?.querySelector("button");
      if (!button || !intro.querySelector("canvas")) return;
      document.documentElement.dataset.maintenanceSkipLabel = button.textContent?.trim();
      observer.disconnect();
      button.click();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto(path, { waitUntil: "domcontentloaded" });
  const intro = page.getByTestId("maintenance-intro");
  await expect(page.locator("html")).toHaveAttribute("data-maintenance-skip-label", "Omite introducerea");
  await expect(intro).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("plan details stay stable on mobile, restore focus and reopen from an auth return", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path + "#abonamente-site");
  const plans = page.getByTestId("plan-carousel-site");
  await expect(plans.locator(":scope > li")).toHaveCount(3);
  await expect(page.getByTestId("maintenance-intro")).toHaveCount(0);
  const plus = plans.getByRole("button", { name: "Plus — vezi detalii și specificații", exact: true });
  await expect(plus).toBeInViewport();
  await plus.click();
  const details = page.getByRole("region", { name: "Site de prezentare — Plus" });
  await expect(details).toBeFocused();
  await expect(details.getByText("Specificații", { exact: true })).toBeVisible();
  await expect(details.locator("dt").first()).toHaveText("Timp alocat proiectului");
  await expect(details.locator("dd").first()).toHaveText("120 min/lună");
  await expect(details.getByText("Timp alocat proiectului · 120 min/lună", { exact: true })).toBeVisible();
  await details.getByRole("button", { name: "Închide detaliile" }).click();
  await expect(plus).toBeFocused();
  await expect(details).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.goto(path + "?plan=sub-site-plus");
  await expect(page.getByRole("dialog", { name: "Site de prezentare · Plus" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("maintenance-intro")).toHaveCount(0);
});

test("the monthly work and prices are visible in prerendered English content", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + "/en/maintenance-and-partnerships/");
    await expect(page.getByRole("heading", { name: "What we do every month" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Integrations and data flows" })).toBeVisible();
    await expect(page.getByTestId("plan-carousel-site").locator(":scope > li")).toHaveCount(3);
    const comparison = page.getByRole("table", { name: "Monthly service prices and developer and agency plans" });
    await expect(comparison.getByRole("cell", { name: /AVY Partener Free.*Free/ })).toBeVisible();
    await expect(comparison.getByRole("cell", { name: /AVY Partener Pro.*270 RON\/year/ })).toBeVisible();
    await expect(comparison.getByRole("cell", { name: /Avy Partner Max.*520 RON\/year/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Plan details and activation in Products" })).toHaveAttribute("href", "/en/products#parteneriate");
    await expect(page.getByTestId("maintenance-intro")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("the three digital product plans stay in sync with the catalogue on mobile", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/produse/public/plans", route => route.fulfill({ json: { data: [{
    id: "pro", name: "AVY Partener Pro", price_ron_cents: 28000, price_eur_cents: 5500,
    components_per_day: 10, sections_per_day: 5, templates_per_day: 3,
  }] } }));
  await page.goto(path);
  const productPlans = page.getByRole("region", { name: "Developer/Agenție Abonament" });
  const comparison = page.getByRole("table", { name: "Tarife lunare și planuri Developer/Agenție" });
  const annual = page.getByRole("table", { name: "Tarife anuale de mentenanță cu reducerea inclusă" });
  const annualSite = annual.getByRole("row").filter({ hasText: "Site de prezentare" });
  const annualShop = annual.getByRole("row").filter({ hasText: "Magazin online" });
  await expect(annualSite.getByRole("cell").first()).toContainText("480 RON");
  await expect(annualShop.getByRole("cell").first()).toContainText(/1[.\s]?920 RON/);
  await expect(annual.getByRole("rowheader")).toHaveCount(5);
  await expect(annual).not.toContainText(/Social Media Manager|Ads Start|Developer/);
  const hero = page.locator("#prezentare");
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Abonamente pentru proiecte digitale");
  await expect(hero).not.toContainText(/de la|facturat/i);
  await expect(hero.getByRole("button", { name: /Schimbă moneda/ })).toHaveCount(1);
  await expect(productPlans.getByRole("heading", { level: 3 })).toHaveCount(3);
  await expect(productPlans.getByText("280 lei/an", { exact: true })).toBeVisible();
  await expect(comparison.getByRole("cell", { name: /AVY Partener Pro.*280 lei\/an.*55 €\/an/ })).toBeVisible();
  await expect(comparison.getByRole("cell", { name: /Avy Partner Max.*520 lei\/an/ })).toBeVisible();
  await expect(comparison).not.toContainText(/Website (?:la 0 lei|prin abonament)/i);
  await expect(comparison.getByRole("rowheader")).toHaveCount(9);
  await expect(comparison.getByRole("cell")).toHaveCount(27);
  const sections = page.locator("main section[id^='abonamente-']");
  expect(await sections.evaluateAll(nodes => nodes.map(node => node.id))).toEqual([
    "abonamente-site", "abonamente-shop", "abonamente-blog", "abonamente-app", "abonamente-seo",
    "abonamente-social", "abonamente-ads", "abonamente-ai", "abonamente-produse-digitale",
  ]);
  const social = page.getByTestId("plan-carousel-social");
  await expect(social.locator(":scope > li")).toHaveCount(3);
  for (const price of ["499", "699", "999"]) await expect(social).toContainText(price);
  await expect(page.getByRole("heading", { name: /10% reducere/ })).toHaveCount(0);
  const tableFits = await comparison.evaluate(table =>
    Array.from(table.querySelectorAll("td")).every(cell => {
      const { left, right } = cell.getBoundingClientRect();
      return left >= 0 && right <= innerWidth && cell.scrollWidth <= cell.clientWidth + 1;
    })
  );
  expect(tableFits).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const contactShortcuts = page.getByTestId("floating-contact-bar");
  await expect(contactShortcuts).toBeVisible();
  await comparison.evaluate(table => table.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(contactShortcuts).toBeHidden();
  await page.getByRole("heading", { level: 1 }).first().scrollIntoViewIfNeeded();
  await expect(contactShortcuts).toBeVisible();
  await productPlans.getByRole("link", { name: "Detalii și activare în Produse" }).click();
  await expect(page).toHaveURL(/\/produse#parteneriate$/);
  const destinationHeading = page.locator("#parteneriate").getByRole("heading", { level: 2 });
  await expect.poll(() => destinationHeading.evaluate(heading => {
    const { top, bottom } = heading.getBoundingClientRect();
    return top >= 0 && bottom <= window.innerHeight;
  })).toBe(true);
});

test("Social Media Manager follows the monthly OS tariff through checkout and the quote request", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", route => route.fulfill({ json: {} }));
  await page.route("**/api/notifications?*", route => route.fulfill({ json: { data: [], blogEnabled: false } }));
  await page.route("**/api/public/subscriptions/social-plans", route => route.fulfill({ json: { plans: [
    { sku: "sub-social-start", priceMinor: 49900 }, { sku: "sub-social-growth", priceMinor: 71500 },
  ] } }));
  await page.route("**/api/auth/refresh", route => route.fulfill({ json: { access_token: "test-client", expires_in: 900 } }));
  await page.route("**/api/auth/me", route => route.fulfill({ json: {
    user: { id: "client-social", email: "client@example.test" }, profile: { display_name: "Client Social" }, roles: ["user"],
  } }));
  await page.route("**/api/billing/account", route => route.fulfill({ json: { providers: { revolut: { enabled: true }, stripe: { enabled: true } } } }));
  await page.route("**/api/commerce/quote", route => route.fulfill({ json: { quote: {
    subtotalCents: 0, totalCents: 0, discountCents: 0, promotion: null, requiresManualQuote: true,
  } } }));
  let submitted: unknown;
  await page.route("**/api/commerce/orders", route => {
    submitted = route.request().postDataJSON().items;
    return route.fulfill({ json: { order: { id: "order-social" } } });
  });
  await page.goto(path + "#abonamente-social");
  const carousel = page.getByTestId("plan-carousel-social");
  await expect(carousel.locator(":scope > li")).toHaveCount(2);
  await expect(carousel).toContainText("715");
  await carousel.getByRole("button", { name: /Growth.*vezi detalii/i }).click();
  await page.getByRole("button", { name: "Alege Growth", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Estimare pentru ofertă")).toBeVisible();
  await expect(dialog).toContainText("715");
  await expect(dialog.getByRole("button", { name: /^Anual|Abonează-te cu/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: /Înregistrează comanda pentru ofertă/ }).click();
  await expect(dialog).toContainText("Abonament înregistrat");
  expect(submitted).toEqual([{ sku: "sub-social-growth", quantity: 1, period: "monthly" }]);
});

test("a late monthly quote cannot overwrite the selected annual total", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/auth/refresh", route => route.fulfill({ json: {
    access_token: "synthetic-maintenance", expires_in: 900, user: { id: "synthetic-client", roles: ["user"] },
  } }));
  await page.route("**/api/auth/me", route => route.fulfill({ json: {
    user: { id: "synthetic-client", display_name: "Client de test", email: "client@example.test" },
    profile: { display_name: "Client de test" }, roles: ["user"],
  } }));
  await page.route("**/api/billing/account", route => route.fulfill({ json: {
    providers: { stripe: { enabled: false }, revolut: { enabled: false } },
  } }));
  let releaseMonthly: () => void;
  const monthlyHold = new Promise<void>(resolve => { releaseMonthly = resolve; });
  let monthlySent: () => void;
  const monthlyOpened = new Promise<void>(resolve => { monthlySent = resolve; });
  await page.route("**/api/commerce/quote", async route => {
    const annual = route.request().postDataJSON().items[0].period === "annual";
    if (!annual) {
      monthlySent();
      await monthlyHold;
    }
    await route.fulfill({ json: { quote: {
      currency: "RON", subtotalCents: annual ? 60000 : 5000,
      totalCents: annual ? 48000 : 5000, promotion: null, discountBaseCents: 0,
      discountCents: 0, requiresManualQuote: false,
    } } }).catch(() => undefined);
  });
  try {
    await page.goto(path + "?plan=sub-site-plus");
    const dialog = page.getByRole("dialog", { name: "Site de prezentare · Plus" });
    await monthlyOpened;
    await dialog.getByRole("button", { name: /^Anual/ }).click();
    await expect(dialog.getByText("480 RON", { exact: true })).toBeVisible();
    releaseMonthly();
    await expect(dialog.getByRole("button", { name: /^Anual/ })).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByText("480 RON", { exact: true })).toBeVisible();
  } finally {
    releaseMonthly!();
  }
});
