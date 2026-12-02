import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", route => route.fulfill({ status: 401, json: {} }));
  await page.addInitScript(() => {
    localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    }));
    window.turnstile = {
      render(_element, options) {
        queueMicrotask(() => (options.callback as (value: string) => void)("synthetic-partner"));
        return "synthetic";
      },
      remove() {}, reset() {},
    };
  });
});

for (const [width, english] of [[320, false], [1440, true]] as const) {
  test(`partner proposal at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    let requests = 0;
    await page.route("**/api/contact/demo", async route => {
      requests++;
      expect(route.request().postData()).toContain("avy-partner");
      expect(route.request().postData()).toContain("Test partnership proposal");
      await route.fulfill({ status: english ? 503 : 201, json: { saved: true, delivered: !english, leadId: "test-proposal" } });
    });
    await page.goto("/parteneri");
    if (english) {
      await page.getByRole("button", { name: /Schimbă limba/ }).click();
      await page.getByRole("option", { name: "en", exact: true }).click();
      await expect(page).toHaveURL(/\/en\/partners$/);
    }
    await expect(page.locator("h1")).toContainText(english ? "You know your clients." : "Tu cunoști clienții.");
    const lane = page.getByTestId("technology-partners-carousel");
    for (const brand of ["Benvora Grup", "TDG Resurse Umane", "Cutiuța Magică", "Flawless Studio"]) {
      await expect(lane.getByRole("heading", { name: brand })).toHaveCount(1);
    }
    await expect(lane.locator("article")).toHaveCount(14);
    await expect(lane.locator("article img")).toHaveCount(14);
    await lane.scrollIntoViewIfNeeded();
    for (const logo of await lane.locator("img").all()) {
      await logo.scrollIntoViewIfNeeded();
      expect(await logo.evaluate(async image => {
        await image.decode();
        return image.naturalWidth;
      })).toBeGreaterThan(0);
    }
    await lane.evaluate(el => el.scrollTo({ left: 0, behavior: "instant" }));
    await page.getByRole("button", { name: english ? "Next" : "Înainte", exact: true }).click();
    await expect.poll(() => lane.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    const form = page.locator("#propunere form");
    await form.getByRole("radio").last().check();
    await form.getByRole("combobox").selectOption("1");
    await form.getByRole("textbox").fill("Test partnership proposal");
    await form.getByRole("button", { name: english ? "Continue" : "Continuă" }).click();
    await form.getByLabel(english ? "Name" : "Nume", { exact: true }).fill("Ana Test");
    await form.getByLabel("E-mail").fill("partner@example.test");
    await form.getByRole("button", { name: english ? "Back" : "Înapoi" }).click();
    await expect(form.locator("textarea")).toHaveValue("Test partnership proposal");
    await form.getByRole("button", { name: english ? "Continue" : "Continuă" }).click();
    await form.getByRole("button", { name: english ? "Send proposal" : "Trimite propunerea" }).click();
    await expect(page.locator("#propunere [role=status]")).toContainText(english ? "Email notification has not been confirmed" : "Notificarea a fost trimisă");
    expect(requests).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const path of ["/biblioteca", "/en/library"]) {
  test(`library requires a session at ${path}`, async ({ page }) => {
    await page.goto(path + "?de-la=website#brief");
    await expect(page).toHaveURL(/\/auth$/);
    expect(await page.evaluate(() => history.state.usr.from)).toBe(path + "?de-la=website#brief");
  });
}
