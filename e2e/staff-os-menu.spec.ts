import { expect, test, type Page } from "@playwright/test";

async function session(
  page: Page,
  role: "user" | "staff" | "admin" | null,
  superadmin = false,
) {
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/refresh")
      return route.fulfill({
        status: role ? 200 : 401,
        json: role ? { access_token: "fixture", expires_in: 900 } : {},
      });
    if (path === "/api/auth/me")
      return route.fulfill({
        json: {
          user: {
            id: "fixture",
            email: "staff@example.test",
            display_name: "Membru de test",
            must_change_password: 0,
          },
          profile: { display_name: "Membru de test" },
          roles: [role],
          superadmin,
        },
      });
    if (path === "/api/os/overview")
      return route.fulfill({
        json: {
          generatedAt: Date.now(),
          metrics: {
            projects: 2,
            activeProjects: 1,
            openLeads: 0,
            leads: 0,
            clients: 0,
            visits: 0,
            revenuesMinor: 0,
            expensesMinor: 0,
          },
          briefing: "Date de test",
          attention: [],
          approvals: [],
          agentRuns: [],
          health: [],
          integrations: [],
        },
      });
    return route.fulfill({ json: { data: [] } });
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "avyron-cookie-consent-v2",
      JSON.stringify({
        necessary: true,
        analytics: false,
        marketing: false,
        savedAt: new Date().toISOString(),
        policyVersion: "2026-09-12",
      }),
    ),
  );
}

for (const role of [null, "user", "staff", "admin"] as const) {
  test(`OS respects the ${role ?? "anonymous"} session`, async ({ page }) => {
    if (!role) await page.setViewportSize({ width: 1440, height: 960 });
    await session(page, role);
    await page.goto("/");
    const header = page.locator("header");
    const dashboard = page.getByRole("link", { name: "Deschide INTERN OS" });

    if (!role) {
      await header.getByRole("button", { name: "Meniu" }).click();
      const menu = page.getByTestId("mobile-nav-menu");
      const signIn = menu.getByRole("link", { name: /Conect|Autentific/i });
      await expect(signIn).toBeVisible();
      await expect(signIn).toHaveAttribute("href", "/auth");
      return expect(dashboard).toHaveCount(0);
    }

    await expect(header.getByRole("button", { name: "Profil" })).toBeVisible();
    if (role === "user") return expect(dashboard).toHaveCount(0);
    await expect(dashboard).toHaveAttribute("href", "/profil?tab=overview");
    await dashboard.click();
    await expect(page).toHaveURL(/\/profil\?tab=overview$/);
    await expect(
      page.getByRole("heading", {
        name: /Bună (dimineața|ziua|seara), Membru de test\./,
      }),
    ).toBeVisible();
  });
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 844, height: 390 },
]) {
  test(`OS fits ${viewport.width}x${viewport.height} in both themes and languages`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await session(page, "admin", true);
    for (const path of ["/", "/en"]) {
      await page.goto(path);
      const trigger = page.getByRole("button", {
        name: "Resurse și template-uri",
      });
      // Marketing pages defer session bootstrap; wait for the authenticated header.
      await expect(trigger).toBeVisible({ timeout: 15000 });
      const controls = page.locator("header").getByRole("button");
      for (const control of await controls.all()) {
        if (!(await control.isVisible())) continue;
        const box = (await control.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      }
      const brand = (await page
        .locator("header")
        .getByRole("link", { name: "AVYRON", exact: true })
        .boundingBox())!;
      const os = (await page
        .getByRole("link", { name: "Deschide INTERN OS" })
        .boundingBox())!;
      const lang = (await page
        .getByRole("button", { name: /Schimbă limba|Change language/ })
        .filter({ visible: true })
        .boundingBox())!;
      expect(brand.x + brand.width).toBeLessThanOrEqual(os.x);
      expect(os.x + os.width).toBeLessThanOrEqual(lang.x);
      for (const theme of ["light", "dark"]) {
        await page.evaluate(
          (value) =>
            document.documentElement.classList.toggle("dark", value === "dark"),
          theme,
        );
        await trigger.click();
        const menu = page.getByRole("dialog", {
          name: "Resurse și template-uri",
        });

        await expect(menu).toBeVisible();
        const box = (await menu.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        const dashboard = menu.getByRole("link", {
          name: /Bibliotecă Agenție/,
        });
        await expect(dashboard).toBeVisible();
        const dashboardBox = (await dashboard.boundingBox())!;
        expect(dashboardBox.y).toBeGreaterThanOrEqual(0);
        expect(dashboardBox.y + dashboardBox.height).toBeLessThanOrEqual(
          viewport.height,
        );
        await page.screenshot({
          path: info.outputPath(`${path === "/" ? "ro" : "en"}-${theme}.png`),
        });
        await page.keyboard.press("Escape");
        await expect(menu).not.toBeVisible();
        const restoredTrigger = page.getByRole("button", {
          name: "Resurse și template-uri",
        });
        await expect(restoredTrigger).toBeVisible();
        await expect(restoredTrigger).toBeFocused();
      }
    }
  });
}
