import { registerStudioSession } from "./studio-account";
import { expect,test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { showFooter } from "./footer-fixtures";

const canonical = (path: string) => `https://avyron.ro${path === "/" ? "/" : path}`;

test.describe("public SEO routes", () => {
  test("a cancelled old route import cannot reload over the next navigation", async ({page}) => {
    const chunk=/\/(?:assets\/Portfolio-[^/]+\.js|src\/pages\/Portfolio\.tsx)(?:\?|$)/;
    let release!:()=>void;
    const pending=new Promise<void>(resolve=>{release=resolve;});
    let oldNavigations=0;
    page.on('request',request=>{if(request.isNavigationRequest()&&new URL(request.url()).pathname==='/portofoliu')oldNavigations++;});
    await page.route(chunk,async route=>{await pending;await route.abort('failed').catch(()=>{});});
    const requested=page.waitForRequest(chunk);
    await page.goto('/portofoliu',{waitUntil:'domcontentloaded'});
    await requested;
    await page.route('**/servicii',async route=>{await new Promise(resolve=>setTimeout(resolve,40));release();await new Promise(resolve=>setTimeout(resolve,120));await route.continue().catch(()=>{});});
    await page.goto('/servicii',{waitUntil:'domcontentloaded'});
    await expect(page).toHaveURL(/\/servicii$/);
    await expect(page.getByRole('heading',{level:1})).toHaveText('Dă formă următorului tău proiect digital.');
    expect(oldNavigations).toBe(1);
  });
  for (const path of ["/", "/servicii", "/servicii/website-prezentare-profesional"] as const) {
    test(`${path} has content and a self canonical`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical(path));
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index, follow/);
    });
  }

  test("translated pricing cross-links hreflang", async ({ page }) => {
    await page.goto("/en/services");
    await expect(page.locator('link[hreflang="ro"]')).toHaveAttribute("href", "https://avyron.ro/servicii");
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute("href", "https://avyron.ro/en/services");
  });

  test("fixed commercial prices start in RON and persist the selected currency", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    await page.route("**/api/public/exchange-rate", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          base: "EUR",
          quote: "RON",
          rate: 5.1,
          referenceDate: "2026-08-28",
          fetchedAt: Date.now(),
          provider: "European Central Bank",
          sourceUrl: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
          status: "fresh",
        },
      }),
    }));

    const rateReady = page.waitForResponse(response => response.url().endsWith("/api/public/exchange-rate") && response.ok());
    await page.goto("/servicii/website-prezentare-profesional");
    await rateReady;
    const switcher = page.getByTestId("currency-switch").first();
    await expect(switcher.getByRole("button", { name: "Schimbă moneda (activă: RON)" })).toBeVisible();
    await expect(page.getByTestId("product-hero-facts")).toContainText(/1[.\s]?450 RON/);
    await switcher.getByRole("button", { name: "Schimbă moneda (activă: RON)" }).click();
    await expect(switcher.getByRole("button", { name: "Schimbă moneda (activă: EUR)" })).toBeVisible();
    await expect(page.getByTestId("product-hero-facts")).toContainText(/280 €/);
    await page.reload();
    await expect(switcher.getByRole("button", { name: "Schimbă moneda (activă: EUR)" })).toBeVisible();
  });

  test("the services overview exposes the catalogue and preserves the footer navigation", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/api/public/service-pages/**", route => route.fulfill({ json: { values: {} } }));
    await page.goto("/servicii");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dă formă următorului tău proiect digital.");
    await expect(page.getByTestId("currency-switch")).toHaveCount(0);
    await expect(page.getByTestId("services-list")).toBeVisible();

    await expect(page.getByTestId("subscriptions-teaser")).toHaveCount(0);
    await expect(page.locator("#abonamente")).toHaveCount(0);
    const hero = page.locator(".services-overview-hero");
    await expect.poll(() => hero.locator("img").evaluate((image: HTMLImageElement) => image.currentSrc))
      .toContain("studio-mobile");
    await hero.getByRole("link", { name: "Vezi serviciile" }).click();
    await expect(page).toHaveURL(/#servicii-lista$/);
    const footer = await showFooter(page);
    await expect(footer.getByRole("link", { name: "Servicii", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(footer.getByRole("link", { name: "Abonamente", exact: true })).toHaveAttribute("href", "/mentenanta-si-colaborari");
  });

  test("the legacy care-plans route redirects to maintenance and partnerships", async ({ page }) => {
    await page.goto("/pachete-mentenanta");
    await expect(page).toHaveURL(/\/mentenanta-si-colaborari$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/mentenanta-si-colaborari");
    await expect(page.getByRole("heading", { level: 1, name: "Abonamente pentru proiecte digitale", exact: true })).toBeVisible();
  });

  test("homepage displays the approved hero and services wording", async ({ page }) => {
    // Persistent sidebar/two-pane contract; responsive counterparts set narrow viewports.
    await page.setViewportSize({width:1440,height:960});
    await page.goto("/#cta");

    await expect(page.getByText("Prezență digitală care lucrează pentru tine", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Soluții digitale care extind online activitatea automatizând procesele.",
      }),
    ).toBeVisible();
    await expect(page.getByText("Proiectăm experiențe digitale rafinate, performante, scalabile și optimizate pentru conversie — gândite să transforme fiecare vizită într-o oportunitate reală.", { exact: true })).toBeVisible();
    await expect(page.getByText("Soluții digitale gândite pentru rezultate", { exact: true })).toBeVisible();
    await expect(page.getByText("Agenție web din Iași · proiecte în România și UE", { exact: true })).toHaveCount(0);
    const serviceList = page.getByTestId("service-list");
    await expect(serviceList.getByRole("link").first()).toBeVisible();
    await expect(serviceList).toHaveCSS("display", "block");
    await expect(serviceList.getByRole("link", { name: /Automatizări și AI/ })).toHaveCount(0);
    await expect(serviceList.getByRole("link", { name: /Logo Profesional 3D/ })).toHaveCount(0);
    const allServices = serviceList.getByRole("button", { name: "Vezi toate serviciile" });
    await expect(allServices).toHaveAttribute("aria-expanded", "false");
    await allServices.click();
    await expect(serviceList.getByRole("link", { name: /Automatizări și AI/ })).toBeVisible();
    await expect(serviceList.getByRole("link", { name: /Audit Website/ })).toBeVisible();
    await expect(serviceList.getByRole("link", { name: "Vezi detalii servicii" })).toHaveAttribute("href", "/servicii");

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const desktopNav = page.locator("header[data-home-header] nav ul");
    await expect(desktopNav.locator("li")).toHaveText(["Servicii", "Studio", "Produse", "Abonamente", "Unelte", "Despre noi", "Blog"]);
    await expect(page.locator("header").getByRole("link", { name: "Exemplu Gratuit", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Messenger Facebook" })).toHaveCount(0);

    const hero = page.locator("#hero");
    const navDate = page.locator("header").getByTestId("nav-date");
    await expect(navDate).toBeVisible();
    await expect(navDate).not.toContainText(/\d{2}:\d{2}:\d{2}/);
    await expect(hero.getByTestId("local-date-time")).toHaveCount(0);
    await expect(hero.getByRole("link", { name: /Solicită ofertă.*Personalizată/ })).toHaveAttribute("href", "/configurator");
    await expect(hero.getByTestId("hero-quick-links").getByRole("link", { name: "Servicii", exact: true })).toHaveAttribute("href", "/servicii");
    await expect(hero.getByTestId("hero-quick-links").getByRole("link")).toHaveCount(1);

    const servicesCard = page.getByTestId("services-examples-card");
    const studioCard = page.getByTestId("studio-card");
    const productsCard = page.getByTestId("products-card");
    const toolsCard = page.getByTestId("tools-card");
    await servicesCard.scrollIntoViewIfNeeded();
    await expect(servicesCard).toHaveAttribute("href", "/servicii");
    await expect(servicesCard).toContainText("Servicii");
    await expect(servicesCard).not.toContainText("câteva exemple");
    await expect(studioCard).toHaveAttribute("href", "/studio");
    await expect(productsCard).toHaveAttribute("href", "/produse");
    await expect(toolsCard).toHaveAttribute("href", "/unelte");
    await expect(page.locator("#descopera-avyron a")).toHaveCount(4);
    await expect(page.locator("#descopera-avyron a").last()).toHaveAttribute("href", "/unelte");
    await expect(page.getByTestId("about-card")).toHaveCount(0);
    const cardsBox = await servicesCard.boundingBox();
    const ctaBox = await page.locator("#cta").boundingBox();
    expect(cardsBox?.y).toBeGreaterThan(ctaBox?.y ?? 0);
  });

  test("homepage turns the selected field into website, app and AI device stages", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "avyron-cookie-consent-v2",
        JSON.stringify({ necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12" }),
      );
    });
    await page.goto("/#exemple");
    const examples = page.locator("#exemple");
    const showcase = examples.getByTestId("industry-device-showcase");
    // Prerender uses reduced motion. Wait for the interactive scene before scrolling.
    await expect(showcase).toHaveAttribute("data-motion", "full");
    await showcase.scrollIntoViewIfNeeded();

    await expect(page.getByRole("heading", { name: "Alege domeniul tău și vezi cum ar arăta." })).toHaveCount(1);
    await showcase.getByRole("button", { name: /Website$/ }).click();
    await expect(showcase).toHaveAttribute("data-active-stage", "laptop");
    await examples.getByRole("button", { name: "Domenii", exact: true }).click();
    await examples.getByRole("button", { name: /Restaurante & cafenele/ }).click();
    await expect(showcase).toHaveAttribute("data-domain", "resto");
    await expect(showcase.getByRole("heading", { name: "O masă bună. O seară de ținut minte.", exact: true })).toBeVisible();
    await expect(showcase.locator(".domain-notes li")).toHaveCount(6);
    // The former standalone domain card must not survive outside the scroll scene.
    await expect(examples.locator("article")).toHaveCount(0);
    await expect(showcase.getByRole("link", { name: "Serviciul Website" })).toHaveAttribute("href", "/servicii/website-prezentare-profesional");

    await showcase.getByRole("button", { name: /Aplicație$/ }).click();
    await expect(showcase).toHaveAttribute("data-active-stage", "phone");
    await expect(showcase.getByRole("link", { name: "Aplicații și platforme" })).toHaveAttribute("href", "/servicii/aplicatii-si-platforme");
    const stickyFrame = showcase.locator(":scope > div").first();
    await expect.poll(async () => stickyFrame.evaluate((element) => {
      const frame = element.getBoundingClientRect();
      return frame.top >= 0 && frame.top <= 81 && frame.bottom >= window.innerHeight - 1;
    })).toBe(true);

    await showcase.getByRole("button", { name: /Automatizări$/ }).click();
    await expect(showcase).toHaveAttribute("data-active-stage", "tablet");
    await expect(showcase.getByRole("link", { name: "Automatizări și AI" })).toHaveAttribute("href", "/servicii/automatizari-si-ai");

    await page.goto("/en#exemple");
    const englishExamples = page.locator("#exemple");
    const englishShowcase = englishExamples.getByTestId("industry-device-showcase");
    await expect(englishShowcase).toHaveAttribute("data-motion", "full");
    await englishShowcase.scrollIntoViewIfNeeded();
    await expect(page.getByRole("heading", { name: "Pick your industry and see how it would look." })).toHaveCount(1);
    await expect(englishShowcase.getByRole("button", { name: /Automations$/ })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/#domenii");
    const mobileShowcase = page.getByTestId("industry-device-showcase");
    await expect(mobileShowcase).toHaveAttribute("data-motion", "full");
    await expect(mobileShowcase).toBeInViewport();
    await mobileShowcase.getByRole("button", { name: /Automatizări$/ }).click();
    await expect(mobileShowcase).toHaveAttribute("data-active-stage", "tablet");
    await expect(mobileShowcase.getByRole("button", { name: "Chatbot AI pentru site și WhatsApp" })).toBeInViewport();
    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(horizontalOverflow).toBeLessThanOrEqual(1);
  });

  test("homepage Studio carousel opens the three logo routes", async ({ page }) => {
    await page.goto("/#logo-studio");
    const studio = page.locator("#avy-studio");
    await expect(studio.getByText("Exportul unui logo 2D standard", { exact: false })).toHaveCount(0);
    await expect(studio.getByRole("heading", { name: "AVY Studio", exact: true })).toBeVisible();
    await expect(studio.getByRole("link", { name: "Explorează AVY Studio" })).toHaveAttribute("href", "/studio");
    const logo = studio.getByRole("link", {name: "Creează un logo · Logo profesional"});
    await expect(logo).toHaveAttribute("href", "/logo-profesional");
    await logo.click();
    await expect(page.locator("#logo-workshops").getByRole("link", {name:"Deschide atelierul 2D"})).toBeVisible();
    await expect(page.locator("#logo-workshops").getByRole("link", {name:"Explorează atelierul 3D"})).toHaveAttribute("href", "/produse/logo/logo-studio-3d");
    await expect(page.locator("#logo-workshops article")).toHaveCount(3);
    await expect(page.locator("#logo-workshops")).toContainText(/75(?:,00)? RON/);
    await expect(page.locator("#logo-workshops").getByRole("link", { name: "Cere o ofertă pentru logo" })).toHaveAttribute("href", "#logo-request");
    await expect(page.getByText("Direcție creativă cu AI",{exact:true})).toHaveCount(0);
  });

  test("About stays indexable and the portfolio has its own canonical page", async ({ page }) => {
    await page.setViewportSize({width:1440,height:960});
    // The static preview server does not emulate the public D1 carousel API.
    await page.route("**/api/public/example-carousels/premium-website", route => route.fulfill({
      json: { config: JSON.parse(readFileSync("src/shared/exampleCarouselDefaults.json", "utf8")) },
    }));
    await page.goto("/despre-noi");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/despre-noi");
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute("href", "https://avyron.ro/en/about");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("soluții digitale");
    await expect(page.getByText("AVYRON este brandul DIGITAL ECOTECH SOLUTIONS S.R.L.")).toBeVisible();
    await expect(page.getByText("Cybersecurity", { exact: true })).toBeVisible();
    await expect(page.getByText("QA Testing", { exact: true })).toBeVisible();
    await expect(page.getByText("Vibe Development", { exact: true })).toBeVisible();
    if ((page.viewportSize()?.width ?? 1280) >= 640) {
      await expect(page.locator("header").getByRole("link", { name: "Bibliotecă", exact: true })).toHaveAttribute("href", "/biblioteca");
    }
    await expect(page.getByRole("link", { name: "Vezi biblioteca", exact: true })).toHaveAttribute("href", "/biblioteca");
    await expect(page.locator("footer").getByRole("link", { name: /Vezi portofoliul/ })).toHaveAttribute("href", "/portofoliu");

    await page.goto("/en/about");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/en/about");
    await expect(page.locator('link[hreflang="ro"]')).toHaveAttribute("href", "https://avyron.ro/despre-noi");
    await expect(page.getByText("AVYRON is the brand of DIGITAL ECOTECH SOLUTIONS S.R.L.")).toBeVisible();

    await page.goto("/portofoliu");
    await expect(page).toHaveURL(/\/portofoliu$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/portofoliu");
    await expect(page.locator("#portfolio-title")).toBeVisible();

    await page.goto("/despre-si-portofoliu");
    await expect(page).toHaveURL(/\/servicii\/website-prezentare-profesional#portofoliu$/);
  });

  test("footer stays compact and publishes the approved navigation and ANPC link", async ({ page }) => {
    await page.goto("/");
    // The landing sections hydrate progressively. Wait for their reserved
    // layout before jumping to the bottom, otherwise scrollTo can run while
    // the prerendered body is still only one viewport tall.
    await page.waitForFunction(() => document.body.scrollHeight > window.innerHeight * 2);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const footer = await showFooter(page);
    const primaryRow = footer.getByTestId("footer-primary-row");
    const primaryRowBox = await primaryRow.boundingBox();
    expect(primaryRowBox?.width).toBeLessThanOrEqual(1024);
    await expect(footer.getByRole("link", { name: /Exemplu Gratuit.*Personalizat/ })).toHaveCount(0);
    const footerNavLinks = footer.locator(".avy-footer-pills a");
    await expect(footerNavLinks).toHaveCount(12);
    await expect(footer.getByRole('link',{name:'Parteneri',exact:true})).toHaveAttribute('href','/parteneri');
    await expect(footer.locator('a[href^="/exemple/"]')).toHaveCount(0);
    expect(await footerNavLinks.allTextContents()).toEqual(["Parteneri", "Produse", "Servicii", "Studio", "Configurator", "Bibliotecă", "Blog", "Portofoliu", "Despre noi", "Unelte", "Cariere", "Abonamente"]);
    await expect(footer.getByRole("link", { name: "Contact", exact: true })).toHaveCount(0);
    const cookieButton = footer.getByRole("button", { name: "Setări cookie", exact: true });
    const termsLink = footer.getByRole("link", { name: "Termeni de utilizare", exact: true });
    await expect(termsLink).toHaveAttribute("href", "/termeni");
    const legalLabels = await footer.locator("nav a, nav button").allTextContents();
    expect(legalLabels.indexOf("Setări cookie")).toBeLessThan(legalLabels.indexOf("Termeni de utilizare"));
    await expect(footer.getByRole("link", { name: /ANPC/ })).toHaveAttribute("href", "https://reclamatiisal.anpc.ro/");
    await expect(footer.locator('img[src="/anpc-sal-pictograma.png"]')).toBeVisible();
    await expect(footer.getByRole("link", { name: "E-mail AVYRON", exact: true })).toHaveAttribute("href", "mailto:contact@avyron.ro");
    await expect(footer.getByRole("link", { name: "Apelează-ne", exact: true })).toHaveAttribute("href", "tel:+40734605055");
    await expect(footer.locator(".avy-footer-login")).toHaveAttribute("href", "/auth");
    await expect(footer.getByText("Instagram", { exact: true })).toHaveCount(0);
    await expect(footer.getByText("Facebook", { exact: true })).toHaveCount(0);
    await expect(footer.getByText("TikTok", { exact: true })).toHaveCount(0);
    await expect(footer.getByText("LinkedIn", { exact: true })).toHaveCount(0);
    await expect(footer.getByText("Proces", { exact: true })).toHaveCount(0);
    await expect(footer.getByText("Întrebări frecvente", { exact: true })).toHaveCount(0);
  });

  test("footer legal actions stay in their established order on one row", async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      await showFooter(page);
      const call = page.getByRole("link", { name: "Apelează-ne", exact: true });
      expect(await call.evaluate((el) => {
        const label = document.createRange();
        label.selectNodeContents(el.lastChild!);
        return label.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth;
      }), `Phone label must fit on one line at ${width}px`).toBe(true);
      const row = page.getByTestId("footer-legal-row");
      await row.scrollIntoViewIfNeeded();
      const actions = row.locator("a, button");
      await expect(actions).toHaveCount(3);
      expect((await actions.allTextContents()).map((label) => label.trim())).toEqual([
        "Confidențialitate & GDPR",
        "Setări cookie",
        "Termeni de utilizare",
      ]);
      const boxes = await actions.evaluateAll((elements) => elements.map((element) => {
        const { top, right, left } = element.getBoundingClientRect();
        return { top, right, left };
      }));
      expect(boxes.every((box) => Math.abs(box.top - boxes[0].top) < 1)).toBe(true);
      expect(boxes[0].right).toBeLessThanOrEqual(boxes[1].left + 1);
      expect(boxes[1].right).toBeLessThanOrEqual(boxes[2].left + 1);
      expect(await row.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
  });

  test("footer contact, visitor access and contextual actions remain accessible", async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    for (const [path, primary] of [["/", null], ["/servicii", /Cere ofertă personalizată/], ["/servicii/website-prezentare-profesional", /Discutăm despre proiectul tău/], ["/cariere", null], ["/termeni", null]] as const) {
      await page.goto(path);
      const footer = await showFooter(page);
      const actions = footer.getByTestId("footer-contact-actions").locator("a");
      await expect(actions).toHaveCount(primary ? 4 : 3);
      await expect(footer.locator(".avy-footer-whatsapp")).toHaveAttribute("href", "https://wa.me/40734605055");
      if (primary) await expect(footer.locator('.avy-footer-cta')).toContainText(primary);
      await expect(footer.locator('.avy-footer-phone')).toHaveAttribute("href", "tel:+40734605055");
      await expect(footer.locator(".avy-footer-email")).toHaveAttribute("href", "mailto:contact@avyron.ro");
      expect(await footer.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
      const utility = footer.getByTestId("footer-utility-row").locator("a");
      await expect(utility).toHaveCount(2);
      await utility.first().scrollIntoViewIfNeeded();
      const box = (await utility.first().boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      await expect.poll(async () => {
        await utility.first().scrollIntoViewIfNeeded();
        return utility.first().evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
        });
      }, {message:`${path}: SAL link must remain accessible`,timeout:8000}).toBe(true);
    }
  });

  for (const [path, title, status, home, portfolio] of [
    ["/cariere", "Cariere la AVYRON", "Momentan nu recrutăm", "/", "/portofoliu"],
    ["/en/careers", "Careers at AVYRON", "We’re not hiring at the moment", "/en", "/en/portfolio"],
  ]) {
    test(`paused hiring and complete navigation on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
      await expect(page.getByText(status, { exact: true })).toBeVisible();
      await expect(page.locator('a[href="#candidatura"], a[href^="mailto:"][href*="subject="]')).toHaveCount(0);
      await expect(page.locator(`section a[href="${portfolio}"]`)).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      const footer = await showFooter(page);
      const links = footer.locator(".avy-footer-pills a");
      await expect(links).toHaveCount(12);
      await expect(links.nth(10)).toHaveAttribute("href", home);
      await expect(footer.locator(".avy-footer-cta")).toHaveCount(0);
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate(() => document.fonts.ready);
        const rows = await links.evaluateAll(items => items.map(item => item.offsetTop));
        expect(new Set(rows).size).toBe(4);
        expect(rows.filter(y => y === rows[11])).toHaveLength(3);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    });
  }

  test("cookie preference switches stay correctly aligned on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem(
        "avyron-cookie-consent-v2",
        JSON.stringify({ necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12" }),
      );
    });
    await page.goto("/termeni");
    const footer = page.locator("footer");
    await footer.scrollIntoViewIfNeeded();
    await footer.getByRole("button", { name: "Setări cookie", exact: true }).click();

    const dialog = page.getByRole("dialog", { name: "Setări cookies" });
    await expect(dialog.getByRole("link", { name: "Politica de cookies", exact: true })).toHaveAttribute("href", "/politica-cookies");
    const switches = dialog.getByRole("switch");
    await expect(switches).toHaveCount(3);
    const geometry = async (index: number) => {
      const track = (await switches.nth(index).boundingBox())!;
      const thumb = (await switches.nth(index).locator("span").boundingBox())!;
      expect(thumb.x).toBeGreaterThanOrEqual(track.x);
      expect(thumb.x + thumb.width).toBeLessThanOrEqual(track.x + track.width);
      return { track, thumb };
    };

    const necessary = await geometry(0);
    const analyticsOff = await geometry(1);
    await geometry(2);
    expect(necessary.thumb.x + necessary.thumb.width / 2).toBeGreaterThan(necessary.track.x + necessary.track.width / 2);
    expect(analyticsOff.thumb.x + analyticsOff.thumb.width / 2).toBeLessThan(analyticsOff.track.x + analyticsOff.track.width / 2);

    await switches.nth(1).click();
    await expect(switches.nth(1)).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => (await switches.nth(1).locator("span").boundingBox())!.x).toBeGreaterThan(analyticsOff.thumb.x + 10);
    await geometry(1);
  });

  test("cookie policy is bilingual and reuses the current preference panel", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    await page.goto("/politica-cookies");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Controlul rămâne la tine");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/politica-cookies");
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await expect(page.getByText("avyron-cookie-consent-v2", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Gestionează preferințele" }).click();
    await expect(page.getByRole("dialog", { name: "Setări cookies" })).toBeVisible();

    await page.goto("/en/cookie-policy");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("You stay in control");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/en/cookie-policy");
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  });

  test("terms pages remain public in both languages", async ({ page }) => {
    await page.goto("/termeni");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Termeni clari");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/termeni");
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await expect(page.getByRole("heading", { level: 2, name: "Drepturile consumatorilor" })).toBeVisible();
    await expect(page.getByRole("link", { name: "ANPC · SAL" })).toHaveAttribute("href", "https://reclamatiisal.anpc.ro/");
    expect(await page.locator("#ld-graph").textContent()).toContain("WebPage");

    await page.goto("/en/terms");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/en/terms");
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await expect(page.getByRole("heading", { level: 2, name: "Consumer rights" })).toBeVisible();
  });

  test("terms page has no horizontal overflow on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/termeni");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  });

  test("Avyron brand links return to the homepage hero from inner pages", async ({ page }) => {
    for (const path of ["/servicii", "/despre-noi", "/portofoliu", "/gdpr", "/auth"]) {
      await page.goto(path);
      const brand = page.locator('a[href="/#hero"], a[href="/en#hero"]').filter({ hasText: /Avyron/i }).first();
      await expect(brand).toHaveAttribute("href", /\/(?:en)?#hero$/);
    }
  });

  test("audit launches the compliance scanner from services and legacy links", async ({ page }) => {
    await page.goto("/servicii");
    await page.getByRole("link", { name: "Scanează website-ul", exact: true }).click();
    await expect(page.getByLabel("Adresa website-ului")).toBeVisible();
    await page.goto("/produse/audit-website");
    await expect(page.getByLabel("Adresa website-ului")).toBeVisible();
  });

  test("audit and product detail layouts stay compact on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/servicii");

    const audit = page.getByTestId("free-audit-card");
    await expect(audit.getByRole("heading", { name: "Audit de conformitate website", exact: true })).toBeVisible();
    await expect(page.getByTestId("audit-coverage-list").locator("li")).toHaveCount(5);
    expect((await audit.boundingBox())!.height).toBeLessThan(500);

    for (const path of [
      "/servicii/identitate-social-media",
      "/servicii/magazin-online",
      "/servicii/automatizari-si-ai",
      "/servicii/aplicatii-si-platforme",
    ]) {
      await page.goto(path);

      expect(await page.getByRole("heading", { level: 1 }).evaluate((node) => getComputedStyle(node).textAlign)).toBe("center");

      const actions = page.getByTestId("product-hero-actions").locator("a");
      await expect(actions).toHaveCount(2);
      const actionBoxes = await actions.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
      expect(Math.abs(actionBoxes[0].y - actionBoxes[1].y)).toBeLessThan(1);
      expect(actionBoxes[0].right).toBeLessThanOrEqual(actionBoxes[1].left);

      const facts = page.getByTestId("product-hero-facts").locator(":scope > div");
      await expect(facts).toHaveCount(3);
      const factBoxes = await facts.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
      expect(Math.max(...factBoxes.map((box) => box.y)) - Math.min(...factBoxes.map((box) => box.y))).toBeLessThan(1);

      const related = page.getByTestId("related-product-list").locator("a");
      expect(await related.count()).toBeGreaterThanOrEqual(5);
      await expect(page.getByTestId("related-product-list")).not.toContainText(/Audit (Produs Digital|Website)/i);
      expect((await related.first().boundingBox())!.height).toBeLessThanOrEqual(70);
    }
  });

  test("real blog article owns canonical and BlogPosting schema", async ({ page }) => {
    const path = "/blog/importanta-website-afacere-2026";
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical(path));
    const graph = await page.locator("#ld-graph").textContent();
    expect(graph).toContain("BlogPosting");
    expect(graph).not.toContain("#importanta-website-afacere-2026");
    await expect(page.getByRole("heading", { level: 2, name: "Ce face un website util, nu doar frumos" })).toBeVisible();
  });

  test("blog landing uses a balanced editorial hierarchy", async ({ page }) => {
    await page.goto("/blog");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("produse digitale");
    await expect(page.locator('[data-blog-card="lead"]')).toHaveCount(1);
    await expect(page.locator('[data-blog-card="compact"]')).toHaveCount(2);
    expect(await page.locator('[data-blog-card="standard"]').count()).toBeGreaterThanOrEqual(3);
    await expect(page.getByTestId("blog-filter-console")).toBeVisible();
  });

  for (const [path, title, query, reset] of [
    ["/blog", "Ghiduri pentru produse digitale", "rezervari directe", "Resetează filtrele"],
    ["/en/blog", "Field guides to digital products", "direct booking enquiries", "Reset filters"],
  ] as const) test(`blog guide and search work on mobile at ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.locator(".insights-guide")).toHaveAttribute("href", path + "/seo-2026-google-ai-search");
    await expect(page.locator(".insights-guide")).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.locator(".insights-book").evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await page.getByTestId("page-back-link").first().click({ trial: true });
    const search = page.locator("#blog-search");
    await search.fill(query);
    await expect(page.locator("[data-blog-card]")).toHaveCount(1);
    await expect(page.locator("[data-blog-card] h2 a")).toHaveAttribute("href", path + "/site-pensiune-rezervari-directe-2026");
    await page.locator("#blog-category-filter").selectOption("security");
    await expect(page.locator("[data-blog-card]")).toHaveCount(0);
    await page.getByRole("button", { name: reset }).click();
    await expect(search).toHaveValue("");
    await expect(page.locator("#blog-category-filter")).toHaveValue("all");
    await expect(page.locator('[data-blog-card="lead"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("public service pages do not expose internal billing providers", async ({ page }) => {
    await page.goto("/servicii");
    await expect(page.getByText("Modalități de plată flexibile")).toBeVisible();
    const publicCopy = await page.locator("body").innerText();
    expect(publicCopy).not.toMatch(/Oblio|Stripe|Revolut Pay/i);
    expect(publicCopy).toContain("Procesatorul este afișat numai în checkout");
  });

  test("English privacy and editorial pages apply their search policies", async ({ page }) => {
    await page.goto("/en/privacy");
    await expect(page.getByRole("heading", { level: 2, name: "Legal identity and collaboration structure" })).toBeVisible();
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");

    await page.goto("/en/blog/importanta-website-afacere-2026");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /^index, follow/);
    await expect(page.getByRole("heading", { level: 2, name: "What makes a website useful, not merely attractive" })).toBeVisible();
    await expect(page.locator('link[hreflang="ro"]')).toHaveAttribute("href", "https://avyron.ro/blog/importanta-website-afacere-2026");
  });

  test("article exposes complete native and network sharing actions", async ({ page }) => {
    await page.goto("/blog/importanta-website-afacere-2026");
    await expect(page.getByRole("button", { name: "Distribuie" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Distribuie pe Facebook" }).first()).toHaveAttribute("href", /facebook\.com\/sharer/);
    await expect(page.getByRole("link", { name: "Distribuie pe LinkedIn" }).first()).toHaveAttribute("href", /linkedin\.com\/sharing/);
    await expect(page.getByRole("link", { name: "Distribuie pe WhatsApp" }).first()).toHaveAttribute("href", /wa\.me/);
    await expect(page.getByRole("button", { name: "Copiază linkul" })).toHaveCount(0);
    await expect(page.getByTestId("article-share-row").first()).toHaveCSS("flex-wrap", "nowrap");
    await expect(page.locator(".article-copy p").first()).toHaveCSS("text-align", (page.viewportSize()?.width ?? 1280) < 640 ? "left" : "justify");
  });

  test("AI Act article is an individual bilingual, indexable publication", async ({ page }) => {
    const slug = "ai-act-reguli-transparenta-2-august-2026";
    await page.goto(`/blog/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("AI Act după 2 august 2026");
    await expect(page.getByRole("heading", { level: 2, name: "Ce ar trebui să facă o afacere acum" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Întrebările și răspunsurile oficiale/ })).toHaveAttribute("href", /digital-strategy\.ec\.europa\.eu/);
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute("href", `https://avyron.ro/en/blog/${slug}`);
  });

  test("mobile landing and article controls remain compact and fluid", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({ necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12" })));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const navDate = page.locator("header").getByTestId("nav-date");
    await expect(navDate).toBeVisible();
    const dateBox = await navDate.boundingBox();
    expect(dateBox!.x).toBeGreaterThanOrEqual(0);
    expect(dateBox!.x + dateBox!.width).toBeLessThanOrEqual(390);

    await expect(page.getByTestId("hero-quick-links")).toBeVisible();
    expect(await page.locator("html").evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);

    const serviceList = page.getByTestId("service-list");
    await expect(serviceList.getByRole("link").first()).toBeVisible();
    // All 8 services are available without trapping the page inside a nested scroll region.
    await expect(serviceList.locator("div.overflow-y-auto")).toHaveCount(0);

    await page.getByRole("button", { name: "Meniu" }).click();
    const menu = page.getByTestId("mobile-nav-menu");
    await expect(menu.getByRole("link", { name: "Produse" })).toHaveAttribute("href", "/produse");
    await expect(menu.getByRole("link", { name: /Exemplu Gratuit.*Personalizat/ })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Despre noi", exact: true })).toHaveAttribute("href", "/despre-noi");
    const menuLabels = await menu.locator("a").evaluateAll((links) => links.map((link) => link.textContent?.trim()).filter(Boolean));
    expect(menuLabels.slice(0, 7)).toEqual(["Servicii", "Studio", "Produse", "Abonamente", "Unelte", "Despre noi", "Blog"]);
    expect(menuLabels.slice(7)).toEqual(["Parteneri", "Portofoliu", "Conectează-te / Înregistrează-te", "Apel", "Email", "WhatsApp"]);
    expect(menuLabels).not.toContain("FAQ");

    await page.mouse.click(4, 700);
    await expect(menu).toBeHidden();
    await page.getByRole("button", { name: "Meniu" }).click();

    await menu.getByRole("link", { name: "Unelte", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Unelte AVYRON", exact: true })).toBeVisible();
    await page.goto("/#cta");
    // At the contact anchor the floating shortcuts may yield to the footer.
    const enquiry = page.locator("#cta form");
    await expect(enquiry.locator('input[type="email"]')).toBeVisible();
    await expect(enquiry.locator('button[type="submit"]')).toBeVisible();
    const background = await page.getByTestId("cta-visual-panel").evaluate((node) => getComputedStyle(node).backgroundImage);
    expect(background).toContain("gradient");

    await page.goto("/blog/ai-act-reguli-transparenta-2-august-2026");
    const shareRow = page.getByTestId("article-share-row").first();
    expect(await shareRow.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    await expect(page.getByRole("button", { name: "Copiază linkul" })).toHaveCount(0);
    expect(await page.locator(".article-copy p").first().evaluate((node) => getComputedStyle(node).textAlign)).toBe("left");
  });

  test("unknown routes render the 404 experience", async ({ page }) => {
    await page.goto("/route-that-does-not-exist");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("every secondary page exposes the shared responsive back control", async ({ page }) => {
    test.setTimeout(180_000);
    const secondaryRoutes = [
      "/gdpr", "/en/privacy", "/termeni", "/en/terms",
      "/servicii", "/en/services",
      "/servicii/website-prezentare-profesional", "/servicii/identitate-social-media",
      "/servicii/magazin-online", "/servicii/aplicatii-si-platforme",
      "/servicii/automatizari-si-ai", "/servicii/qa-testing-web-mobile",
      "/pachete-mentenanta", "/en/care-plans",
      "/despre-noi", "/en/about", "/portofoliu", "/en/portfolio",
      "/exemple/flawlesstudio", "/exemple/retuvo",
      "/blog", "/en/blog", "/blog/importanta-website-afacere-2026",
      "/examples/cofetariadulcedor.ro",
      "/auth", "/forgot-password", "/reset-password",
      "/403", "/500", "/mentenanta", "/offline", "/unsubscribe",
      "/route-that-does-not-exist",
    ] as const;

    for (const path of secondaryRoutes) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const back = page.getByTestId("page-back-link").first();
      // Legacy routes redirect in the client when the preview server is used.
      // Allow the lazy service page to finish hydrating under parallel load.
      await expect(back, `${path} must expose the shared back control`).toBeVisible({ timeout: 10_000 });
      await expect(back).toHaveClass(/rounded-full/);
      await expect(back.locator("svg")).toBeVisible();
      expect(await back.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), `${path} back control must not overflow`).toBe(true);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/despre-noi", "/blog", "/servicii/website-prezentare-profesional", "/auth"] as const) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const back = page.getByTestId("page-back-link").first();
      await expect(back).toBeVisible();
      const box = await back.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }
  });
});

test.describe("forms and authentication", () => {
  test("staff can retry a temporary-password error and submit the replacement with Enter", async ({ page }) => {
    let signedIn = true;
    const temporary = "Synthetic-Temporary-2026!";
    const replacement = "Synthetic-Replacement-2026!";
    await page.route("**/api/auth/refresh", (route) => signedIn
      ? route.fulfill({ json: { access_token: "password-gate-fixture", expires_in: 900 } })
      : route.fulfill({ status: 204 }));
    await page.route("**/api/auth/me", (route) => route.fulfill({
      json: {
        user: { id: "password-gate", email: "staff@example.test", must_change_password: 1 },
        profile: { id: "password-gate" }, roles: ["staff"],
      },
    }));
    await page.route("**/api/auth/change-password/verify", (route) => {
      if (route.request().postDataJSON().currentPassword !== temporary)
        return route.fulfill({ status: 403, json: { error: { message: "Parola curentă nu este corectă." } } });
      return route.fulfill({ json: { proof: "synthetic-password-proof" } });
    });
    await page.route("**/api/auth/change-password", async (route) => {
      expect(route.request().postDataJSON()).toEqual({
        proof: "synthetic-password-proof", newPassword: replacement,
      });
      signedIn = false;
      await route.fulfill({ json: { ok: true } });
    });
    await page.route("**/api/auth/logout", (route) => route.fulfill({ json: { ok: true } }));
    await page.goto("/profil");
    await page.getByLabel("Parola temporară", { exact: true }).fill("Wrong-Synthetic-Password!");
    await page.getByLabel("Parola nouă", { exact: true }).fill(replacement);
    const confirmation = page.getByLabel("Confirmă parola nouă");
    await confirmation.fill(replacement);
    await confirmation.press("Enter");
    await expect(page.getByText("Parola curentă nu este corectă.")).toBeVisible();
    await page.getByLabel("Parola temporară", { exact: true }).fill(temporary);
    await confirmation.press("Enter");
    await expect(page).toHaveURL(/\/auth$/);
  });

  for (const entry of ["/staff", "/admin"]) test(`${entry} opens the staff form with a persistent session by default`, async ({ page }) => {
    await page.goto(entry);
    await expect(page).toHaveURL(new RegExp(`${entry}$`));
    await expect(page.getByRole("heading", { name: "Bine ai revenit în echipă" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Înregistrează-te" })).toHaveCount(0);
    const staySignedIn = page.getByRole("checkbox", { name: "Menține-mă conectat" });
    await expect(staySignedIn).toBeChecked();
    await expect(page.getByText("sesiunea staff expiră după cel mult 7 zile", { exact: false })).toBeVisible();
    await staySignedIn.uncheck();
    await expect(staySignedIn).not.toBeChecked();
  });

  test("the client sign-in fits on a small phone without exposing staff access", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/auth");
    const fields = page.locator("#li-identifier, #li-pass");
    await expect(fields.first()).toHaveAccessibleName("E-mail, nume de utilizator sau telefon");
    await expect(fields.first()).toBeInViewport();
    await expect(fields.last()).toBeInViewport();
    await expect(page.getByRole("button", { name: "Conectează-te", exact: true })).toBeInViewport({ ratio: 1 });
    await expect(page.getByText(/Faci parte din echipă|Acces staff/i)).toHaveCount(0);
    const panel = page.locator(".auth-panel");
    await expect(panel).toBeVisible();
    await expect(page.locator(".auth-scene")).toHaveAttribute("aria-hidden", "true");
    for (const field of await fields.all()) {
      const fieldBox = (await field.boundingBox())!;
      const panelBox = (await panel.boundingBox())!;
      expect(fieldBox.x).toBeGreaterThan(panelBox.x);
      expect(fieldBox.x + fieldBox.width).toBeLessThan(panelBox.x + panelBox.width);
    }
  });

  test("mobile registration keeps the form anchored and submits the chosen account category in English", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false, savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));
    let submitted: Record<string, unknown> | undefined;
    await page.route("**/api/auth/signup", async (route) => {
      submitted = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: 202, json: { ok: true, verification_required: true, verification_email_sent: true } });
    });
    await page.goto("/auth");
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.locator(".auth-topbar").evaluate((element) => element.getBoundingClientRect().top)).toBe(0);
    const top = () => page.locator(".auth-panel").evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
    const originalTop = await top();
    await page.getByRole("tab", { name: "Înregistrează-te" }).click();
    await expect(page.locator("#rg-entity")).toBeVisible();
    await expect(page).toHaveURL(/\/auth\?tab=register$/);
    expect(await top()).toBeCloseTo(originalTop, 0);
    await page.locator("#rg-entity").click();
    await page.getByRole("option", { name: "Partener Avyron", exact: true }).click();
    await expect(page.locator("#rg-entity")).toHaveText("Partener Avyron");
    await expect(page.getByText(/Alege „Partener Avyron”/)).toBeVisible();

    await page.getByRole("button", { name: /^RO\b.*Schimbă limba/ }).click();
    await page.getByRole("option", { name: "en" }).click();
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.locator("#rg-entity").click();
    await page.getByRole("option", { name: "Avyron Partner" }).click();
    await expect(page.getByLabel("Partner / brand name")).toBeVisible();
    await expect(page.getByText(/team administrator grants staff access separately/)).toBeVisible();
    await page.locator("#rg-entity").click();
    await page.getByRole("option", { name: "LLC" }).click();
    await expect(page.getByLabel("Registered company name")).toBeVisible();
    await expect(page.getByLabel("Tax ID / registration number")).toBeVisible();
    await page.getByLabel("Contact person").fill("Ana Popescu");
    await page.getByLabel("Registered company name").fill("Atelier Nord SRL");
    const taxId = page.getByLabel("Tax ID / registration number");
    await taxId.fill("RO12345678");
    await expect(taxId).toHaveValue("RO12345678");
    await page.locator("#rg-email").fill("ana@example.com");
    const password = page.locator("#rg-pass");
    await password.fill("SecurePass123!xyz");
    await expect(taxId).toHaveValue("RO12345678");
    await password.press("Enter");
    await expect.poll(() => submitted?.entityType).toBe("srl");
    expect(submitted).toMatchObject({ organizationName: "Atelier Nord SRL", taxId: "RO12345678", language: "en" });
    await page.locator(".auth-page-footnote").scrollIntoViewIfNeeded();
    await expect(page.locator(".auth-page-footnote")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  });
  test("AI AVY Prod opens from the dashboard and creates approval-only drafts", async ({ page }) => {
    // Persistent sidebar/two-pane contract; responsive counterparts set narrow viewports.
    await page.setViewportSize({width:1440,height:960});
    let generationPayload: Record<string, unknown> | null = null;
    let generationKey = "";
    const project = {
      id: "aip_avyron_web", organization_id: null, slug: "avyron-web", name: "Avyron WEB",
      product_key: "avyron_web", ownership_scope: "agency", summary: "Produsul web premium Avyron.",
      status: "active", primary_objective: "visibility", automation_mode: "manual", memory_status: "learning",
      channels_total: 6, channels_connected: 0, agents_total: 3, agents_ready: 1, content_pending: 0,
      updated_at: 1_788_800_000_000, brand_tone: "tech, premium, friendly", target_audience: "IMM-uri",
      core_offer: "Website-uri performante", agent_instructions: "Nu inventa prețuri.", competitor_scopes_json: "[]",
      daily_generation_limit: 12, content_retention_days: 45, raw_data_retention_days: 7,
      max_asset_bytes: 20_000_000, allow_outbound_messages: 0,
    };
    const channels = ["facebook", "instagram", "tiktok", "linkedin", "whatsapp", "messenger"].map((provider) => ({
      project_id: project.id, provider, connection_id: null, account_label: null, external_account_id: null,
      connection_status: "disconnected", allowed_actions_json: '["read"]', last_analyzed_at: null,
      last_synced_at: null, last_error_code: null, verified_provider: null,
      verified_connection_status: null, last_validated_at: null,
    }));
    const draft = {
      id: "aic_e2e", generated_by_agent: "ai-prod-content", format: "post", objective: "visibility",
      channels_json: '["instagram"]', title: "Website-ul care lucrează pentru afacerea ta",
      caption: "O experiență digitală rapidă, clară și construită pentru conversii.",
      visual_direction: "Interfață premium pe fundal violet închis.", cta: "Solicită o analiză.",
      hashtags_json: '["Avyron","WebDesign"]', status: "draft", scheduled_at: null, published_at: null,
      expires_at: 1_792_688_000_000, created_at: 1_788_800_000_000, updated_at: 1_788_800_000_000,
    };

    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
      necessary: true, analytics: false, marketing: false,
      savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
    })));

    await page.route("**/api/auth/refresh", (route) => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ access_token: "ai-prod-e2e-token", expires_in: 900, user: { id: "owner-1", roles: ["admin"] } }),
    }));
    await page.route("**/api/auth/me", (route) => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        user: { id: "owner-1", email: "prometheus@avyron.ro", display_name: "Prometheus", avatar_url: null, email_verified: 1, must_change_password: 0, created_at: 1 },
        profile: { id: "owner-1", display_name: "Prometheus", avatar_url: null, phone: null, address: null, entity_type: "individual", company_name: null, cui: null, social_facebook: null, social_instagram: null, social_tiktok: null, website: null, language: "ro", theme: "system", pseudonym: null, staff_role: null },
        roles: ["admin"], superadmin: true,
      }),
    }));
    await page.route("**/api/ai-projects**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/content/generate")) {
        generationPayload = route.request().postDataJSON() as Record<string, unknown>;
        generationKey = route.request().headers()["idempotency-key"] || "";
        await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: draft, runId: "run_e2e" }) });
        return;
      }
      if (url.pathname === "/api/ai-projects/avyron-web") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
          project, channels,
          agents: [{ agent_slug: "ai-prod-content", role: "content", status: "ready", autonomy: "assist", capabilities_json: '["knowledge_search","content_draft"]', instructions: "", quality_score: null, last_trained_at: null, last_run_at: null, name: "AI Prod Content", mission: "Creează ciorne relevante.", accent: "#8b5cf6", current_version: 1 }],
          content: [], memories: [], competitors: [], members: [], events: [], socialTools: [],
          permission: { role: "platform_owner", canManage: true, canCreateContent: true, canConnect: true },
        }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [project], platformRole: "platform_owner" }) });
    });

    await page.goto("/profil?tab=profile");
    const entry = page.getByRole("navigation", {name:"Navigare AVYRON OS"}).getByRole("button", { name: "Proiecte AI", exact:true });
    await expect(entry).toBeVisible();
    await entry.click();
    await expect(page.getByRole("heading", { name: "Proiecte AI", exact: true })).toBeVisible();
    await page.getByRole("link", { name: /Avyron WEB/ }).click();
    await expect(page.getByRole("heading", { name: "Avyron WEB" })).toBeVisible();
    const contentStudio = page.getByRole("heading", { name: "Studio de conținut" }).locator("..");
    await expect(contentStudio.getByText(/Nicio acțiune nu publică sau trimite automat\./)).toBeVisible();
    await page.getByLabel("Subiect / brief").fill("Website premium pentru afaceri locale");
    await page.getByRole("button", { name: "Generează ciornă" }).click();
    await expect(page.getByRole("heading", { name: draft.title })).toBeVisible();
    await page.locator("article").filter({ has: page.getByRole("heading", { name: draft.title }) }).locator("summary").click();
    await expect(page.getByText(draft.caption)).toBeVisible();
    await expect.poll(() => generationPayload).not.toBeNull();
    expect(generationPayload).toMatchObject({ format: "post", channel: "instagram", objective: "visibility" });
    expect(generationKey).toMatch(/^[0-9a-f-]{36}$/i);
    await expect(page.getByRole("button", { name: /Publică/ })).toHaveCount(0);
  });

  test("AVY Engine opens from the dashboard and keeps sources behind review gates", async ({ page }) => {
    // Persistent sidebar/two-pane contract; responsive counterparts set narrow viewports.
    await page.setViewportSize({width:1440,height:960});
    const source = {
      id: "eng_src_originkit", slug: "originkit", name: "OriginKit", canonical_url: "https://www.originkit.dev/",
      source_type: "platform", access_mode: "account_required", pricing_model: "freemium",
      lifecycle_status: "reviewing", verification_status: "observed", security_status: "pending",
      account_label: null, summary: "Bibliotecă de componente animate cu CLI și MCP.", robots_reviewed: 0,
      terms_reviewed: 0, discovery_enabled: 0, last_observed_at: null, last_verified_at: null,
      next_review_at: null, approved_at: null, updated_at: 1_788_800_000_000, capability_count: 2, document_count: 0,
    };
    const capability = { id: "eng_cap_originkit_mcp", source_id: source.id, slug: "mcp-catalog", name: "Catalog OriginKit prin MCP", category: "mcp", summary: "Catalog controlat de componente.", delivery_method: "mcp", availability: "limited_free", implementation_status: "discovered", risk_level: "high", documentation_url: "https://www.originkit.dev/docs/components", repository_url: null, license_spdx: null, requirements_json: "[]", tags_json: "[]", evidence_json: "[]", approved_at: null, source_name: "OriginKit", source_status: "reviewing" };
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({ necessary:true,analytics:false,marketing:false,savedAt:new Date().toISOString(),policyVersion:"2026-09-12" })));
    await page.route("**/api/auth/refresh", (route) => route.fulfill({ status:200, contentType:"application/json", body:JSON.stringify({ access_token:"engine-e2e",expires_in:900,user:{id:"owner-engine",roles:["admin"]} }) }));
    await page.route("**/api/auth/me", (route) => route.fulfill({ status:200, contentType:"application/json", body:JSON.stringify({ user:{id:"owner-engine",email:"prometheus@avyron.ro",display_name:"Prometheus",avatar_url:null,email_verified:1,must_change_password:0,created_at:1}, profile:{id:"owner-engine",display_name:"Prometheus",avatar_url:null,phone:null,address:null,entity_type:"individual",company_name:null,cui:null,social_facebook:null,social_instagram:null,social_tiktok:null,website:null,language:"ro",theme:"system",pseudonym:null,staff_role:null}, roles:["admin"],superadmin:true }) }));
    await page.route("**/api/engine/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      let body: unknown = {};
      if (path === "/api/engine/overview") body = { sources:{total:7,active:0,reviewing:7,blocked:0},capabilities:{total:9,ready:0},documents:{total:0,pending:0},suggestions:{total:0,pending:0},bindings:{total:0,active:0},recentDiscoveryRuns:[],discoveryPolicy:{id:"engine_policy_monthly",name:"Descoperire periodică",enabled:0,frequency_days:30,max_sources_per_run:1,next_run_at:null,last_run_at:null} };
      else if (path === "/api/engine/sources") body = { data:[source] };
      else if (path === `/api/engine/sources/${source.id}`) body = { source:{...source,license_spdx:null,license_url:null,terms_url:null,metadata_json:"{}"},capabilities:[capability],connectors:[{id:"eng_conn_originkit_mcp",capability_id:capability.id,kind:"mcp",name:"OriginKit hosted MCP",endpoint_url:"https://mcp.originkit.dev/mcp",repository_url:null,auth_type:"oauth",status:"not_configured",scopes_json:"[]",last_validated_at:null,last_error_code:null,approved_at:null}],documents:[],history:[] };
      else if (path === "/api/engine/capabilities") body = { data:[capability] };
      else if (path === "/api/engine/suggestions" || path === "/api/engine/bindings") body = { data:[] };
      await route.fulfill({ status:200, contentType:"application/json", body:JSON.stringify(body) });
    });

    await page.goto("/profil?tab=profile");
    const card = page.getByRole("navigation", {name:"Navigare AVYRON OS"}).getByRole("button", { name: "AVY Engine", exact:true });
    await expect(card).toBeVisible();
    await card.click();
    await expect(page.getByRole("heading", { name:"AVY Engine", exact:true })).toBeVisible();
    await expect(page.getByText("7 active")).toHaveCount(0);
    await page.getByRole("button", { name:/OriginKit/ }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("În verificare", { exact:true }).first()).toBeVisible();
    await expect(drawer.getByText("OriginKit hosted MCP")).toBeVisible();
    await expect(drawer.getByRole("button", { name:/Analizează sursa/ })).toHaveCount(0);
    await drawer.getByRole("button", { name:"Închide" }).click();
    await page.getByRole("button", { name: "Control", exact: true }).click();
    await expect(page.getByText("Dezactivat implicit")).toBeVisible();
  });

  test("finance stays concise, opens expense details and masks payment methods", async ({ page }) => {
    await page.setViewportSize({width:390,height:844});
    const expense = { id:"fin_exp_claude_api",vendor_id:"fin_vendor_claude",vendor_name:"Claude",service_name:"Claude API Usage",category:"ai",subcategory:null,description:"",status:"needs_configuration",billing_type:"usage_based",billing_cycle:"monthly",currency:"USD",net_amount_minor:null,vat_amount_minor:null,gross_amount_minor:null,amount_ron_minor:null,future_amount_minor:null,invoice_number:null,invoice_date:null,due_date:null,paid_date:null,next_billing_date:null,trial_end:null,free_period_end:null,project_id:null,client_id:null,payment_account_id:null,payment_method_id:null,notes:"",source:"manual",updated_at:1_788_800_000_000 };
    await page.addInitScript(() => localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({ necessary:true,analytics:false,marketing:false,savedAt:new Date().toISOString(),policyVersion:"2026-09-12" })));
    await page.route("**/api/auth/refresh",(route)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({access_token:"finance-e2e",expires_in:900,user:{id:"owner-fin",roles:["admin"]}})}));
    await page.route("**/api/auth/me",(route)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({user:{id:"owner-fin",email:"prometheus@avyron.ro",display_name:"Prometheus",avatar_url:null,email_verified:1,must_change_password:0,created_at:1},profile:{id:"owner-fin",display_name:"Prometheus",avatar_url:null,phone:null,address:null,entity_type:"individual",company_name:null,cui:null,social_facebook:null,social_instagram:null,social_tiktok:null,website:null,language:"ro",theme:"system",pseudonym:null,staff_role:null},roles:["admin"],superadmin:true})}));
    await page.route("**/api/finance/**",async(route)=>{const path=new URL(route.request().url()).pathname;let body:unknown={};if(path==="/api/finance/overview")body={period:{from:1,to:2},kpis:{expensesMinor:0,revenuesMinor:0,operatingProfitEstimateMinor:0,activeSubscriptions:0,aiCostMinor:0,advertisingMinor:0,costPerLeadMinor:null,invoicesPayable:0,invoicesReceivable:0,nextPayment:null,budgetLimitMinor:0,budgetCount:0,freeTierSavingsMinor:null,criticalAlerts:0},notice:"Estimări de management"};else if(path==="/api/finance/expenses")body={data:[expense],total:1};else if(path==="/api/finance/expenses/fin_exp_claude_api")body={expense,billing:[],allocations:[],prices:[],metrics:[],documents:[],history:[]};else if(path==="/api/finance/revenues")body={data:[]};else if(path==="/api/finance/accounts")body={accounts:[{id:"a1",name:"Revolut Business – AVYRON RON",institution:"Revolut Business",currency:"RON",account_type:"bank",internal_alias:"AVYRON RON",iban_last4:null,status:"needs_configuration",balance_minor:null,purpose:"Main operating account"}],methods:[{id:"m1",account_id:"a1",provider:"Revolut",alias:"AVYRON SaaS",display:"•••• 4242",last4:"4242",expiry_month:null,expiry_year:null,status:"active",purpose:"SaaS"}]};else if(path==="/api/finance/budgets")body={budgets:[],quotas:[]};else if(path==="/api/finance/analytics")body={categories:[],monthlyRecurringMinor:0,monthlyVariableAverageMinor:0,projections:[{months:3,monthlyMinor:0,projectedMinor:0,annualizedRecurringMinor:0},{months:6,monthlyMinor:0,projectedMinor:0,annualizedRecurringMinor:0},{months:12,monthlyMinor:0,projectedMinor:0,annualizedRecurringMinor:0}],clients:[],projects:[],notice:"MANAGEMENT ESTIMATE"};else if(path==="/api/finance/alerts"||path==="/api/finance/audit")body={data:[]};else if(path==="/api/finance/config")body={vendors:[{id:"fin_vendor_claude",name:"Claude",category:"ai",status:"needs_configuration"}],projects:[],clients:[]};await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});});

    await page.goto("/finance");
    await expect(page.getByRole("heading",{name:"Financiar",exact:true})).toBeVisible();
    await expect(page.getByText("Profit estimat")).toBeVisible();
    await page.getByRole("button",{name:"Cheltuieli și limite",exact:true}).click();
    await page.getByRole("button",{name:/Claude API Usage/}).click();
    await expect(page.getByRole("dialog").getByText("Claude",{exact:true})).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Atașează",{exact:true})).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button",{name:"Conturi și facturare",exact:true}).click();
    await expect(page.getByText("•••• 4242")).toBeVisible();
    await expect(page.getByRole("heading",{name:"Încasări și facturare"})).toBeVisible();
    await expect(page.getByText(/Un cont intern de evidență nu conectează banca/)).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByText(/4242 4242/)).toHaveCount(0);
    await page.getByRole("button",{name:"Venituri și încasări",exact:true}).click();
    await page.getByRole("button",{name:"Venit",exact:true}).click();
    const revenueDialog=page.getByRole("dialog",{name:"Venit nou"});
    await expect(revenueDialog).toBeVisible();
    await revenueDialog.getByRole("button",{name:"Close"}).click();
    await expect(revenueDialog).toBeHidden();
    await page.getByRole("button",{name:"Cheltuieli și limite",exact:true}).click();
    await page.getByRole("button",{name:"Bugete",exact:true}).click();
    await page.getByRole("button",{name:"Buget",exact:true}).click();
    await expect(page.getByRole("dialog",{name:"Buget nou"})).toBeVisible();
  });

  test("staff can create and open a lead in the Cloudflare CRM", async ({ page }) => {
    let createdLead: Record<string, unknown> | null = null;
    let deletedLead: Record<string, unknown> | null = null;
    let idempotencyKey = "";
    const lead = {
      id: "lead_e2e", organization_id: null, source: "manual", name: "Ana Popescu",
      business: "Atelier Nord", phone: "+40 700 000 000", email: "ana@example.com",
      message: "Solicită website de prezentare.", website: "https://example.com/",
      product: "Website premium", status: "new", lifecycle_stage: "new_lead",
      preferred_channel: "email", next_follow_up_at: null, urgent: 0,
      converted_project_id: null, estimate_ron: 5000, delivery_status: "pending",
      lost_reason: null, provenance_url: null, outreach_eligibility: "unknown",
      created_at: 1_788_800_000_000, updated_at: 1_788_800_000_000,
    };

    await page.route("**/api/auth/refresh", (route) => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ access_token: "lead-e2e-token", expires_in: 900, user: { id: "staff-1", roles: ["staff"] } }),
    }));
    await page.route("**/api/auth/me", (route) => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        user: { id: "staff-1", email: "staff@example.com", display_name: "Operator Avyron", avatar_url: null, email_verified: 1, must_change_password: 0, created_at: 1 },
        profile: { id: "staff-1", display_name: "Operator Avyron", avatar_url: null, phone: null, address: null, entity_type: "individual", company_name: null, cui: null, social_facebook: null, social_instagram: null, social_tiktok: null, website: null, language: "ro", theme: "system", pseudonym: null, staff_role: "vanzari" },
        roles: ["staff"],
      }),
    }));
    await page.route("**/api/leads/lead_e2e", async (route) => {
      if (route.request().method() === "DELETE") {
        deletedLead = route.request().postDataJSON() as Record<string, unknown>;
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: lead, activities: [], assignments: [], reminders: [], canEdit: true }) });
    });
    await page.route("**/api/leads", async (route) => {
      if (route.request().method() === "POST") {
        createdLead = route.request().postDataJSON() as Record<string, unknown>;
        idempotencyKey = route.request().headers()["idempotency-key"] || "";
        await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: "lead_e2e" }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], platformRole: null }) });
    });

    await page.goto("/profil?tab=leads");
    await expect(page.getByRole("heading", { name: "Leaduri", exact: true })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Lead nou", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Lead nou" });
    await dialog.getByLabel("Persoană").fill("Ana Popescu");
    await dialog.getByLabel("Afacere").fill("Atelier Nord");
    await dialog.getByRole("textbox", { name: "Email", exact: true }).fill("ana@example.com");
    await dialog.getByRole("textbox", { name: "Produs(e)", exact: true }).fill("Website premium");
    await dialog.getByRole("button", { name: "Adaugă lead" }).click();

    await expect.poll(() => createdLead).not.toBeNull();
    expect(createdLead).toMatchObject({ name: "Ana Popescu", business: "Atelier Nord", email: "ana@example.com", product: "Website premium" });
    expect(idempotencyKey).toMatch(/^[0-9a-f-]{36}$/i);
    await expect(page.getByRole("dialog", { name: "Ana Popescu" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Contact" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Istoric" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Remindere" })).toBeVisible();
    await page.getByRole("dialog", { name: "Ana Popescu" }).getByRole("button", { name: "Șterge" }).click();
    const deletionDialog = page.getByRole("dialog", { name: "Elimină lead-ul" });
    await expect(deletionDialog.getByText(/Alege motivul verificat/)).toBeVisible();
    await deletionDialog.getByText("Înregistrare duplicată", {exact:true}).click();
    await deletionDialog.getByLabel("Detalii opționale").fill("Solicitarea există deja într-o fișă activă.");
    await deletionDialog.getByRole("button", { name: "Confirmă eliminarea" }).click();
    await expect.poll(() => deletedLead).not.toBeNull();
    expect(deletedLead).toMatchObject({ reasonCode: "duplicate", reasonDetail: "Solicitarea există deja într-o fișă activă." });
  });

  test("authenticated staff can open the Cloudflare editorial workspace", async ({ page }) => {
    // Persistent sidebar/two-pane contract; responsive counterparts set narrow viewports.
    await page.setViewportSize({width:1440,height:960});
    await page.route("**/api/auth/refresh", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ access_token: "local-e2e-token", expires_in: 900, user: { id: "staff-1", roles: ["staff"] } }),
    }));
    await page.route("**/api/auth/me", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "staff-1", email: "staff@example.com", display_name: "Editor Avyron", avatar_url: null, email_verified: 1, must_change_password: 0, created_at: 1 },
        profile: { id: "staff-1", display_name: "Editor Avyron", avatar_url: null, phone: null, address: null, entity_type: "individual", company_name: null, cui: null, social_facebook: null, social_instagram: null, social_tiktok: null, website: null, language: "ro", theme: "system", pseudonym: null, staff_role: "marketing" },
        roles: ["staff"],
      }),
    }));
    await page.route("**/api/blog/posts?*", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }));
    await page.route("**/api/blog/staff/posts", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }));

    await page.route("**/api/blog/staff/settings", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { publication_name: "Avyron Insights", editorial_description: "", default_language: "ro", default_category: "digital", updated_at: 1 } }) }));
    await page.goto("/intern/blog?view=publish");
    await expect(page.getByRole("heading", { name: "Control editorial", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Articol nou" }).click();
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Articol nou" })).toBeVisible();
    await expect(page.locator("#blog-title")).toBeVisible();
    await expect(page.locator("#blog-content")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publică" })).toBeVisible();

    await page.keyboard.press("Escape");
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, Math.max(900, document.body.scrollHeight * 0.65)));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    await page.getByRole("button", { name: "Profil" }).click();
    const userMenu = page.getByRole("menu");
    await expect(userMenu).toBeVisible();
    await expect(userMenu.getByRole("menuitem", { name: "Despre noi", exact: true })).toHaveCount(0);
    await expect(userMenu.getByRole("menuitem", { name: "Proiecte AI", exact: true })).toBeVisible();
    const menuBox = await userMenu.boundingBox();
    expect(menuBox).not.toBeNull();
    expect(menuBox!.y).toBeGreaterThanOrEqual(0);
    expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height);

    await page.mouse.click(4, page.viewportSize()!.height - 100);
    await expect(userMenu).toBeHidden();

    await page.goto("/profil");
    await expect(page.getByRole("link", { name: "Înapoi la site", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("tab", { name: "Promoții" })).toHaveCount(0);
  });

  test("only the server-designated platform principal receives the promotions dashboard", async ({ page }) => {
    await page.route("**/api/auth/refresh", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ access_token: "promotion-owner-token", expires_in: 900, user: { id: "promo-owner", roles: ["admin"] } }),
    }));
    await page.route("**/api/auth/me", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "promo-owner", email: "Prometheus@Avyron.ro", display_name: "Prometheus", avatar_url: null, email_verified: 1, must_change_password: 0, created_at: 1 },
        profile: { id: "promo-owner", display_name: "Prometheus", avatar_url: null, phone: null, address: null, entity_type: "individual", company_name: null, cui: null, social_facebook: null, social_instagram: null, social_tiktok: null, website: null, language: "ro", theme: "system", pseudonym: null, staff_role: null },
        roles: ["admin"],
        superadmin: true,
        platformRole: "platform_owner",
      }),
    }));
    await page.route("**/api/promotions/admin", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [
        { id: "promo-avy10", code: "AVY10", label: "Cont înregistrat", discount_percent: 10, discount_scope: "order", active: 1, registration_required: 1, per_user_limit: 1, max_redemptions: null, starts_at: null, expires_at: null, redemptions: 0, discount_total_cents: 0 },
        { id: "promo-anualavy20", code: "ANUALAVY20", label: "Abonament anual", discount_percent: 20, discount_scope: "annual_subscription", active: 1, registration_required: 1, per_user_limit: null, max_redemptions: null, starts_at: null, expires_at: null, redemptions: 0, discount_total_cents: 0 },
      ] }),
    }));

    await page.goto("/profil?tab=promotions");
    await expect(page.getByRole("tab", { name: "Promoții" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Promoții" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("AVY10", { exact: true })).toBeVisible();
    await expect(page.getByText("ANUALAVY20", { exact: true })).toBeVisible();
    await expect(page.getByText("Numai abonament anual", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Promoție nouă" })).toBeVisible();
  });

  test("Romanian login alias renders the auth page and remains noindex", async ({ page }) => {
    await page.goto("/autentificare");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("private workspaces redirect to login", async ({ page }) => {
    for (const path of ["/profil", "/finance"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/auth$/);
    }
  });

  test("signup waits for email verification", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
        necessary: true, analytics: false, marketing: false,
        savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
      }));
      window.turnstile = {
        render: (_element, options) => {
          queueMicrotask(() => (options.callback as (token: string) => void)("playwright-turnstile-token"));
          return "playwright-widget";
        },
        remove: () => undefined,
        reset: () => undefined,
      };
    });
    await page.route("**/api/auth/signup", (route) => route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, verification_required: true, verification_email_sent: true }),
    }));
    await page.goto("/auth");
    await page.getByRole("tab", { name: /înregistr|register/i }).click();
    await page.locator("#rg-name").fill("Test Avyron");
    await page.locator("#rg-email").fill("test@example.com");
    await page.locator("#rg-pass").fill("SecurePass123!xyz");
    await page.getByRole("button", { name: /înregistr|register/i }).click();
    await expect(page.getByRole("status")).toContainText(/verifică emailul|confirmare/i);
  });

  test("signup explains a failed verification delivery without claiming an account was created", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
        necessary: true, analytics: false, marketing: false,
        savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
      }));
      window.turnstile = {
        render: (_element, options) => {
          queueMicrotask(() => (options.callback as (token: string) => void)("playwright-turnstile-token"));
          return "playwright-widget";
        },
        remove: () => undefined,
        reset: () => undefined,
      };
    });
    await page.route("**/api/auth/signup", (route) => route.fulfill({
      status: 503, contentType: "application/json",
      body: JSON.stringify({ error: { code: "verification_delivery_unavailable" } }),
    }));
    await page.goto("/auth");
    await page.getByRole("tab", { name: /înregistr|register/i }).click();
    await page.locator("#rg-name").fill("Test Avyron");
    await page.locator("#rg-email").fill("test@example.com");
    await page.locator("#rg-pass").fill("SecurePass123!xyz");
    await page.getByRole("button", { name: /înregistr|register/i }).click();
    await expect(page.getByText("Nu putem trimite acum emailul de confirmare. Contul nu a fost creat; încearcă din nou mai târziu.")).toBeVisible();
  });

  test("library example request uses the protected Worker endpoint", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("avyron-cookie-consent-v2", JSON.stringify({
        necessary: true, analytics: false, marketing: false,
        savedAt: new Date().toISOString(), policyVersion: "2026-09-12",
      }));
      window.turnstile = {
        render: (_element, options) => {
          queueMicrotask(() => (options.callback as (token: string) => void)("playwright-turnstile-token"));
          return "playwright-widget";
        },
        remove: () => undefined,
        reset: () => undefined,
      };
    });
    let payload: Record<string, unknown> | undefined;
    await page.route("**/api/contact/example", async (route) => {
      payload = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, saved: true, delivered: true, requestId: "test" }) });
    });
    // The duplicate landing card was intentionally removed. Keep covering
    // the real protected request form through its retained Library entry.
    await registerStudioSession(page);
    await page.goto("/biblioteca");
    await page.getByRole("button", { name: "Cere ofertă", exact: true }).click();
    await page.locator("#request-example-email").fill("lead@example.com");
    await page.locator("#request-example-phone").fill("0712345678");
    await page.getByRole("button", { name: "Trimite solicitarea" }).click();
    await expect(page.getByText("Solicitarea a fost înregistrată!")).toBeVisible();
    expect(payload).toMatchObject({ email: "lead@example.com", phone: "0712345678", source_slug: "biblioteca", source_category: "Bibliotecă Avyron" });
  });
});
