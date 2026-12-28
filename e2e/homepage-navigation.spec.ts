import { expect, test } from "@playwright/test";
import { SOCIAL_PROFILES } from "../src/config/socialProfiles";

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
  const paths = await menu.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href")));
  expect(paths.slice(-6)).toEqual(["/parteneri", "/portofoliu", "/auth", "tel:+40734605055", "mailto:contact@avyron.ro", "https://wa.me/40734605055"]);
  const contact = menu.getByRole("group", { name: "Contact direct" });
  await expect(contact.getByRole("link")).toHaveText(["Apel", "Email", "WhatsApp"]);
  const tops = await contact.getByRole("link").evaluateAll(links => links.map(link => link.getBoundingClientRect().top));
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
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

test("mobile English homepage keeps compact destinations and links to the four public profiles", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/en");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByTestId("mobile-nav-menu");
  const links = menu.getByRole("link");
  for (const [index, path] of ["/en/services", "/en/studio", "/en/products", "/en/maintenance-and-partnerships", "/en/tools", "/en/about", "/en/blog", "/en/partners", "/en/portfolio", "/auth", "tel:+40734605055", "mailto:contact@avyron.ro", "https://wa.me/40734605055"].entries()) {
    await expect(links.nth(index)).toHaveAttribute("href", path);
  }
  const contact = menu.getByRole("group", { name: "Direct contact" });
  const boxes = await contact.getByRole("link").evaluateAll(links => links.map(link => link.getBoundingClientRect().toJSON()));
  expect(boxes.every(box => box.y === boxes[0].y && box.height >= 44 && box.x >= 0 && box.right <= 320)).toBe(true);
  await page.keyboard.press("Escape");

  await page.goto("/en#social");
  const social = page.locator("#social");
  const profiles = social.getByRole("link");
  await expect(profiles).toHaveCount(4);
  for (const [index, profile] of SOCIAL_PROFILES.entries()) {
    const link = profiles.nth(index);
    await expect(link).toHaveAccessibleName(profile.name);
    await expect(link).toHaveText(profile.name);
    await expect(link).toHaveAttribute("href", profile.url);
    await expect(link).toHaveAttribute("target", "_blank");
  }
  const profileBoxes = await profiles.evaluateAll(links => links.map(link => link.getBoundingClientRect().toJSON()));
  expect(profileBoxes.every(box => box.x >= 0 && box.right <= 320 && box.height >= 44 && box.height <= 60)).toBe(true);
  expect(profileBoxes[0].y).toBe(profileBoxes[1].y);
  expect(profileBoxes[2].y).toBe(profileBoxes[3].y);
  expect(profileBoxes[2].y).toBeGreaterThan(profileBoxes[0].y);
  const cards = page.locator("#descopera-avyron").getByRole("link");
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(3)).toHaveAttribute("href", "/en/tools");
  await expect(cards.nth(1)).toHaveAttribute("href", "/en/studio");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "Portfolio", exact: true })).toHaveAttribute("href", "/en/portfolio");
  await expect(footer.getByRole("link", { name: "Contact", exact: true })).toHaveCount(0);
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
