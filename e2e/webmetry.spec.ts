import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import { spawn, type ChildProcess } from "node:child_process";
import { previewReport, type AuditReport } from "../src/shared/complianceAudit";

test.describe("Webmetry • isolated", () => {
  test.describe.configure({ mode: "default", timeout: 60000 });
  let server: ChildProcess, url: string;
  test.beforeAll(async ({ browserName }, info) => {
    const port = String(18400 + info.workerIndex);
    url = "http://127.0.0.1:" + port;
    server = spawn(process.execPath, ["scripts/webmetry-preview.mjs"], {
      env: { ...process.env, WEBMETRY_PORT: port },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await new Promise<void>((ok, fail) => {
      server.stdout!.once("data", () => ok());
      server.once("exit", () => fail(Error(browserName + " preview failed")));
    });
  });
  test.afterAll(() => {
    server?.kill();
  });
  test("01/05 • fold, keyboard, examples, no external traffic, reflow and axe", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const scans: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/scan")) scans.push(r.url());
    });
    for (const lang of ["ro", "en"]) {
      await page.goto(url + (lang === "ro" ? "/" : "/en"));
      await expect(
        page.getByText(/Simulare locală|Local simulation/i),
      ).toBeVisible();
      for (const width of [360, 390, 768, 1366, 1920, 683]) {
        await page.setViewportSize({ width, height: width < 600 ? 740 : 768 });
        for (const sel of ["#url", "#audit-scan .primary", ".price"]) {
          const rect = await page.locator(sel).boundingBox();
          expect(rect!.y + rect!.height).toBeLessThan(width < 600 ? 740 : 768);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
      await expect(page.locator(".chips button")).toHaveCount(7);
      await expect(page.getByText("PageSpeed Insights")).toHaveCount(0);
      const trigger = page.getByRole("button", { name: "Core Web Vitals" });
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toContainText("200 ms");
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      expect(await page.locator("dialog").count()).toBe(0);
      await page.evaluate(
        readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
      );
      const failures = await page.evaluate(async () => {
        const axe = (
          window as unknown as {
            axe: {
              run: () => Promise<{
                violations: { id: string; impact: string }[];
              }>;
            };
          }
        ).axe;
        return (await axe.run()).violations
          .filter((v) => ["critical", "serious"].includes(v.impact))
          .map((v) => v.id);
      });
      expect(failures).toEqual([]);
    }
    expect(scans).toHaveLength(0);
  });
  test("Delivery • guest confirmation, portable PDF and email in a separate browser", async ({
    page,
    browser,
  }) => {
    await page.goto(url + "/en");
    await page.fill("#url", "shop.example.org/product");
    await page.locator(".entry button").click();
    await expect(
      page.getByRole("button", { name: "Summary PDF" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "PDF · A4" })).toHaveCount(0);
    await page.locator(".guest summary").click();
    await page.locator(".guest input[name=name]").fill("Alex Test");
    await page.locator(".guest input[name=email]").fill("alex@example.test");
    await page.getByText("Simulate guest payment").click();
    await page.getByText("Preview simulated email").click();
    const path = await page.locator(".mailPreview a").getAttribute("href");
    expect(path).toContain("#access=");
    const recipient = await browser.newPage();
    try {
      await recipient.goto(url + path);
      const button = recipient.getByRole("button", { name: "PDF · A4" });
      await expect(button).toBeVisible();
      expect(recipient.url()).not.toContain("#access");
      await recipient.reload();
      const file = recipient.waitForEvent("download");
      await button.click();
      const bytes = readFileSync((await (await file).path())!);
      expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
      expect(bytes.length).toBeGreaterThan(5000);
      expect(await recipient.locator("body").innerText()).not.toContain(
        "Retest and compare",
      );
    } finally {
      await recipient.close();
    }
  });
  test("Guides • localized markup, mobile account menu and keyboard dismissal", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(url);
    const account = page.getByRole("button", { name: "Cont", exact: true });
    await account.press("ArrowDown");
    await expect(page.locator("#profile-links")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
    for (const lang of ["ro", "en"]) {
      await page.goto(url + (lang === "ro" ? "/" : "/en"));
      const links = await page
        .locator("#guides a")
        .evaluateAll((els) => els.map((el) => el.getAttribute("href")!));
      expect(links).toHaveLength(7);
      for (const path of links) {
        const res = await request.get(url + path);
        const html = await res.text();
        expect(res.headers()["x-robots-tag"]).toContain("noindex");
        expect(html).toContain(
          'rel="canonical" href="https://webmetry.avyron.ro' + path + '"',
        );
        expect(html).toContain('"@type":"Article"');
        expect(html.match(/<h1>/g)).toHaveLength(1);
        expect(html.match(/hreflang=/g)).toHaveLength(3);
      }
      await page.goto(url + links[0]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(360);
    }
  });
  test("Search • verified project prompt, refused redirect and clean callback", async ({
    page,
  }) => {
    const exchanges: unknown[] = [];
    const requests: unknown[] = [];
    await page.route("**/v2/history", async (r) => {
      const response = await r.fetch();
      const session = await response.json();
      await r.fulfill({
        response,
        json: {
          ...session,
          pro: "lifetime",
          searchProviders: ["google", "bing"],
        },
      });
    });
    await page.route("**/v2/connect", (r) => {
      requests.push(r.request().postDataJSON());
      return r.fulfill({
        json: { url: "https://invalid.example.invalid/oauth" },
      });
    });
    await page.route("**/v2/authorize", (r) => {
      exchanges.push({ url: page.url(), payload: r.request().postDataJSON() });
      return r.fulfill({ json: { provider: "google" } });
    });
    await page.goto(url);
    await page.getByRole("button", { name: "Cont", exact: true }).click();
    await page.locator("#profile-links").getByText("Cont test").click();
    const modal = page.getByRole("dialog");
    await modal
      .locator("summary")
      .filter({ hasText: "Google Search Console" })
      .click();
    const form = modal
      .locator("form")
      .filter({ hasText: "Google Search Console" });
    await form.locator("select").selectOption("alice");
    await form.locator("input").fill("https://shop.example.org/");
    await form.locator("button").click();
    await expect(modal).toContainText("Conexiunea nu a putut fi verificată");
    expect(requests).toEqual([
      {
        lang: "ro",
        project: "alice",
        provider: "google",
        origin: "https://shop.example.org/",
      },
    ]);
    await page.goto(url + "/projects?code=one-use&state=opaque");
    await expect(modal).toContainText("Rapoartele mele");
    expect(exchanges).toEqual([
      { url: url + "/projects", payload: { code: "one-use", state: "opaque" } },
    ]);
    await page.reload();
    await expect(modal).toContainText("Rapoartele mele");
    expect(exchanges).toHaveLength(1);
  });
  test("02 • unavailable, rejected and expired challenge preserves the URL", async ({
    page,
  }) => {
    await page.route("**/offer", (r) =>
      r.fulfill({
        json: { engine: true, anonymous: true, maxPages: 3, copy: {} },
      }),
    );
    await page.route("https://challenges.cloudflare.com/**", (r) => r.abort());
    await page.goto(url);
    await page.fill("#url", "service.example.org");
    await expect(page.getByText(/Verificare indisponibilă/)).toBeVisible();
    await page.evaluate(() => {
      window.turnstile = {
        render: (_, opts) => {
          queueMicrotask(() => (opts["expired-callback"] as () => void)());
          return "fake";
        },
        remove: () => {},
        reset: () => {},
      };
    });
    await page.getByText("Reîncearcă").click();
    await expect(page.getByText(/Verificare expirată/)).toBeVisible();
    await page.locator(".entry button").click();
    await expect(page.locator("#url")).toHaveValue("service.example.org");
    await expect(page.locator(".notice")).toContainText("anti-spam");
  });
  test("06/14/16/27 • scan, claim, payment, language, A4, CSV, retest and history", async ({
    page,
  }, info) => {
    await page.goto(url);
    await page.fill("#url", "shop.example.org/");
    await page.getByText("Adaugă o pagină").click();
    await page.getByPlaceholder("/product").fill("/product");
    await page.locator(".entry button").click();
    await expect(page.locator(".result")).toContainText("200");
    const recovery = await page.evaluate(() => ({
      storage: Object.entries(sessionStorage).filter(([k]) =>
        k.startsWith("wm."),
      ),
      visible: document.cookie,
    }));
    expect(recovery.visible).not.toContain("wm_test_scan_");
    expect(recovery.storage).toHaveLength(1);
    expect(recovery.storage[0][1]).toMatch(/^\d{13}$/);
    await page.reload();
    await page.locator(".result").getByText("Cont test").click();
    await page.getByText("Raport complet · 25 lei", { exact: true }).click();
    await page.getByText("Simulează plata").click();
    await expect(page.getByText("PDF · A4")).toBeVisible();
    const id = page.url().split("/").pop();
    await page.getByLabel("Switch to English").click();
    expect(page.url()).toContain("/en/report/" + id);
    await expect(page.getByText("Worklist and checks")).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByText("CSV", { exact: true }).click();
    const file = await download;
    expect(readFileSync((await file.path())!, "utf8")).toContain("Product");
    if (info.project.name === "chromium") {
      await page.emulateMedia({ media: "print" });
      expect((await page.pdf({ format: "A4" })).length).toBeGreaterThan(5000);
      await page.emulateMedia({ media: "screen" });
    }
    await page.getByText("Retest and compare").click();
    await page.getByText("Retest", { exact: true }).click();
    await expect(
      page.getByText("Comparison with previous report"),
    ).toBeVisible();
    await page.getByText("Account", { exact: true }).click();
    await page.getByRole("button", { name: "My reports" }).click();
    await expect(page.getByRole("dialog")).toContainText(id!.slice(0, 8));
  });
  test("18/19 • claim on original origin, read from product as the owner only", async ({
    page,
    baseURL,
  }) => {
    const id = crypto.randomUUID(),
      receipt = "a".repeat(64),
      origin = "https://webmetry.avyron.ro";
    const root = existsSync("dist/client/_wm") ? "dist/client" : "dist";
    const report: AuditReport = {
      lang: "ro",
      at: Date.now(),
      summary: "Original synthetic",
      pages: [
        {
          url: "https://service.example.org/",
          title: "Demo",
          lab: true,
          structure: true,
          html: true,
          scores: { lab: 79, access: 85, field: null, standards: 65 },
          checked: 2,
          passed: 1,
          vitals: [],
          checks: [],
          findings: [],
        },
      ],
    };
    let owner = "",
      user = "alice";
    await page.addInitScript(
      ({ id, receipt, baseURL }) => {
        if (location.origin === baseURL)
          sessionStorage.setItem("avy.audit." + id, receipt);
      },
      { id, receipt, baseURL },
    );
    await page.route("**/*", (route) => {
      const req = route.request(),
        u = new URL(req.url()),
        p = u.pathname;
      expect(req.url()).not.toContain(receipt);
      if (p.startsWith("/api/")) {
        const cors = {
          "access-control-allow-origin": req.headers().origin || origin,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "authorization,content-type",
          "access-control-allow-methods": "POST,GET",
        };
        const send = (json: unknown, status = 200) =>
          route.fulfill({ headers: cors, status, json });
        if (req.method() === "OPTIONS")
          return route.fulfill({ status: 204, headers: cors });
        if (p === "/api/auth/refresh")
          return send({ access_token: "synthetic", expires_in: 900 });
        if (p === "/api/auth/me")
          return send({
            user: { id: user },
            profile: { id: user },
            roles: ["user"],
          });
        if (p.endsWith("/history"))
          return send({ owner: user, reports: [], projects: [] });
        if (p.endsWith("/claim")) {
          expect(new URL(req.frame().url()).origin).toBe(baseURL);
          expect(req.postDataJSON()).toEqual({ receipt });
          owner = user;
          return send({ ok: true });
        }
        if (p.endsWith("/" + id))
          return owner === user
            ? send({ preview: previewReport(report), report, webmetry: true })
            : send({}, 404);
        if (p.endsWith("/offer"))
          return send({ maxPages: 3, price: 19900, copy: {} });
        return send({}, 404);
      }
      if (u.origin === origin) {
        if (p.startsWith("/_wm/")) return route.fulfill({ path: root + p });
        if (p === "/legacy/" + id)
          return route.fulfill({
            contentType: "text/html",
            path: root + "/_wm/ro.wm",
          });
      }
      return u.origin === baseURL ? route.continue() : route.abort();
    });
    await page.goto("/servicii/audit-website?report=" + id);
    await page.getByText("Deschide originalul în Webmetry").click();
    await expect(page.locator(".result")).toContainText("Original synthetic");
    expect(
      await page.evaluate(
        (id) => sessionStorage.getItem("avy.audit." + id),
        id,
      ),
    ).toBeNull();
    user = "bob";
    await page.reload();
    await expect(page.locator(".notice")).toBeVisible();
    await expect(page.locator(".result")).toHaveCount(0);
  });
  test("08/13 • annual consent, client view, private export and revocation", async ({
    page,
    browser,
  }, info) => {
    await page.goto(url);
    await expect(page.getByText(/Simulare locală/i)).toBeVisible();
    await page.fill("#url", "service.example.org");
    await page.locator(".entry button").click();
    await expect(page.locator(".result")).toContainText("200");
    const recovery = await page.evaluate(() => ({
      storage: Object.entries(sessionStorage).filter(([k]) =>
        k.startsWith("wm."),
      ),
      visible: document.cookie,
    }));
    expect(recovery.visible).not.toContain("wm_test_scan_");
    expect(recovery.storage).toHaveLength(1);
    expect(recovery.storage[0][1]).toMatch(/^\d{13}$/);
    await page.reload();
    await page.locator(".result").getByText("Cont test").click();
    await page
      .getByText("Abonament anual · 99 lei/an", { exact: true })
      .click();
    const pay = page.getByText("Simulează plata");
    await expect(pay).toBeDisabled();
    await page.getByLabel(/Sunt de acord cu reînnoirea/).check();
    await pay.click();
    await page.getByRole("button", { name: /Deblochează/ }).click();
    await page.getByText("Raport pentru client", { exact: true }).click();
    await page.getByLabel("Numele clientului").fill("Studio Test");
    await page.getByText("Salvează identitatea").click();
    await expect(
      page.getByText("Identitate salvată pentru acest raport."),
    ).toBeVisible();
    await page.getByText(/Creează link privat/).click();
    const invite = page
      .locator("p")
      .filter({ hasText: "Trimite codul separat" });
    await expect(invite).toBeVisible();
    const [href, code] = await invite.locator("code").allTextContents();
    expect(href).not.toContain(code);
    const recipient = await browser.newPage({
      viewport: { width: 1366, height: 850 },
    });
    try {
      await recipient.goto(href);
      await recipient.getByLabel("Cod de acces separat").fill(code);
      await recipient.getByText("Deschide", { exact: true }).click();
      await expect(
        recipient.getByRole("heading", { name: "Studio Test" }),
      ).toBeVisible();
      await expect(recipient.locator("body")).not.toContainText(
        /AVYRON|Webmetry/i,
      );
      await recipient.evaluate(
        readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
      );
      const contrast = await recipient.evaluate(async () => {
        const axe = (
          window as unknown as {
            axe: {
              run: (
                opts: unknown,
              ) => Promise<{ violations: { nodes: { target: string[] }[] }[] }>;
            };
          }
        ).axe;
        return (
          await axe.run({ runOnly: ["color-contrast"] })
        ).violations.flatMap((v) => v.nodes.map((n) => n.target));
      });
      expect(contrast).toEqual([]);
      await recipient.screenshot({
        path: info.outputPath("client.jpg"),
        quality: 90,
      });
      const download = recipient.waitForEvent("download");
      await recipient.getByText("CSV", { exact: true }).click();
      const body = readFileSync((await (await download).path())!, "utf8");
      expect(body).toContain("service.example.org");
      expect(body).toContain("Simulare locală");
      expect(body).not.toMatch(/AVYRON|Webmetry|shop\.example\.org/i);
      await page.getByText("Revocă linkurile").click();
      await expect(invite).toHaveCount(0);
      await recipient.reload();
      await expect(recipient.getByLabel("Cod de acces separat")).toBeVisible();
      await expect(recipient.locator(".notice")).toBeVisible();
      await expect(recipient.locator(".report")).toHaveCount(0);
    } finally {
      await recipient.close();
    }
  });
});
