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
    let verify: (() => void) | undefined;
    window.turnstile = {
      render(_element, options) {
        verify = () => (options.callback as (value: string) => void)("synthetic-partner");
        queueMicrotask(verify);
        return "synthetic";
      },
      remove() { verify = undefined; },
      reset() { if (verify) queueMicrotask(verify); },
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
      expect(route.request().postData()).toContain('name="request_id"');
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
      english ? "IT partnerships" : "Parteneriate IT",
    );
    const partners = page.getByRole("region", {
      name: english ? "Partners" : "Parteneri",
      exact: true,
    });
    const tech = page.getByRole("region", {
      name: english ? "Technologies" : "Tehnologii",
      exact: true,
    });
    await expect(partners.getByRole("listitem")).toHaveCount(8);
    await expect(tech.getByRole("listitem")).toHaveCount(12);
    await expect(tech.getByText("Hostico")).toHaveCount(0);
    await expect(page.locator(".brand-gallery")).not.toContainText(/GOTRONIC|Cabana Perla|Poimandres|Vite/i);
    await expect(page.locator(".brand-gallery h2")).toHaveCSS("text-align", "center");
    await expect(page.locator(".partner-hero")).toHaveCSS("text-align", "center");
    await expect(page.locator(".partner-hero .partner-action")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".partner-offer a")).toHaveAttribute("href", english ? "/en/services/website-subscription" : "/servicii/website-prin-abonament");
    await expect(page.locator(".partner-benefits a")).toHaveCount(3);
    const hero = page.locator(".partner-hero img");
    await expect.poll(() => hero.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    expect(await hero.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(width < 740 ? /skyline-(540|940)\.webp/ : /skyline-(1200|1920|3840)\.webp/);
    for (const brand of [
      "Benvora Grup",
      "TDG Resurse Umane",
      "Cutiuța Magică",
      "Flawless Studio",
      "Retuvo",
      "înuz.ro",
      "Hostico",
      "CLAR Lumânări",
    ]) {
      await expect(
        partners.getByRole("listitem").filter({ hasText: brand }),
      ).toHaveCount(1);
    }
    for (const brand of [
      "WebGL",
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
    await expect(page.locator(".partner-receipt")).toContainText("test-proposal");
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
    await expect(gallery.getByRole("heading")).toHaveText("Parteneri și tehnologii");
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


test("the public questionnaire respects the pause set by staff", async ({ page }) => {
  await page.route("**/api/public/partner-intake", route => route.fulfill({ json: { accepting: false } }));
  await page.goto("/parteneri#propunere");
  await expect(page.locator("#propunere [role=status]")).toContainText("suspendată");
  await expect(page.locator("#propunere form")).toHaveCount(0);
});

test("retry after a lost response keeps the original request key", async ({ page }) => {
  const keys: string[] = [];
  await page.route("**/api/contact/demo", async route => {
    keys.push(route.request().postData()?.match(/name="request_id"\s+([0-9a-f-]+)/)?.[1] ?? "");
    if (keys.length === 1) return route.abort();
    await route.fulfill({ json: { saved: true, delivered: true, leadId: "test-reference" } });
  });
  await page.goto("/parteneri#propunere");
  const form = page.locator("#propunere form");
  await form.getByRole("combobox").selectOption("0");
  await form.locator("textarea").fill("Recomand un website de prezentare.");
  await form.getByRole("button", { name: "Continuă" }).click();
  await form.getByLabel("Nume", { exact: true }).fill("Ana Test");
  await form.getByLabel("E-mail").fill("partner@example.test");
  const submit = form.getByRole("button", { name: "Trimite propunerea" });
  await submit.click();
  await expect(form.getByRole("alert")).toContainText("Nu am putut confirma");
  await submit.click();
  await expect(page.locator(".partner-receipt")).toContainText("test-reference");
  expect(keys[0]).toHaveLength(36);
  expect(keys).toEqual([keys[0], keys[0]]);
});
