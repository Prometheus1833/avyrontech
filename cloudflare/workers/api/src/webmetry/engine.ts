import { parse, parseFragment, type DefaultTreeAdapterMap } from "parse5";
import { normalize, reader, type Probe } from "./probe";
import type {
  Page,
  Check,
  PlanInput,
  Policy,
  Goal,
} from "../../../../../src/shared/webmetry";

type Element = DefaultTreeAdapterMap["element"];
type Node = DefaultTreeAdapterMap["node"];
type Reading = {
  page: Page;
  links: Record<string, string>;
  checks: Check[];
  fingerprint?: string;
  initial?: number;
};
const clean = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/[^\s]+@[^\s]+|\+?\d[\d -]{8,}\d/g, "[…] ")
    .trim()
    .slice(0, 160);
function elements(root: Node) {
  const stack = [root],
    all: Element[] = [];
  while (stack.length && all.length < 12000) {
    const n = stack.pop()!;
    if ("tagName" in n) all.push(n);
    if ("childNodes" in n) for (const child of n.childNodes) stack.push(child);
  }
  return all;
}
function text(root: Node) {
  const stack = [root];
  let out = "";
  while (stack.length && out.length < 12000) {
    const n = stack.pop()!;
    if (
      "tagName" in n &&
      ["nav", "footer", "header", "style", "script", "aside"].includes(
        n.tagName,
      ) &&
      n !== root
    )
      continue;
    if ("value" in n) out += n.value + " ";
    if ("childNodes" in n)
      for (let i = n.childNodes.length - 1; i >= 0; i--)
        stack.push(n.childNodes[i]);
  }
  return out.trim();
}
const attr = (e: Element | undefined, name: string) =>
  e?.attrs.find((a) => a.name === name)?.value || "";
function href(value: string, base: string) {
  if (!value || value.startsWith("#")) return "";
  try {
    return normalize(new URL(value, base).href, base);
  } catch {
    return "";
  }
}
export async function inspect(
  url: string,
  deep: boolean,
  source: ReturnType<typeof reader>,
  goal: Goal,
): Promise<Reading> {
  const page: Page = { url, deep },
    links: Record<string, string> = {},
    checks: Check[] = [];
  const add = (rule: string, state: Check["state"], evidence: string) =>
    checks.push({ rule, url, state, evidence: clean(evidence) });
  try {
    const { html, status, final, chain, robots } = await source.read(url);
    Object.assign(page, { status, final, chain });
    add(
      "http",
      status === 200
        ? final === url
          ? "pass"
          : "observe"
        : status === 404 || status === 410
          ? "issue"
          : "unknown",
      String(status),
    );
    if (!html) {
      if (status !== 404 && status !== 410) page.reason = "http";
      return { page, links, checks };
    }
    const root = parse(html),
      nodes = elements(root);
    const tags = (name: string) => nodes.filter((e) => e.tagName === name);
    const meta = (key: string) =>
      clean(
        attr(
          tags("meta").find((e) =>
            [attr(e, "name").toLowerCase(), attr(e, "property")].includes(key),
          ),
          "content",
        ),
      );
    const rel = (key: string) =>
      tags("link").filter((e) => attr(e, "rel").split(/\s+/).includes(key));
    const anchors = tags("a");
    for (const a of anchors) {
      const dest = href(attr(a, "href"), final);
      if (dest && Object.keys(links).length < 80)
        links[dest] = clean(text(a) || attr(a, "aria-label"));
    }
    page.title = clean(text(tags("title")[0] || parse("")));
    page.description = meta("description");
    page.og = meta("og:title");
    page.robots = clean(
      [robots, meta("robots"), meta("googlebot")].filter(Boolean).join(" "),
    );
    page.canonical = href(attr(rel("canonical")[0], "href"), final);
    page.alternates = rel("alternate")
      .filter((e) => attr(e, "hreflang"))
      .map((e) => href(attr(e, "href"), final))
      .filter(Boolean)
      .slice(0, 8);
    add("title", page.title ? "pass" : "issue", page.title || "<title> ∅");
    add(
      "index",
      /noindex|\bnone\b/i.test(page.robots) ? "observe" : "pass",
      page.robots || "noindex ∅",
    );
    add(
      "canonical",
      page.canonical === final ? "pass" : "observe",
      page.canonical || "canonical ∅",
    );
    const lang = attr(tags("html")[0], "lang");
    add("language", lang ? "pass" : "issue", lang || "html[lang] ∅");
    const missing = tags("img").filter(
      (e) => !e.attrs.some((a) => a.name === "alt"),
    );
    add(
      "alt",
      missing.length ? "issue" : tags("img").length ? "pass" : "na",
      "img:not([alt]) × " + missing.length,
    );
    const labels = new Set(
      tags("label")
        .map((e) => attr(e, "for"))
        .filter(Boolean),
    );
    const inputs = tags("input").filter(
      (e) =>
        !["hidden", "button", "submit", "reset", "image"].includes(
          attr(e, "type"),
        ),
    );
    const unlabelled = inputs.filter(
      (e) =>
        !labels.has(attr(e, "id")) &&
        !attr(e, "aria-label") &&
        !attr(e, "aria-labelledby") &&
        e.parentNode?.nodeName !== "label",
    );
    add(
      "labels",
      unlabelled.length ? "observe" : inputs.length ? "pass" : "na",
      "input × " + unlabelled.length,
    );
    const data = tags("script").filter(
      (e) => attr(e, "type") === "application/ld+json",
    );
    const entities = new Set<string>();
    let errors = 0;
    for (const el of data.slice(0, 30)) {
      try {
        const pending: unknown[] = [JSON.parse(text(el))];
        for (let i = 0; pending.length && i < 200; i++) {
          const item = pending.pop();
          if (!item || typeof item !== "object") continue;
          const type = (item as Record<string, unknown>)["@type"];
          for (const v of Array.isArray(type) ? type : [type]) {
            if (
              typeof v === "string" &&
              /^[A-Za-z][A-Za-z0-9]{0,40}$/.test(v) &&
              entities.size < 15
            )
              entities.add(v);
          }
          pending.push(...Object.values(item).slice(0, 50));
        }
      } catch {
        errors++;
      }
    }
    add(
      "json",
      errors ? "issue" : data.length ? "pass" : "na",
      "JSON-LD × " + data.length + " · ! " + errors,
    );
    const body = text(tags("main")[0] || tags("body")[0] || root).replace(
      /\s+/g,
      " ",
    );
    page.bytes = new TextEncoder().encode(html).length;
    page.entities = [...entities];
    page.thirdParties = new Set(
      nodes.slice(0, 3000).flatMap((n) => {
        const src =
          attr(n, "src") ||
          (n.tagName === "link" && attr(n, "rel") === "stylesheet"
            ? attr(n, "href")
            : "");
        if (!src) return [];
        try {
          const u = new URL(src, final);
          return /^https?:$/.test(u.protocol) &&
            u.origin !== new URL(final).origin
            ? [u.origin]
            : [];
        } catch {
          return [];
        }
      }),
    ).size;
    const directions = ["next", "prev"].filter(
      (k) =>
        rel(k).length ||
        anchors.some((a) => attr(a, "rel").split(/\s+/).includes(k)),
    );
    const empty = anchors.filter(
      (a) =>
        !attr(a, "aria-label") &&
        !attr(a, "aria-labelledby") &&
        !text(a) &&
        !a.childNodes.some((c) => "tagName" in c && attr(c, "alt")),
    ).length;
    add(
      "semantic",
      empty ? "observe" : "manual",
      "h1 × " +
        tags("h1").length +
        " · h2 × " +
        tags("h2").length +
        " · main × " +
        tags("main").length +
        " · a ∅ × " +
        empty,
    );
    add(
      "metadata",
      page.description && page.og ? "manual" : "observe",
      "description " +
        Number(!!page.description) +
        " · og:title " +
        Number(!!page.og) +
        " · og:image " +
        Number(!!meta("og:image")),
    );
    add(
      "pagination",
      directions.length ? "manual" : "na",
      directions.join(" · ") || "rel next/prev ∅",
    );
    add(
      "vocabulary",
      data.length ? "manual" : "na",
      page.entities.join(", ") || "@type ∅",
    );
    add(
      "dependency",
      page.thirdParties ? "observe" : "manual",
      "HTML " + page.bytes + " B · 3P × " + page.thirdParties,
    );
    add(
      "answer",
      "manual",
      "? × " +
        (body.match(/\?/g)?.length || 0) +
        " · main " +
        body.length +
        " · @type × " +
        entities.size,
    );
    const product =
      /["']Product(Group)?["']/.test(html) ||
      /adaugă în coș|add to cart/i.test(body);
    const booking = /programare|book now|calendar/i.test(body);
    const phone = anchors.some((a) => attr(a, "href").startsWith("tel:"));
    page.kind = product
      ? "sales"
      : booking
        ? "booking"
        : tags("form").length || phone
          ? "contact"
          : "info";
    const selected = goal === "auto" ? page.kind : goal;
    const cta = {
      sales: /coș|cart|buy|cumpără/i,
      contact: /contact|ofertă|quote/i,
      booking: /calendar|book|program/i,
      info: /articol|read|citește/i,
    }[selected];
    const candidates = anchors
      .concat(tags("button"))
      .slice(0, 150)
      .filter((e) => cta.test(text(e)));
    add(
      "cta",
      "observe",
      selected +
        " · CTA × " +
        candidates.length +
        " · form × " +
        tags("form").length +
        " · tel " +
        Number(phone),
    );
    add(
      "product",
      product || selected === "sales" ? "manual" : "na",
      ["Product", "Offer", "ProductGroup", "availability", "price"]
        .filter((k) => html.includes('"' + k + '"'))
        .join(" · ") || "Product ∅",
    );
    if (product || selected === "sales")
      add(
        "commerce",
        "manual",
        "price " +
          Number(/\d\s*(lei|ron|eur|usd|€)/i.test(body)) +
          " · stock " +
          Number(/disponibil|stoc|available|stock/i.test(body)) +
          " · shipping " +
          Number(/livrare|delivery|shipping/i.test(body)) +
          " · Offer " +
          Number(entities.has("Offer")),
      );
    add(
      "source",
      "observe",
      "author " +
        Number(Boolean(meta("author"))) +
        " · time × " +
        tags("time").length +
        " · cite × " +
        tags("cite").length,
    );
    const mixed = nodes.filter((e) =>
      attr(e, "src").startsWith("http://"),
    ).length;
    add("mixed", mixed ? "observe" : "pass", "http:// × " + mixed);
    add("keyboard", "manual", "WCAG 2.2 A/AA");
    add("quality", "manual", "ISO/IEC 25010:2023");
    const fingerprint =
      body.length > 80
        ? Array.from(
            new Uint8Array(
              await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(body),
              ),
            ),
          ).join(".")
        : undefined;
    return { page, checks, links, fingerprint, initial: body.length };
  } catch (e) {
    page.reason =
      e instanceof Error &&
      ["robots", "budget", "size", "mime", "destination", "redirect"].includes(
        e.message,
      )
        ? e.message
        : "unavailable";
    add("http", "unknown", page.reason);
    return { page, links, checks };
  }
}
// Read only <loc> directly inside a URL or sitemap entry. No entities,
// scripts or referenced resources are ever executed by this inert parser.
export async function sitemapSample(
  source: ReturnType<typeof reader>,
  first: string,
) {
  const maps = source.maps(),
    listed = new Set<string>(),
    seen = new Set<string>();
  if (!maps.length) maps.push(normalize("/sitemap.xml", first));
  let valid = false;
  while (maps.length && seen.size < 3) {
    const target = maps.shift()!;
    if (seen.has(target)) continue;
    seen.add(target);
    try {
      const { html } = await source.read(target, true);
      if (!html || /<!DOCTYPE|<!ENTITY/i.test(html)) continue;
      const root = parseFragment(html).childNodes.find(
        (n): n is Element => "tagName" in n,
      );
      if (!root || !["urlset", "sitemapindex"].includes(root.tagName)) continue;
      const isIndex = root.tagName === "sitemapindex";
      if (!isIndex) valid = true;
      for (const item of root.childNodes) {
        if (
          !("tagName" in item) ||
          item.tagName !== (isIndex ? "sitemap" : "url")
        )
          continue;
        const loc = item.childNodes.find(
          (n): n is Element => "tagName" in n && n.tagName === "loc",
        );
        if (!loc) continue;
        const url = href(text(loc), first);
        if (!url) continue;
        if (isIndex) {
          if (maps.length < 3 && !seen.has(url)) maps.push(url);
        } else if (listed.size < 500) listed.add(url);
      }
    } catch {
      /* Absence is not a permission or indexing verdict. */
    }
  }
  return valid ? listed : undefined;
}
export async function discover(
  plan: PlanInput,
  policy: Policy,
  probe: Probe,
  signal: AbortSignal,
) {
  const source = reader(probe, plan.urls[0], signal, plan.extended ? 35 : 13);
  const readings: Reading[] = [],
    urls = [...plan.urls],
    cap = plan.extended ? policy.sample : urls.length;
  let listed: Set<string> | undefined;
  const home = new URL(plan.urls[0]).origin + "/";
  for (let i = 0; i < urls.length && i < cap; i++) {
    const r = await inspect(
      urls[i],
      plan.urls.includes(urls[i]),
      source,
      plan.goal,
    );
    readings.push(r);
    if (i === 0 && r.page.status === 200) {
      listed = await sitemapSample(source, plan.urls[0]);
      if (plan.extended) {
        for (const candidate of [
          home,
          ...[...(listed || [])].slice(0, Math.floor(cap / 3)),
        ]) {
          if (!urls.includes(candidate) && urls.length < cap)
            urls.push(candidate);
        }
      }
    }
    if (r.page.deep && r.initial !== undefined) {
      const after =
        policy.integrations && probe.renderedTextLength
          ? await probe
              .renderedTextLength(r.page.url, signal)
              .catch(() => undefined)
          : undefined;
      if (
        after != null &&
        Number.isSafeInteger(after) &&
        after >= 0 &&
        after <= 12000
      )
        r.page.rendered = { initial: r.initial, after };
      r.checks.push({
        rule: "rendering",
        url: r.page.url,
        state: r.page.rendered
          ? after === r.initial
            ? "manual"
            : "observe"
          : "unknown",
        evidence: r.page.rendered
          ? "HTML " + r.initial + " → DOM " + after
          : "DOM —",
      });
    }
    if (plan.extended)
      for (const link of Object.keys(r.links))
        if (!urls.includes(link) && urls.length < cap) urls.push(link);
  }
  const graph = new Map(readings.map((r) => [r.page.url, r]));
  const queue = graph.has(home) ? [home] : [];
  if (graph.has(home)) graph.get(home)!.page.depth = 0;
  while (queue.length) {
    const current = graph.get(queue.shift()!)!;
    for (const url of Object.keys(current.links)) {
      const dest = graph.get(url);
      if (!dest || dest.page.depth !== undefined) continue;
      dest.page.depth = current.page.depth! + 1;
      queue.push(url);
    }
  }
  for (const [i, r] of readings.entries()) {
    const { page, links, checks } = r;
    page.sitemap = !listed
      ? "unknown"
      : listed.has(page.url)
        ? "listed"
        : "unseen";
    page.incoming = readings.filter(
      (x) => x !== r && Object.hasOwn(x.links, page.url),
    ).length;
    checks.push({
      url: page.url,
      rule: "sitemap",
      state: listed ? (listed.has(page.url) ? "pass" : "observe") : "unknown",
      evidence:
        "<loc> " +
        (listed ? Number(listed.has(page.url)) + " / " + listed.size : "—"),
    });
    checks.push({
      url: page.url,
      rule: "incoming",
      state: page.incoming
        ? "pass"
        : page.sitemap === "listed" && page.url !== home && readings.length > 1
          ? "observe"
          : "unknown",
      evidence:
        "a → " +
        page.incoming +
        " / " +
        readings.length +
        " · / → " +
        (page.depth ?? "—"),
    });
    const next = plan.urls[i + 1];
    for (const target of new Set([
      ...(next ? [next] : []),
      ...Object.keys(links).filter((url) =>
        readings.some(
          (o) => o.page.url === url && [404, 410].includes(o.page.status || 0),
        ),
      ),
    ])) {
      const end = readings.find((o) => o.page.url === target)?.page;
      const observed = Object.hasOwn(links, target);
      const state = !observed
        ? "manual"
        : !end || end.reason
          ? "unknown"
          : end.status === 404 || end.status === 410
            ? "issue"
            : end.status === 200 && end.final === target && links[target]
              ? "pass"
              : "observe";
      checks.push({
        url: page.url,
        target,
        state,
        rule: "route",
        evidence: observed
          ? (links[target] || "a ∅") + " · " + (end?.status ?? "—")
          : "URL → URL",
      });
      if (state === "issue") {
        const dst = readings.find((o) => o.page === end)!;
        dst.checks = dst.checks.filter((c) => c.rule !== "http");
      }
    }
    for (const target of page.alternates || []) {
      const other = readings.find((o) => o.page.url === target);
      checks.push({
        url: page.url,
        target,
        rule: "alternate",
        state: other?.page.alternates
          ? other.page.alternates.includes(page.url)
            ? "pass"
            : "observe"
          : "unknown",
        evidence: "hreflang",
      });
    }
    if (
      r.fingerprint &&
      readings.some(
        (other) => other !== r && other.fingerprint === r.fingerprint,
      )
    )
      checks.push({
        rule: "duplicate",
        url: page.url,
        state: "observe",
        evidence: "main ≈ main",
      });
  }
  return {
    pages: readings.map((x) => x.page),
    checks: readings.flatMap((x) => x.checks),
    calls: source.calls(),
  };
}
export async function measure(
  data: { pages: Page[]; checks: Check[] },
  plan: PlanInput,
  probe: Probe,
  signal: AbortSignal,
) {
  let calls = 0;
  for (const page of data.pages.filter(
    (x) => x.deep && x.status === 200 && !x.reason,
  )) {
    if (probe.search && !signal.aborted) {
      page.search = {};
      for (const source of ["inspection", "analytics", "bing"] as const) {
        if (signal.aborted) break;
        const item = await probe
          .search(source, page.url, "", signal)
          .catch(() => undefined);
        if (!item) continue;
        if ("verdict" in item) page.search.google = item;
        else if (source !== "inspection") page.search[source] = item;
      }
    }
    page.lab = {};
    page.field = {};
    for (const device of ["mobile", "desktop"] as const) {
      if (signal.aborted || (device === "desktop" && !plan.desktop)) continue;
      const url = page.url;
      if (probe.lab) {
        calls++;
        page.lab[device] = await probe
          .lab(url, device, signal)
          .catch(() => undefined);
      }
      if (probe.field) {
        calls++;
        page.field[device] = await probe
          .field(url, device, signal)
          .catch(() => undefined);
      }
      const lab = page.lab[device],
        field = page.field[device];
      data.checks.push({
        rule: "lcp",
        device,
        url,
        state: lab?.lcp == null ? "unknown" : lab.lcp > 2500 ? "issue" : "pass",
        evidence: device + " · " + (lab?.lcp == null ? "—" : lab.lcp + " ms"),
      });
      if (lab?.issues?.includes("color-contrast"))
        data.checks.push({
          rule: "contrast",
          device,
          url,
          state: "issue",
          evidence: device + " · color-contrast",
        });
      data.checks.push({
        rule: "vitals",
        device,
        url,
        state:
          field?.lcp == null || field.cls == null || field.inp == null
            ? "unknown"
            : field.lcp <= 2500 && field.inp <= 200 && field.cls <= 0.1
              ? "pass"
              : "observe",
        evidence: device + " · " + (field?.level || "—") + " · p75",
      });
    }
  }
  return calls;
}
