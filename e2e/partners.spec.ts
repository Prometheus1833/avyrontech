import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      "avyron-cookie-consent-v2",
      JSON.stringify({
        necessary: true,
        analytics: false,
        marketing: false,
        savedAt: new Date().toISOString(),
        policyVersion: "2026-09-12",
      }),
    );
    window.turnstile = {
      render(_element, options) {
        queueMicrotask(() =>
          (options.callback as (value: string) => void)("synthetic-partner"),
        );
        return "synthetic";
      },
      remove() {},
      reset() {},
    };
  });
});

for (const [width, english] of [
  [320, false],
  [1440, true],
] as const) {
  test(`partner proposal at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    let requests = 0;
    await page.route("**/api/contact/demo", async (route) => {
      requests++;
      expect(route.request().postData()).toContain("avy-partner");
      expect(route.request().postData()).toContain("Test partnership proposal");
      await route.fulfill({
        status: english ? 503 : 201,
        json: { saved: true, delivered: !english, leadId: "test-proposal" },
      });
    });
    await page.goto("/parteneri");
    if (english) {
      await page.getByRole("button", { name: /Schimbă limba/ }).click();
      await page.getByRole("option", { name: "en", exact: true }).click();
      await expect(page).toHaveURL(/\/en\/partners$/);
    }
    await expect(page.locator("h1")).toContainText(
      english ? "You know your clients." : "Tu cunoști clienții.",
    );
    const partners = page.getByRole("region", {
      name: english ? "Partners and clients" : "Parteneri și clienți",
      exact: true,
    });
    const tech = page.getByRole("region", {
      name: english ? "Technologies" : "Tehnologii",
      exact: true,
    });
    await expect(partners.getByRole("listitem")).toHaveCount(9);
    await expect(tech.getByRole("listitem")).toHaveCount(14);
    for (const brand of [
      "Benvora Grup",
      "TDG Resurse Umane",
      "Cutiuța Magică",
      "Flawless Studio",
      "Retuvo",
      "înuz.ro",
      "GOTRONIC",
      "CLAR Lumânări",
      "Cabana Perla Suceviței",
    ]) {
      await expect(
        partners.getByRole("listitem").filter({ hasText: brand }),
      ).toHaveCount(1);
    }
    for (const brand of [
      "GitHub",
      "Gmail",
      "Webmail · Roundcube",
      "HTML5",
      "CSS",
      "Tailwind CSS",
    ]) {
      await expect(
        tech
          .getByRole("listitem")
          .filter({ hasText: new RegExp("^" + brand + "$") }),
      ).toHaveCount(1);
    }
    for (const lane of [partners, tech]) {
      await lane.scrollIntoViewIfNeeded();
      await expect(lane.locator(".brand-belt")).toHaveCSS(
        "animation-name",
        "none",
      );
      for (const img of await lane
        .locator(".brand-sequence")
        .first()
        .locator("img")
        .all()) {
        await img.scrollIntoViewIfNeeded();
        expect(
          await img.evaluate(async (el) => {
            await el.decode();
            return el.naturalWidth;
          }),
        ).toBeGreaterThan(0);
      }
    }
    const form = page.locator("#propunere form");
    await form.getByRole("radio").last().check();
    await form.getByRole("combobox").selectOption("1");
    await form.getByRole("textbox").fill("Test partnership proposal");
    await form
      .getByRole("button", { name: english ? "Continue" : "Continuă" })
      .click();
    await form
      .getByLabel(english ? "Name" : "Nume", { exact: true })
      .fill("Ana Test");
    await form.getByLabel("E-mail").fill("partner@example.test");
    await form
      .getByRole("button", { name: english ? "Back" : "Înapoi" })
      .click();
    await expect(form.locator("textarea")).toHaveValue(
      "Test partnership proposal",
    );
    await form
      .getByRole("button", { name: english ? "Continue" : "Continuă" })
      .click();
    await form
      .getByRole("button", {
        name: english ? "Send proposal" : "Trimite propunerea",
      })
      .click();
    await expect(page.locator("#propunere [role=status]")).toContainText(
      english
        ? "Email notification has not been confirmed"
        : "Notificarea a fost trimisă",
    );
    expect(requests).toBe(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

for (const path of ["/biblioteca", "/en/library"]) {
  test(`library requires a session at ${path}`, async ({ page }) => {
    await page.goto(path + "?de-la=website#brief");
    await expect(page).toHaveURL(/\/auth$/);
    expect(await page.evaluate(() => history.state.usr.from)).toBe(
      path + "?de-la=website#brief",
    );
  });
}

for (const width of [320, 1440]) {
  test(`two adjacent continuous logo carousels at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/parteneri");
    const gallery = page.locator(".brand-gallery");
    await gallery.scrollIntoViewIfNeeded();
    const belts = gallery.locator(".brand-belt");
    await expect(belts).toHaveCount(2);
    await expect(gallery.getByRole("heading")).toHaveCount(1);
    await expect(gallery.getByRole("heading")).toHaveText("Parteneri, clienți și tehnologii");
    const [left, right] = await gallery.locator(".brand-window").evaluateAll(nodes =>
      nodes.map(node => {
        const {top, left, right} = node.getBoundingClientRect();
        return {top, left, right};
      })
    );
    expect(left.top).toBe(right.top);
    expect(left.right).toBeLessThanOrEqual(right.left);
    await expect(gallery.getByRole("button")).toHaveCount(0);
    const positions = () =>
      belts.evaluateAll((nodes) =>
        nodes.map(
          (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41,
        ),
      );
    await belts
      .first()
      .locator("img")
      .first()
      .evaluate((img) => img.decode());
    for (const belt of await belts.all()) {
      const sizes = await belt.evaluate((el) => ({
        width: el.getBoundingClientRect().width,
        copy: el.children[0].getBoundingClientRect().width,
        viewport: el.parentElement!.clientWidth,
        height: el.getBoundingClientRect().height,
      }));
      expect(sizes.copy).toBeGreaterThanOrEqual(sizes.viewport);
      expect(Math.abs(sizes.width - 2 * sizes.copy)).toBeLessThan(1);
      expect(sizes.height).toBeLessThanOrEqual(60);
    }
    await gallery.locator(".brand-window").first().hover();
    const initial = await positions();
    await expect
      .poll(async () => {
        const next = await positions();
        return next[0] < initial[0] - 1 && next[1] > initial[1] + 1;
      })
      .toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
