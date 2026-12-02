import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
    necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
  })));
});

test("home navigation ends at the services heading and the contact shortcuts clear the device scene", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const header = page.locator("header[data-home-header]");
  const menu = page.getByTestId("mobile-nav-menu");
  const rail = page.getByTestId("floating-contact-bar");
  await expect(header).toHaveAttribute("data-home-header-hidden", "false");
  await header.getByRole("button", { name: "Meniu" }).click();
  await expect(menu.getByRole("link").last()).toHaveAttribute("href", "/auth");
  const menuRows = await menu.getByRole("link").evaluateAll(links => links.map(link => {
    const { x, y, height, width } = link.getBoundingClientRect();
    return { x, y, height, width };
  }));
  expect(menuRows.slice(0, 6).every(row => row.x === menuRows[0].x && row.width === menuRows[0].width)).toBe(true);
  expect(menuRows.slice(1).every((row, i) => row.y >= menuRows[i].y + menuRows[i].height)).toBe(true);
  const example = menuRows.at(-2)!;
  expect(example.x + example.width / 2).toBeCloseTo(menuRows[0].x + menuRows[0].width / 2, 0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(rail.getByRole("link")).toHaveCount(3);
  const marker = page.locator("#home-nav-stop");
  await marker.evaluate(element => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - 180, behavior: "instant" }));
  await expect(header).toHaveAttribute("data-home-header-hidden", "false");
  await marker.evaluate(element => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - 90, behavior: "instant" }));
  await expect(header).toHaveAttribute("data-home-header-hidden", "true");
  await expect(header).toHaveAttribute("inert", "");
  await expect(header).toHaveCSS("opacity", "0");

  const scene = page.getByTestId("industry-device-showcase");
  await scene.locator(".device-scene").scrollIntoViewIfNeeded();
  await expect(rail).toBeHidden();
  await expect(scene.locator(".scene-header")).not.toContainText("Explorează prin scroll");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(header).toHaveAttribute("data-home-header-hidden", "false");
  await expect(rail).toBeVisible();
});

test("mobile English homepage keeps compact destinations and network-only social labels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/en");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByTestId("mobile-nav-menu");
  const links = menu.getByRole("link");
  for (const [index, path] of ["/en/services", "/en/studio", "/en/products", "/en/maintenance-and-partnerships", "/en/about", "/en/blog"].entries()) {
    await expect(links.nth(index)).toHaveAttribute("href", path);
  }
  await expect(links.last()).toHaveAttribute("href", "/auth");
  await page.keyboard.press("Escape");

  await page.goto("/en#social");
  const social = page.locator("#social");
  await expect(social.getByRole("link")).toHaveText(["Instagram", "Facebook", "TikTok", "LinkedIn"]);
  await expect(social.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", /instagram\.com/);
  const cards = page.locator("#descopera-avyron").getByRole("link");
  await expect(cards).toHaveCount(5);
  await expect(cards.nth(1)).toHaveAttribute("href", "/en/studio");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "Portfolio", exact: true })).toHaveAttribute("href", "/en/portfolio");
  await expect(footer.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute("href", "#cta");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});

test("the quality carousel advances on its own and lets visitors pause it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#avyron-quality-standard");
  const section = page.locator("#avyron-quality-standard");
  const track = section.locator(".avy-quality-indicators");
  await expect(section.locator(".avy-quality-viewport")).toHaveAttribute("data-carousel-ready", "true");
  await section.scrollIntoViewIfNeeded();
  const firstPosition = await track.evaluate(element => getComputedStyle(element).transform);
  await expect.poll(() => track.evaluate(element => getComputedStyle(element).transform), { timeout: 8500 })
    .not.toBe(firstPosition);

  const pause = section.getByRole("button", { name: "Oprește derularea automată" });
  await pause.click();
  await expect(section.getByRole("button", { name: "Pornește derularea automată" })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(section.getByRole("button", { name: "Pornește derularea automată" })).toBeHidden();
});
