import { test, expect } from "@playwright/test";

test("checkout groups the catalog, shows the website scope and opens a coded guest quote", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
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
  const token = "c".repeat(64),
    orderId = "mock-offer";
  await page.route("**/api/**", async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p.endsWith("/checkout/catalog"))
      return route.fulfill({
        json: {
          services: [
            {
              key: "apps",
              name: "Aplicații",
              sku: "APP-1",
              category: "software",
              priceMinor: 790000,
              currency: "RON",
            },
            {
              key: "premium-website",
              name: "Site Prezentare Profesional",
              sku: "AVY-SRV-WEB-001",
              category: "presence",
              priceModel: "starting_at",
              priceMinor: 145000,
              currency: "RON",
            },
          ],
          products: [
            {
              key: "card-holografic",
              name: "Card holografic",
              sku: "DEV-1",
              category: "component",
              priceMinor: 5000,
              currency: "RON",
            },
          ],
        },
      });
    if (p.endsWith("/offer-code"))
      return route.fulfill({ json: { orderId, token } });
    if (p.endsWith("/orders/" + orderId)) {
      expect(route.request().headers()["x-checkout-token"]).toBe(token);
      return route.fulfill({
        json: {
          order: {
            id: orderId,
            items_json: JSON.stringify([
              {
                sku: "AVY-SRV-WEB-001",
                name: "Website",
                quantity: 1,
                lineTotalCents: 145000,
              },
            ]),
            subtotal_cents: 145000,
            discount_cents: 14500,
            total_cents: 130500,
            status: "quoted",
            requires_manual_quote: 1,
          },
        },
      });
    }
    if (p.endsWith("/quote"))
      return route.fulfill({
        json: {
          quote: {
            items: [
              {
                name: "Website",
                quantity: 1,
                lineTotalCents: null,
                referenceUnitPriceCents: 145000,
              },
            ],
            subtotalCents: 0,
            discountCents: 0,
            totalCents: 0,
            requiresManualQuote: true,
          },
        },
      });
    return route.fulfill({ status: 401, json: {} });
  });
  await page.goto("/checkout");
  const select = page.getByLabel("Adaugă din catalog");
  await expect(
    page.getByRole("button", { name: "Servicii", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(select).toHaveValue("s:premium-website");
  await expect(page.locator(".ck-catalog-meta")).toContainText(
    /de la 1[.\s]?450 lei/,
  );
  await page.getByRole("button", { name: "Adaugă articolul selectat" }).click();
  await expect(page.locator(".ck-item .ck-features li")).toHaveCount(5);
  await expect(page.locator(".ck-item")).toContainText("15–35");
  await expect(page.locator(".ck-item code")).toHaveText("AVY-SRV-WEB-001");
  await page.getByRole("button", { name: "Produse Development" }).click();
  await expect(select).toHaveValue("p:card-holografic");
  await page.getByRole("button", { name: "AVY Studio", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /Configurează în studio/ }),
  ).toHaveAttribute("href", /^\//);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByText("Ai un cod de ofertă de la echipa AVYRON?").click();
  await page
    .getByLabel("Codul ofertei private")
    .fill("AVY-ABCD-EF01-2345-6789-ABCD-EF01");
  await page.getByRole("button", { name: "Deschide oferta" }).click();
  await expect(page).toHaveURL(/checkout\?order=mock-offer$/);
  await expect(page.getByText("Subtotal", { exact: false })).toBeVisible();
  await expect(page.locator(".ck-total")).toContainText(/1[.\s]?305/);
  await expect(page.getByText("AVY-SRV-WEB-001")).toBeVisible();
});

test("staff builds a two-service offer using the published prices", async ({
  page,
}) => {
  const { staffFixture } = await import("./staff-fixtures");
  await staffFixture(page);
  const articles = [
    {
      id: "web",
      entity_key: "premium-website",
      display_name: "Website Prezentare Profesional",
      sku: "AVY-SRV-WEB-001",
      base_price_minor: 145000,
    },
    {
      id: "blog",
      entity_key: "blog-profesional",
      display_name: "Blog Profesional",
      sku: "AVY-SRV-BLG-001",
      base_price_minor: 150000,
    },
  ].map((i) => ({
    ...i,
    entity_type: "service",
    category: "presence",
    active: 1,
    currency: "RON",
    billing_cycle: "unreviewed",
    price_model: "starting_at",
    tax_status: "unverified",
    payment_status: "needs_configuration",
  }));
  await page.route("**/api/finance/commercial-codes", (r) =>
    r.fulfill({
      json: { data: articles, services: [], products: [], references: [] },
    }),
  );
  await page.route("**/api/finance/checkout-offers", (r) => {
    expect(r.request().postDataJSON()).toMatchObject({
      name: "Client Test",
      email: "client@example.test",
      lines: [
        { catalogId: "web", amount: 145000 },
        { catalogId: "blog", amount: 150000 },
      ],
      discountPercent: 10,
    });
    return r.fulfill({
      json: {
        code: "AVY-ABCD-EF01-2345-6789-ABCD-EF01",
        url: "https://avyron.ro/checkout?order=fixture",
      },
    });
  });
  await page.goto(
    "/profil?tab=commercial-codes&action=offer#oferta-personalizata",
  );
  const form = page.locator("#oferta-personalizata");
  await form.getByLabel("Beneficiar", { exact: true }).fill("Client Test");
  await form.getByLabel("E-mailul beneficiarului").fill("client@example.test");
  await form.getByLabel("Articol 1").selectOption("web");
  await form.getByRole("button", { name: "+ Adaugă articol" }).click();
  await form.getByLabel("Articol 2").selectOption("blog");
  await form.getByLabel("Reducere pe ofertă").fill("10");
  await expect(form.locator("strong")).toContainText(/2[.\s]?655/);
  await form.getByRole("button", { name: "Generează codul de ofertă" }).click();
  await expect(form.getByLabel("Cod pentru beneficiar")).toHaveValue(/^AVY-/);
});

test("an unpriced request retains the published reference after checkout", async ({
  page,
}) => {
  const id = "request-reference";
  await page.addInitScript(() =>
    sessionStorage.setItem("avy.order.request-reference", "c".repeat(64)),
  );
  await page.route("**/api/**", (route) => {
    if (new URL(route.request().url()).pathname.endsWith("/orders/" + id))
      return route.fulfill({
        json: {
          order: {
            id,
            items_json: JSON.stringify([
              {
                sku: "AVY-SRV-WEB-001",
                name: "Website",
                quantity: 1,
                lineTotalCents: null,
                referenceUnitPriceCents: 145000,
                referenceCurrency: "RON",
              },
            ]),
            status: "requested",
            total_cents: 0,
            requires_manual_quote: 1,
          },
        },
      });
    return route.fulfill({ status: 401, json: {} });
  });
  await page.goto("/checkout?order=" + id);
  await expect(page.locator(".ck-total")).toContainText("De confirmat");
  await expect(page.getByText(/Reper: 1[.\s]?450 lei/)).toBeVisible();
});
