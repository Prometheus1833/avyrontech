import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { registerStudioSession } from "./studio-account";
import { TOOL_ITEMS } from "../src/features/produse/data/items";
import { TOOL_PATHS } from "../src/features/tools/locales";

const records = TOOL_ITEMS.map((item) => ({
  slug: item.slug,
  name_ro: item.name.ro,
  name_en: item.name.en,
  access: item.access,
  price_ron_cents: item.priceRon ? item.priceRon * 100 : null,
}));
test.beforeEach(async ({ page }) => {
  await registerStudioSession(page);
  await page.route("**/api/produse/tools", (route) =>
    route.fulfill({ json: { tools: records } }),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("all localized directories expose eleven tools and reciprocal language links", async ({
  page,
}) => {
  for (const [lang, path] of Object.entries(TOOL_PATHS)) {
    await page.goto(path);
    await expect(page.locator("main article a")).toHaveCount(11);
    await expect(page.locator("main article p")).toHaveCount(11);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(
      page.locator('head link[rel="alternate"][hreflang="fr"]'),
    ).toHaveAttribute("href", "https://avyron.ro/fr/outils");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
});

test("keeps the styled directory in view while its JavaScript downloads", async ({ page }) => {
  let resumeModule!: () => void;
  const moduleReady = new Promise<void>((resolve) => { resumeModule = resolve; });
  await page.route("**/assets/ToolHub-*.js", async (route) => {
    await moduleReady;
    await route.continue();
  });

  try {
    // Vite preview serves the prerendered directory at its trailing-slash URL.
    await page.goto("/unelte/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Unelte AVYRON" })).toBeVisible();
    await expect(page.locator("main article a")).toHaveCount(11);
    await expect(page.locator(".tool-hero")).toHaveCSS("display", "grid");
    await expect(page.getByRole("searchbox", { name: "Caută o unealtă" })).toBeDisabled();
  } finally {
    resumeModule();
  }

  const search = page.getByRole("searchbox", { name: "Caută o unealtă" });
  await expect(search).toBeEnabled();
  await search.fill("tva");
  await expect(page.locator("main article a")).toHaveCount(1);
});

test("editor retains its alternates during startup and offers a readable path to the service", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let seen = false;
    new MutationObserver(() => {
      const count = document.querySelectorAll("head link[hreflang]").length;
      if (seen && !count) document.documentElement.dataset.lostAlternates = "true";
      if (count === 3) seen = true;
    }).observe(document, { subtree: true, childList: true });
  });
  const published = page.waitForResponse("**/api/produse/tools");
  await page.goto("/unelte/verificator-contrast/?utm_source=test");
  await published;
  await expect(page.locator("head link[hreflang]")).toHaveCount(3);
  await expect(page.locator("html")).not.toHaveAttribute("data-lost-alternates", "true");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://avyron.ro/unelte/verificator-contrast");
  const link = page.getByRole("link", { name: "Continuă cu verificarea accesibilității site-ului" });
  await expect(link).toHaveAttribute("href", "/servicii/audit-website");
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const { axe } = window as typeof window & { axe: typeof import("axe-core") };
    const result = await axe.run(".tool-jumps", { runOnly: ["color-contrast", "link-name"] });
    return result.violations.map(v => v.id);
  });
  expect(violations).toEqual([]);
  await link.click();
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://avyron.ro/servicii/audit-website");
  await expect(page.locator("#ld-graph")).not.toContainText("WebApplication");
});

test("mobile navigation, search and tool return reuse the directory", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.addInitScript(() => {
    Object.defineProperty(AbortSignal, "timeout", { value: undefined, configurable: true });
  });
  let directoryRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/produse/tools") directoryRequests++;
  });

  const published = page.waitForResponse("**/api/produse/tools");
  await page.goto("/unelte");
  await published;
  const catalogue = page.locator("main");
  await expect(catalogue.getByRole("heading", { level: 1 })).toHaveText("Unelte AVYRON");
  const back = catalogue.getByRole("link", { name: "Înapoi" });
  await expect(back).toHaveAttribute("href", "/");
  await expect(page.locator("button.avy-chat-launcher")).toBeVisible();
  await back.click({ trial: true });
  await expect(catalogue.getByRole("navigation", { name: "Categorii de unelte" }).getByRole("link")).toHaveCount(3);

  await page.locator(".tool-language-menu summary").click();
  await expect(page.getByRole("link", { name: "English", exact: true })).toHaveAttribute("href", "/en/tools");
  await page.locator(".tool-language-menu summary").click();

  const search = catalogue.getByRole("searchbox", { name: "Caută o unealtă" });
  await search.fill(" neverlisted ");
  await expect(catalogue.getByRole("status")).toContainText("Nicio unealtă găsită");
  await catalogue.getByRole("button", { name: "Șterge căutarea" }).click();
  await expect(search).toBeFocused();
  await expect(catalogue.locator("article")).toHaveCount(11);
  await search.fill("verificator contrast");
  await expect(catalogue.getByRole("status")).toContainText("Rezultate găsite: 1");
  await search.fill("tva");
  await expect(catalogue.locator("article")).toHaveCount(1);
  await catalogue.getByRole("link", { name: /calculator de tva/i }).click();
  await expect(page.locator("main h1")).toHaveText(/TVA/);
  await page.locator("main").getByRole("link", { name: "Unelte", exact: true }).click();
  await expect(catalogue.locator("article")).toHaveCount(11);
  expect(directoryRequests).toBe(1);
});

test("directory consumes the published OS inventory and hides an archived tool", async ({
  page,
}) => {
  await page.route("**/api/produse/tools", (route) =>
    route.fulfill({
      json: { tools: [{ ...records[0], name_en: "Published tool title" }] },
    }),
  );
  await page.goto("/en/tools");
  await expect(page.locator("main article a")).toHaveCount(1);
  await page.getByRole("link", { name: "Published tool title" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Published tool title",
  );
  await page.goto("/en/tools/" + records[1].slug);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

for (const item of TOOL_ITEMS)
  test(item.slug + " opens and computes in English", async ({ page }) => {
    await page.goto("/en/tools/" + item.slug);
    const editor = page.getByRole("region", { name: "Workspace", exact: true });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      item.name.en,
    );
    switch (item.slug) {
      case "convertor-csv-json":
        await editor
          .getByRole("textbox")
          .fill('[{"name":"Sample","quantity":2}]');
        await editor.getByRole("checkbox", { name: "quantity" }).uncheck();
        await expect(
          editor.getByRole("cell", { name: "Sample" }),
        ).toBeVisible();
        await expect(
          editor.getByRole("columnheader", { name: "quantity" }),
        ).toHaveCount(0);
        break;
      case "generator-json-ld":
        await editor
          .getByRole("button", { name: "Product", exact: true })
          .click();
        await editor
          .getByRole("textbox", { name: "Name", exact: true })
          .fill("Amber");
        await expect(editor.locator("pre")).toContainText('"name": "Amber"');
        break;
      case "generator-meta-tag":
        await editor
          .getByRole("textbox", { name: "Title" })
          .fill("Amber online");
        await expect(
          editor.getByText("Amber online", { exact: true }),
        ).toBeVisible();
        break;
      case "verificator-contrast":
        await editor.getByLabel("Text", { exact: true }).fill("#ffffff");
        await editor.getByLabel("Background", { exact: true }).fill("#000000");
        await expect(editor.getByText("21.00:1")).toBeVisible();
        break;
      case "generator-cod-qr":
        await editor.getByRole("button", { name: "wifi", exact: true }).click();
        await editor
          .getByRole("textbox", { name: "Network name" })
          .fill("Guest");
        await expect(editor.getByRole("button", { name: "SVG" })).toBeEnabled();
        break;
      case "generator-favicon":
        await editor.getByRole("textbox", { name: "Initials" }).fill("QR");
        await expect(
          editor.getByRole("textbox", { name: "Initials" }),
        ).toHaveValue("QR");
        break;
      case "optimizator-imagini-webp":
        await editor
          .locator('input[type="file"]')
          .setInputFiles("public/favicon.png");
        await expect(
          editor.getByRole("link", { name: "Download" }),
        ).toHaveAttribute("download", "favicon.webp");
        break;
      case "generator-palete-contrast":
        await editor.getByLabel("Brand color").fill("#dc0000");
        await expect(editor.locator("pre")).toContainText("--brand-");
        break;
      case "validator-iban":
        await editor.getByLabel("IBAN", { exact: true }).fill("RO");
        await expect(editor.getByRole("status")).toContainText("too short");
        break;
      case "calculator-tva":
        await editor.getByLabel("Net price").fill("100");
        await expect(editor.locator("dd").last()).toContainText("121.00");
        break;
      case "calculator-cost-proiect":
        await editor.getByRole("button", { name: "More than 5 pages" }).click();
        await expect(editor.getByText("about 17 working days")).toBeVisible();
        break;
      default:
        throw new Error("Missing operation for " + item.slug);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  });
