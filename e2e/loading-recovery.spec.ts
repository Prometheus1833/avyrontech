import { expect, test } from "@playwright/test";
import { SERVICE_INTRO_DURATION_MS, SERVICE_INTRO_GUARD_MS } from "../src/data/serviceIntros";

const service = "/servicii/website-prezentare-profesional";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({ necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12" })));
});

for (const method of ["button", "keyboard"] as const) {
  test(`cinematic intro can be skipped by ${method} and releases scrolling`, async ({ page }) => {
    // Hold the decorative timeout while exercising the manual exit. The real
    // bounded auto-exit is covered separately in performance-adaptive.spec.ts.
    // Otherwise a slow traced layout can consume the entire intro between
    // Playwright's visibility assertion and its click, before input is sent.
    await page.clock.install({ time: new Date("2026-11-10T08:00:00Z") });
    await page.clock.pauseAt(new Date("2026-11-10T08:01:00Z"));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(service, { waitUntil: "domcontentloaded" });
    const intro = page.locator("[data-service-intro]");
    await expect(intro).toBeVisible();
    if (method === "button") await intro.getByRole("button", { name: "Vezi pagina" }).click();
    else await page.keyboard.press("Escape");
    await expect(intro).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
    await expect(page.locator("h1").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 350));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });
}

test("no WebGL and reduced motion retain readable service content without a blocking intro", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === "webgl" || type === "webgl2") return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto(service);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.locator("[data-service-intro]")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

for (const [path, chunk] of [
  [service, "ServicePage"],
  ["/en/services/digital-marketing-ads", "GrowthServicePage"],
  ["/produse", "Home"],
  ["/de/produkte", "InternationalHome"],
]) {
  test(`keeps the initial heading painted until ${chunk} is ready`, async ({ page }) => {
    let release!: () => void;
    const ready = new Promise<void>((resolve) => { release = resolve; });
    await page.route(`**/assets/${chunk}-*.js`, async (route) => {
      await ready;
      await route.continue();
    });
    await page.addInitScript(() => {
      let seen = false;
      new MutationObserver(() => {
        if (document.querySelector("#root h1")) seen = true;
        else if (seen) document.documentElement.dataset.headingLost = "true";
      }).observe(document, { childList: true, subtree: true });
    });
    const initial = page.locator(".avy-route-transition[data-initial-route]");
    const heading = page.locator("#root h1").first();
    // Serve the production HTML at the canonical path, including in Vite preview.
    await page.route(path, (route) => route.fulfill({ path: `dist${path}/index.html`, contentType: "text/html" }));
    try {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(initial).toHaveCSS("animation-name", "none");
      await expect(initial).toHaveCSS("opacity", "1");
      await expect(heading).toBeVisible();
    } finally {
      release();
    }
    await expect(initial).toHaveCount(0);
    await expect(heading).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-heading-lost", "true");
    await expect(page.locator(".avy-route-transition")).not.toHaveAttribute("style", /animation: none/);
  });
}

test("the skip button keeps taps off the home link during the fade-out", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-11-10T08:00:00Z") });
  await page.clock.pauseAt(new Date("2026-11-10T08:01:00Z"));
  await page.goto(service, { waitUntil: "domcontentloaded" });
  const intro = page.locator("[data-service-intro]");
  await expect(intro).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  const button = intro.getByRole("button", { name: "Vezi pagina" });
  const box = await button.boundingBox();
  if (!box) throw new Error("Missing skip control");
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.clock.fastForward(SERVICE_INTRO_DURATION_MS + SERVICE_INTRO_GUARD_MS + 1);
  await expect(intro).toHaveAttribute("data-state", "leaving");
  expect(await button.evaluate((element, p) => element.contains(document.elementFromPoint(p.x, p.y)), point)).toBe(true);
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  await expect(intro).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(service);
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
});
