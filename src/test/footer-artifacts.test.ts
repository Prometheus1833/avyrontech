// @vitest-environment node
import { readFileSync, existsSync } from "node:fs";
import { JSDOM } from "jsdom";
import { expect, it } from "vitest";
import { PRERENDER_ROUTES } from "@/seo/publicRoutes";

const built = existsSync("dist/client/index.html") ? "dist/client" : "dist";
it("validates every rendered footer destination and local anchor across the public route registry", () => {
  let checked = 0;
  for (const path of new Set(PRERENDER_ROUTES)) {
    const html = readFileSync(`${built}${path === "/" ? "" : path}/index.html`, "utf8");
    expect(html.match(/<html\b[^>]*>/)?.[0], `${path}: transient visibility must not be prerendered`).not.toMatch(/data-(footer-contact|device-scene)-visible/);
    const markup = html.match(/<footer\b[^>]*class="avy-footer"[\s\S]*?<\/footer>/)?.[0];
    const standalone = path === "/surveys" || /^\/(?:exemple|examples)\//.test(path);
    if (standalone) expect(html, `${path}: missing the dedicated footer`).toMatch(/<footer\b/i);
    if (!standalone) {
      expect(markup, `${path}: missing the shared footer`).toBeDefined();
      expect(html, `${path}: visible breadcrumb navigation`).not.toMatch(/<nav\b[^>]*aria-label="(?:Breadcrumb|Navigare contextuală)"/i);
    }
    if (!markup) continue;
    checked++;
    const document = JSDOM.fragment(markup);
    const actions = document.querySelectorAll('[data-testid="footer-contact-actions"] a');
    expect([3, 4], path).toContain(actions.length);
    expect(Array.from(actions).slice(0, 3).map(action => action.getAttribute("href")), path).toEqual([
      "https://wa.me/40734605055", "tel:+40734605055", "mailto:contact@avyron.ro",
    ]);
    for (const link of document.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href")!;
      expect(href, path).not.toMatch(/retuvo|cutiutamagica|cabinet|javascript:|\/profil|\/intern/i);
      if (link.getAttribute("target") === "_blank") expect(link.getAttribute("rel"), `${path}: ${href}`).toMatch(/noopener/);
      if (!href.startsWith("/") && !href.startsWith("#")) continue;
      const destination = new URL(href, `https://avyron.ro${path}`);
      const target = destination.pathname.replace(/\/$/, "") || "/";
      if (target === "/auth") {
        expect(link.classList.contains("avy-footer-login"), path).toBe(true);
        continue;
      }
      if (target === "/biblioteca" || target === "/en/library") {
        expect(PRERENDER_ROUTES).not.toContain(target);
        continue;
      }
      const file = `${built}${target === "/" ? "" : target}/index.html`;
      expect(existsSync(file), `${path}: missing ${href}`).toBe(true);
      if (destination.hash) {
        const content = target === path ? html : readFileSync(file, "utf8");
        expect(content, `${path}: missing anchor ${href}`).toContain(`id="${decodeURIComponent(destination.hash.slice(1))}"`);
      }
    }
    expect(document.querySelectorAll('[data-testid="footer-legal-row"] a, [data-testid="footer-legal-row"] button'), path).toHaveLength(3);
    const paymentImages = Array.from(document.querySelectorAll(".avy-footer-payments img"));
    expect(paymentImages.map(image => image.getAttribute("alt")), path).toEqual(["Powered by Stripe", "NETOPIA Payments"]);
    for (const image of paymentImages) {
      expect(existsSync(`${built}${image.getAttribute("src")}`), path).toBe(true);
    }
    expect(Array.from(document.querySelectorAll(".avy-footer-pills a")).map(link => link.textContent), path).not.toContain("Contact");
    const nav = Array.from(document.querySelectorAll(".avy-footer-pills a"), link => link.getAttribute("href"));
    expect(new Set(nav).size, path).toBe(nav.length);
    expect(nav.length, path).toBe(["/servicii/website-prin-abonament", "/en/services/website-subscription"].includes(path) ? 13 : 12);
    if (path === "/cariere" || path === "/en/careers") {
      const ro = path === "/cariere";
      expect(actions).toHaveLength(3);
      expect(nav[10]).toBe(ro ? "/" : "/en");
      expect(html).toContain(ro ? "Momentan nu recrutăm" : "We’re not hiring at the moment");
      expect(html).toContain('id="avyron-careers"');
      expect(html).not.toMatch(/#candidatura|mailto:[^"]+subject=|JobPosting|Trimite candidatura|Send your application/i);
    }
    if (path === "/" || path === "/en") {
      expect(actions).toHaveLength(3);
      expect(html).toContain('data-home-header-hidden="false"');
      expect(Array.from(document.querySelectorAll(".avy-footer-pills a")).map(link => link.getAttribute("href")), path).toEqual(path === "/"
        ? ["/parteneri", "/produse", "/servicii", "/studio", "/configurator", "/biblioteca", "/blog", "/portofoliu", "/despre-noi", "/unelte", "/cariere", "/mentenanta-si-colaborari"]
        : ["/en/partners", "/en/products", "/en/services", "/en/studio", "/en/configurator", "/en/library", "/en/blog", "/en/portfolio", "/en/about", "/en/tools", "/en/careers", "/en/maintenance-and-partnerships"]);
    }
  }
  expect(checked).toBeGreaterThan(40);
}, 30_000);
