import { test, expect } from "@playwright/test";
import {
  previewReport,
  type PageEvidence,
} from "../src/shared/complianceAudit";

test("scan, measure, review evidence and submit an enquiry", async ({
  page,
}, info) => {
  if (info.project.name === "chromium")
    await page.setViewportSize({ width: 1440, height: 960 });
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
      render: (_node, opts) => {
        queueMicrotask(() =>
          (opts.callback as (v: string) => void)("synthetic"),
        );
        return "widget";
      },
      remove: () => {},
      reset: () => {},
    };
  });
  const url = "https://brand.ro/",
    id = "a6307a76-55cb-4c45-8b64-48674dc99a1c";
  const sample: PageEvidence = {
    url,
    lab: true,
    structure: true,
    title: "Atelier",
    html: true,
    checked: 4,
    passed: 3,
    scores: { lab: 85, access: 74, field: null, standards: 100 },
    vitals: [],
    checks: [],
    findings: [
      {
        area: "access",
        severity: "urgent",
        rule: "color-contrast",
        title: "Contrast insuficient",
        locations: [".label"],
        page: url,
        action: "Mărește contrastul etichetei.",
      },
    ],
  };
  const preview = previewReport({
    pages: [sample],
    summary: "Atelier · Evaluare mobilă.",
    at: Date.now(),
    lang: "ro",
  });
  const writes: string[] = [];
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    if (path === "/api/public/compliance/scan") {
      expect(req.postDataJSON()).toMatchObject({
        url,
        pages: [url + "contact"],
      });
      return route.fulfill({
        status: 201,
        json: { id, receipt: "a".repeat(64), preview, price: 10000 },
      });
    }
    if (path.endsWith("/prepare"))
      return route.fulfill({ json: { summary: preview.summary } });
    if (path === "/api/contact/demo") {
      writes.push(req.postData() || "");
      return route.fulfill({ json: { saved: true, leadId: "local-test" } });
    }
    return route.fulfill({
      status: 401,
      json: { error: { code: "unauthenticated" } },
    });
  });
  await page.goto("/servicii/audit-website");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Audit de conformitate website",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.getByLabel("Adresa website-ului").fill("brand.ro");
  await page.getByRole("button", { name: "Adaugă o pagină" }).click();
  await page.getByLabel("Pagină suplimentară 1").fill("/contact");
  await page.getByRole("button", { name: "Scanează paginile" }).click();
  await expect(
    page.getByRole("heading", { name: "Rezultatele scanării" }),
  ).toBeVisible();
  const access = page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Accesibilitate WCAG" }),
    });
  await access.getByText("Detaliază").click();
  await expect(access.locator("code").first()).toContainText(".label");
  await page.getByLabel("Nume", { exact: true }).fill("Test local");
  await page.getByLabel("E-mail", { exact: true }).fill("test@example.test");
  await page.getByLabel("Telefon", { exact: true }).fill("0700000000");
  await page.getByRole("button", { name: "Continuă", exact: true }).click();
  await page.getByLabel("Ce dorești să pregătim?").selectOption("rebuild");
  await page
    .getByRole("button", { name: "Trimite cererea", exact: true })
    .click();
  await expect(
    page.getByText("Cererea a ajuns la echipa AVYRON."),
  ).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toContain("rebuild");
  expect(writes[0]).toContain(url);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Rezultatele scanării" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page
    .getByRole("link", { name: "Creează un cont", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/auth\?tab=register/);
});
