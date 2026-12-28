import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
    necessary: true, analytics: false, marketing: false,
    savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
  })));
  await page.route("**/api/auth/refresh", route => route.fulfill({ status: 401, json: {} }));
  await page.route("**/api/auth/providers", route => route.fulfill({ json: { data: [] } }));
});

for (const identifier of ["ana-studio", "ana@example.test", "+40 700 000 002"]) test(`customer login accepts ${identifier} and preserves the requested session setting`, async ({ page }) => {
  let loginPayload: unknown;
  const user = { id: "customer", email: "ana@example.test", roles: ["user"], email_verified: 1 };
  await page.route("**/api/auth/me", route => route.fulfill({ json: { user, profile: {}, roles: user.roles } }));
  await page.route("**/api/auth/login", route => {
    loginPayload = route.request().postDataJSON();
    return route.fulfill({ json: { access_token: "fixture-session", expires_in: 900, user } });
  });
  await page.goto("/auth");
  await page.getByLabel("E-mail, nume de utilizator sau telefon", { exact: true }).fill(identifier);
  const password = page.locator("#li-pass");
  await password.fill("FixturePassword123");
  await page.getByRole("button", { name: "Arată parola" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ascunde parola" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("checkbox", { name: "Menține-mă conectat" }).check();
  await password.press("Enter");
  await expect(page).toHaveURL(/\/profil$/);
  await expect(page.getByRole("button", { name: "Deschide Avy Cont" })).toBeVisible();
  expect(loginPayload).toEqual({ identifier, password: "FixturePassword123", remember: true });
});

for (const role of ["staff", "admin"] as const) {
  test(`shared login opens AVYRON OS for a verified ${role} account`, async ({ page }) => {
    const identifier = role === "staff" ? "+40700000001" : "admin@example.test";
    const user = { id: "team-member", email: "team@example.test", roles: ["user", role] };
    const session = { access_token: "fixture-session", expires_in: 900, user };
    await page.route("**/api/auth/me", route => route.fulfill({
      json: { user, profile: { display_name: "Membru de test" }, roles: user.roles },
    }));
    await page.route("**/api/auth/login", route => {
      expect(route.request().postDataJSON()).toEqual({ identifier, password: "FixturePassword123", remember: false });
      return route.fulfill({ json: role === "admin" ? { mfa_required: true, challenge_token: "fixture-challenge" } : session });
    });
    await page.goto("/auth");
    await page.getByLabel("E-mail, nume de utilizator sau telefon", { exact: true }).fill(identifier);
    await page.locator("#li-pass").fill("FixturePassword123");
    await page.getByRole("button", { name: "Conectează-te", exact: true }).click();
    if (role === "admin") {
      await expect(page).toHaveURL(/\/auth$/);
      await page.route("**/api/auth/mfa/challenge", route => route.fulfill({ json: session }));
      await page.getByLabel("Cod de securitate").fill("123456");
      await page.getByRole("button", { name: "Confirmă accesul" }).click();
    }
    await expect(page).toHaveURL(/\/profil\?tab=overview$/);
    await expect(page.getByTestId("page-back-link")).toHaveAttribute("aria-label", "Înapoi la site");
    await expect(page.getByRole("button", { name: "Deschide Avy Cont" })).toHaveCount(0);
  });
}

test("an unverified customer can resend confirmation and recover the same email", async ({ page }) => {
  await page.route("**/api/auth/login", route => route.fulfill({
    status: 403, json: { error: { code: "verification_required", message: "Backend message" } },
  }));
  let attempts = 0;
  await page.route("**/api/auth/resend-verification", route => {
    expect(route.request().postDataJSON()).toEqual({ email: "ana@example.test" });
    return ++attempts === 1
      ? route.fulfill({ status: 503, json: { error: { code: "delivery_unavailable" } } })
      : route.fulfill({ json: { ok: true } });
  });
  await page.goto("/auth");
  await page.getByLabel("E-mail, nume de utilizator sau telefon", { exact: true }).fill("ana@example.test");
  await page.locator("#li-pass").fill("FixturePassword123");
  await page.getByRole("button", { name: "Conectează-te", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Confirmă adresa de e-mail");
  await expect(page.locator("#resend-email")).toHaveValue("ana@example.test");
  const resend = page.getByRole("button", { name: "Retrimite emailul de confirmare" });
  await resend.click();
  await expect(page.getByText("Nu am putut retrimite mesajul acum.")).toBeVisible();
  await resend.click();
  await expect(page.getByText("Dacă adresa are un cont neconfirmat", { exact: false })).toBeVisible();
  await page.locator('a[href="/forgot-password"]').click();
  await expect(page.locator("#fp-email")).toHaveValue("ana@example.test");
});

test("register links are reloadable and the keyboard can switch a stable scene without WebGL", async ({ page }) => {
  await page.goto("/auth?tab=register");
  const signup = page.getByRole("tab", { name: "Înregistrează-te" });
  const scene = page.locator(".auth-scene-camera");
  const panel = page.locator(".auth-panel");
  await expect(signup).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#rg-email")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(scene).toHaveCSS("transition-property", "transform");
  const registrationView = await scene.evaluate(element => getComputedStyle(element).transform);
  await page.evaluate(() => document.fonts.ready);
  const position = await panel.evaluate(element => (element as HTMLElement).offsetTop);
  await signup.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#li-identifier")).toBeVisible();
  await expect(page).toHaveURL(/\/auth$/);
  await expect.poll(() => scene.evaluate(element => getComputedStyle(element).transform)).not.toBe(registrationView);
  expect(await panel.evaluate(element => (element as HTMLElement).offsetTop)).toBe(position);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#rg-email")).toBeVisible();
  await expect(scene).toHaveCSS("transition-property", "none");
  await page.reload();
  await expect(signup).toHaveAttribute("aria-selected", "true");
});

test("an email verification link is redeemed once and returns to login", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/auth/verify-email", route => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({ token: "fixture-verification-token" });
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/auth?verify=fixture-verification-token");
  await expect(page.getByRole("status")).toContainText("Adresa a fost confirmată");
  await expect(page).toHaveURL(/\/auth$/);
  expect(calls).toBe(1);
});
