// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { type DatabaseSync } from "node:sqlite";
import { migratedDatabaseFixture } from "./helpers/migratedDatabase";
import { sandbox, fixtureProbe } from "./helpers/webmetry";
import {
  productResponse,
  webmetryAuth,
  legacyTarget,
  productMutation,
} from "../worker/webmetry";
import { authBaseForHost, apiBaseForHost } from "../lib/apiBase";
import {
  origin,
  wm,
  compare,
  plans,
  csv,
  type Plan,
  type Status,
  type DocumentView,
} from "../shared/webmetry";
import { account, pub } from "../../cloudflare/workers/api/src/webmetry/router";
import {
  invoicePeriod,
  pro,
  unlocked,
  useCredit,
} from "../../cloudflare/workers/api/src/webmetry/commerce";
import {
  normalize,
  reader,
  routable,
} from "../../cloudflare/workers/api/src/webmetry/probe";
import {
  fieldResult,
  labResult,
  inspectGoogle,
} from "../../cloudflare/workers/api/src/webmetry/providers";
import { step } from "../../cloudflare/workers/api/src/webmetry/jobs";
import { verifyTurnstile } from "../../cloudflare/workers/api/src/antispam";
import { contactRouter } from "../../cloudflare/workers/api/src/contact";
const fixture = migratedDatabaseFixture();
let sql: DatabaseSync, s: ReturnType<typeof sandbox>;
const base = "https://shop.example.org";
const admin = "/api/admin/compliance/webmetry/";
const token = () => crypto.randomUUID().replace(/-/g, "").repeat(2);
const input = (urls = [base + "/product"]) => ({
  urls,
  desktop: true,
  goal: "auto",
  extended: false,
  token: token(),
  receipt: token(),
  company_url: "",
});
const count = (table: string) =>
  sql.prepare("SELECT count(*) n FROM " + table).get()?.n;
async function run(urls?: string[], anonymous = false) {
  const body = input(urls);
  const res = await s.request((anonymous ? pub : account) + "/scan", body);
  expect(res.status).toBe(201);
  const { id } = (await res.json()) as { id: string };
  await s.tick();
  return { id, receipt: body.receipt };
}
const read = async (id: string) =>
  (await (await s.request(account + "/read", { id })).json()) as Status;
async function buy(id: string, plan: Plan = "report", revision = 1) {
  return s.request(account + "/order", {
    id,
    plan,
    consent: plan === "annual",
    lang: "ro",
    revision,
  });
}
beforeEach(() => {
  sql = fixture();
  s = sandbox(sql, false);
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw Error("unexpected network");
    }),
  );
});
afterEach(() => {
  sql.close();
  vi.unstubAllGlobals();
});
it("03 • tracking only, sensitive paths, timeouts, missing providers", async () => {
  expect(normalize(base + "/p?fbclid=1&utm_source=x#s")).toBe(base + "/p");
  for (const path of [
    "/login",
    "/token/a",
    "/api",
    "/p?id=1",
    "/%252F",
    "/mail@host",
  ])
    expect(() => normalize(base + path)).toThrow();
  s.probe.lab = async () => {
    throw Error("timeout");
  };
  const { id } = await run();
  expect(await read(id)).toMatchObject({
    state: "partial",
    report: { eligible: false, full: false },
  });
  expect((await buy(id)).status).toBe(409);
});
it("04 • distinct CrUX periods and devices, no synthetic INP", async () => {
  expect(await fieldResult(base, "mobile", async () => null)).toBeUndefined();
  const date = { year: 2026, month: 12, day: 1 };
  const field = await fieldResult(base, "mobile", async (key) =>
    key.url
      ? null
      : {
          record: {
            key,
            collectionPeriod: {
              firstDate: date,
              lastDate: { ...date, day: 28 },
            },
            metrics: {
              largest_contentful_paint: { percentiles: { p75: 2400 } },
            },
          },
        },
  );
  expect(field).toMatchObject({
    level: "origin",
    lcp: 2400,
    from: "2026-12-01",
  });
  expect(field?.inp).toBeUndefined();
  const lab = labResult(
    {
      lighthouseResult: {
        finalUrl: base + "/",
        categories: { seo: { score: 0.8 }, "best-practices": { score: 0.4 } },
        audits: { "total-blocking-time": { numericValue: 123 } },
      },
    },
    base + "/",
  );
  expect(lab).toMatchObject({ tbt: 123, seo: 80, best: 40 });
  expect(lab).not.toHaveProperty("inp");
});
it("05/06 • no paid evidence in preview, native claim, one immutable order and one owner", async () => {
  const ticket = await run([base + "/product", base + "/delivery"], true);
  const preview = await (await s.request(pub + "/progress", ticket)).text();
  expect(preview).toContain("404");
  expect(preview).not.toContain("keyboard");
  expect(preview).not.toContain('"target"');
  expect((await s.request(account + "/claim", ticket)).status).toBe(200);
  expect((await s.request(pub + "/progress", ticket)).status).toBe(404);
  expect((await buy(ticket.id)).status).toBe(409);
  const { id } = await run();
  expect((await buy(id)).status).toBe(200);
  expect((await read(id)).report?.full).toBe(true);
  expect(
    sql.prepare("SELECT total_cents FROM commerce_orders").get()?.total_cents,
  ).toBe(2500);
  expect((await read((await run()).id)).report?.full).toBe(false);
  s.as("bob");
  for (const k of ["claim", "read", "export"])
    expect((await s.request(account + "/" + k, ticket)).status).toBe(404);
});
it("07 • historical price alone never grants Pro, Lifetime has no renewal", async () => {
  const { id } = await run();
  sql
    .prepare(
      "INSERT INTO commerce_orders(id,user_id,items_json,total_cents,subtotal_cents,created_at,updated_at) VALUES('legacy','alice',?,19900,19900,1,1)",
    )
    .run(JSON.stringify([{ sku: "avy-compliance-report" }]));
  expect(await pro(s.DB, "alice")).toBeNull();
  expect((await buy(id, "lifetime")).status).toBe(200);
  expect(await pro(s.DB, "alice")).toMatchObject({
    plan: "lifetime",
    until: null,
  });
  expect(count("billing_subscriptions")).toBe(0);
  expect((await buy(id, "lifetime")).status).toBe(409);
});
it("08 • paid period is independent of cancellation, failure, renewal and restoration", async () => {
  const { id } = await run();
  expect(
    (
      await s.request(account + "/order", {
        id,
        plan: "annual",
        revision: 1,
        lang: "en",
        consent: false,
      })
    ).status,
  ).toBe(409);
  const res = await buy(id, "annual");
  expect(res.status).toBe(200);
  const { orderId } = (await res.json()) as { orderId: string };
  const sub = "sub_" + orderId;
  const initial = await pro(s.DB, "alice");
  expect(initial?.plan).toBe("annual");
  expect(
    (await s.event("invoice.payment_failed", { subscription: sub }, "fail"))
      .status,
  ).toBe(200);
  await s.event(
    "customer.subscription.updated",
    { id: sub, status: "active", cancel_at_period_end: true },
    "stop",
  );
  expect(await pro(s.DB, "alice")).toMatchObject({
    cancel: true,
    until: initial?.until,
  });
  const now = Date.now(),
    year = 365 * 86400000;
  sql
    .prepare("UPDATE webmetry_periods SET start=?,end=?")
    .run(now - year - 10000, now - 10000);
  expect(await pro(s.DB, "alice")).toBeNull();
  const invoice = {
    order: "stripe-invoice-in_2",
    id: "in_2",
    subscription: sub,
    sku: plans.annual.sku,
    owner: "alice",
    currency: "RON",
    interval: "year",
    quantity: 1,
    amount: 9900,
    start: now - 5000,
    end: now + year - 5000,
    paid: true,
  };
  expect(await invoicePeriod(s.DB, invoice)).toBe(false);
  const result = await s.event(
    "invoice.paid",
    {
      subscription: sub,
      id: "in_2",
      payment_intent: "pi_2",
      amount_paid: 9900,
      currency: "ron",
      billing_reason: "subscription_cycle",
      status: "paid",
      parent: {
        subscription_details: {
          subscription: sub,
          metadata: {
            order_id: orderId,
            user_id: "alice",
            sku: plans.annual.sku,
          },
        },
      },
      lines: {
        has_more: false,
        data: [
          {
            quantity: 1,
            amount: 9900,
            plan: { interval: "year", interval_count: 1 },
            period: {
              start: Math.floor(invoice.start / 1000),
              end: Math.floor(invoice.end / 1000),
            },
          },
        ],
      },
    },
    "renew",
  );
  expect(result.status).toBe(200);
  expect(count("webmetry_periods")).toBe(2);
  expect(await invoicePeriod(s.DB, invoice)).toBe(false);
  expect((await pro(s.DB, "alice"))?.until).toBe(
    Math.floor(invoice.end / 1000) * 1000,
  );
});
it("09/24 • duplicate tabs, raw signatures, delayed events and no fiscal provider", async () => {
  const { id } = await run();
  expect(
    (await s.event("checkout.session.completed", {}, "unsigned", false)).status,
  ).toBe(400);
  const results = await Promise.all([buy(id), buy(id)]);
  expect(results.some((r) => r.ok)).toBe(true);
  const order = sql.prepare("SELECT order_id FROM webmetry_orders").get()
    ?.order_id as string;
  await s.settle(order);
  for (const table of [
    "commerce_orders",
    "billing_order_fulfillments",
    "financial_revenues",
    "checkout_receipts",
    "billing_checkout_sessions",
  ])
    expect(count(table)).toBe(1);
  expect(await unlocked(s.DB, "alice", id)).toBe(true);
  expect(count("billing_invoices")).toBe(1);
  expect(sql.prepare("SELECT status FROM billing_invoices").get()?.status).toBe(
    "pending",
  );
});
it("10 • refund is scoped to the license, independent report survives", async () => {
  const { id } = await run();
  await buy(id);
  const { orderId } = (await (await buy(id, "lifetime")).json()) as {
    orderId: string;
  };
  expect((await buy(id, "annual")).status).toBe(409);
  await s.event(
    "charge.refunded",
    {
      refunded: false,
      amount_refunded: 1,
      payment_intent: "pi_" + orderId,
      currency: "ron",
    },
    "partial",
  );
  expect(await pro(s.DB, "alice")).toBeTruthy();
  await s.event(
    "charge.refunded",
    {
      refunded: true,
      amount_refunded: 19900,
      payment_intent: "pi_" + orderId,
      currency: "ron",
    },
    "refund",
  );
  expect(await pro(s.DB, "alice")).toBeNull();
  expect(await unlocked(s.DB, "alice", id)).toBe(true);
});
it("11/25/28 • CAS, history, rollback and old paid report survive stopped sales", async () => {
  const { id } = await run();
  await buy(id);
  const other = await run();
  const cfg = JSON.parse(
    String(sql.prepare("SELECT config FROM webmetry_policy").get()?.config),
  );
  const input = {
    revision: 1,
    reason: "pause new scans",
    config: { ...cfg, sales: false, engine: false },
  };
  expect((await s.request(admin + "policy", input)).status).toBe(200);
  expect((await s.request(admin + "policy", input)).status).toBe(409);
  expect((await buy(other.id)).status).toBe(409);
  expect((await read(id)).report?.full).toBe(true);
  expect(
    (await s.request(admin + "policy", { ...input, revision: 2, config: cfg }))
      .status,
  ).toBe(200);
  expect(count("webmetry_policy")).toBe(3);
  expect((await buy(other.id)).status).toBe(409);
});
it("12/23 • one lease, resume persisted stage once, cancellation cannot replay", async () => {
  const { id } = (await (
    await s.request(account + "/scan", input())
  ).json()) as { id: string };
  const action = (action: string) =>
    s.request(admin + "action", {
      action,
      id,
      revision: 1,
      reason: "local maintenance",
      ...sql
        .prepare("SELECT updated,stage FROM webmetry_runs WHERE id=?")
        .get(id),
    });
  expect((await action("pause")).status).toBe(200);
  await s.tick();
  expect((await read(id)).state).toBe("paused");
  expect((await action("resume")).status).toBe(200);
  const claimed = await Promise.all([
    step(s.DB, s.probe, id),
    step(s.DB, s.probe, id),
  ]);
  expect(claimed.filter(Boolean)).toHaveLength(1);
  await s.tick();
  await s.tick();
  expect((await read(id)).state).toBe("ready");
  expect(
    sql
      .prepare(
        "SELECT count(*) AS n FROM webmetry_log WHERE stage=1 AND state='done'",
      )
      .get()?.n,
  ).toBe(1);
  expect(count("commerce_orders")).toBe(0);
});
it("13 • verified property, sample capped at 25, one-use code, revocation and expiry", async () => {
  const { id } = await run();
  await buy(id, "lifetime");
  expect(
    (
      await s.request(account + "/scan", {
        ...input(),
        project: "bob",
        extended: true,
      })
    ).status,
  ).toBe(403);
  const { id: second } = (await (
    await s.request(account + "/scan", {
      ...input(),
      project: "alice",
      extended: true,
    })
  ).json()) as { id: string };
  await s.tick();
  expect((await read(second)).report?.pages).toHaveLength(25);
  expect((await read(second)).report?.pages.filter((p) => p.deep)).toHaveLength(
    1,
  );
  await s.request(account + "/unlock", { id: second });
  const pages = (await read(second)).report!.pages;
  expect(pages.find((p) => p.url === base + "/unlinked")).toMatchObject({
    sitemap: "listed",
    incoming: 0,
  });
  expect(pages.find((p) => p.url === base + "/product")).toMatchObject({
    depth: 1,
    entities: ["Product"],
    rendered: { after: 120 },
  });
  const create = async () => {
    const { grant, code } = (await (
      await s.request(account + "/share", { id: second, brand: "Studio Test" })
    ).json()) as { grant: string; code: string };
    const { session } = (await (
      await s.request(pub + "/exchange", { id: grant, code })
    ).json()) as { session: string };
    expect(
      (await s.request(pub + "/exchange", { id: grant, code })).status,
    ).toBe(404);
    return { id: grant, session };
  };
  const share = await create();
  const r = await s.request(pub + "/shared", share);
  expect(r.status).toBe(200);
  expect(await r.text()).not.toContain("alice");
  await s.request(account + "/revoke", { id: second });
  expect((await s.request(pub + "/shared", share)).status).toBe(404);
  const newer = await create();
  sql.exec("UPDATE webmetry_grants SET expires=0");
  expect((await s.request(pub + "/shared", newer)).status).toBe(404);
});
it("15/17/18/19 • host allowlist, noindex, auth transport and recovery exceptions", async () => {
  const root = existsSync("dist/client/_wm") ? "dist/client" : "dist";
  const assets = {
    fetch: async (r: Request) =>
      new Response(readFileSync(root + new URL(r.url).pathname)),
  };
  for (const path of ["/", "/en"]) {
    const html = await (await productResponse(
      new Request(origin + path),
      assets,
      true,
    ))!.text();
    expect(html).toContain('rel="canonical" href="' + origin + path + '"');
    expect(html).toContain("noindex,nofollow");
    expect(html).toContain("x-default");
    expect(html.match(/<h1>/g)).toHaveLength(1);
  }
  for (const path of [
    "/blog",
    "/intern",
    "/api/admin/compliance/settings",
    "/v1/admin",
    "/_wm/en.wm",
    "/not-found",
  ])
    expect(
      (await productResponse(new Request(origin + path), assets, true, true))
        ?.status,
    ).toBeGreaterThanOrEqual(400);
  const privateRes = await productResponse(
    new Request(origin + "/share/" + crypto.randomUUID()),
    assets,
    true,
  );
  expect(privateRes?.headers.get("Cache-Control")).toContain("no-store");
  expect(await privateRes!.text()).not.toMatch(/AVYRON|og:title|canonical/);
  const url = "https://avyron.ro/servicii/audit-website";
  expect(legacyTarget(new URL(url + "?report=x"), true)).toBeNull();
  expect(legacyTarget(new URL(url + "?foo=x"), true)).toBe(origin + "/");
  expect(legacyTarget(new URL(url), false)).toBeNull();
  for (const env of ["", "https://other.invalid"]) {
    expect(apiBaseForHost(wm.host, env)).toBe("");
    expect(authBaseForHost(wm.host, env)).toBe(wm.auth);
  }
  const req = (url: string, source = origin) =>
    new Request(url, { method: "POST", headers: { origin: source } });
  expect(webmetryAuth(req(wm.auth + "/api/auth/refresh"))).toBe(true);
  expect(webmetryAuth(req(wm.auth + "/api/auth/login"))).toBe(false);
  expect(
    webmetryAuth(req(wm.auth + "/api/auth/refresh", "https://evil.example")),
  ).toBe(false);
  expect(productMutation(req(origin + pub + "/scan"))).toBe(true);
  expect(productMutation(req(origin + "/api/admin/compliance/settings"))).toBe(
    false,
  );
});
it("16 • comparison never treats missing data or homepage redirect as fixed", async () => {
  const { id } = await run([base + "/product", base + "/delivery"]);
  expect((await buy(id)).status).toBe(409);
  const doc = (await read(id)).report!;
  const after = (state: string) =>
    ({
      ...doc,
      checks: doc.checks.map((x) => (x.rule === "route" ? { ...x, state } : x)),
    }) as DocumentView;
  for (const [state, expected] of [
    ["pass", "fixed"],
    ["issue", "persistent"],
    ["observe", "unverified"],
    ["unknown", "unverified"],
  ])
    expect(compare(doc, after(state), "route")[0].change).toBe(expected);
  expect(compare(after("pass"), doc, "route")[0].change).toBe("new");
  const paid = await run([base + "/", base + "/product"]);
  await buy(paid.id);
  const r = await s.request(account + "/retest", { id: paid.id, rule: "alt" });
  expect(r.status).toBe(201);
  const next = (await r.json()) as { id: string };
  await s.tick();
  expect((await read(next.id)).report?.full).toBe(true);
  expect(count("commerce_orders")).toBe(1);
});
it("20 • anti-spam before billing and consumed token rejection", async () => {
  const data = input();
  expect(
    (await s.request(pub + "/scan", { ...data, token: "bad" })).status,
  ).toBe(403);
  expect(count("webmetry_runs")).toBe(0);
  await s.request(pub + "/scan", data);
  expect((await s.request(pub + "/scan", data)).status).toBe(403);
  for (const [action, hostname] of [
    ["login", wm.host],
    ["compliance-scan", "avyron.ro"],
  ]) {
    vi.stubGlobal("fetch", async () =>
      Response.json({ success: true, action, hostname }),
    );
    expect(
      (
        await verifyTurnstile("test", "mock", "", {
          expectedAction: "compliance-scan",
          allowedHostnames: wm.host,
        })
      ).ok,
    ).toBe(false);
  }
});
it("21 • concurrent last credit is spent once, re-reading cannot debit", async () => {
  const a = await run(),
    b = await run();
  await buy(a.id, "lifetime");
  const attempts = await Promise.all(
    [a, b].map((x) => useCredit(s.DB, "alice", x.id, 1, 1)),
  );
  expect(attempts.filter(Boolean)).toHaveLength(1);
  await read(a.id);
  await read(b.id);
  expect(count("webmetry_usage")).toBe(1);
});
it("22 • pinned transport blocks private DNS after redirect and sends no credentials", async () => {
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "10.0.0.1",
    "100.64.0.1",
    "::1",
    "fc00::1",
    "0.0.0.0",
    "192.0.2.1",
  ])
    expect(routable(ip)).toBe(false);
  let n = 0;
  const probe = fixtureProbe();
  probe.resolve = async () => [++n <= 2 ? "93.184.216.34" : "127.0.0.1"];
  probe.connect = vi.fn(async (url, ip, init) => {
    expect(ip).toBe("93.184.216.34");
    expect(init.credentials).toBe("omit");
    expect(JSON.stringify(init.headers)).not.toMatch(/cookie|authorization/i);
    return url.endsWith("robots.txt")
      ? new Response("", { status: 404 })
      : new Response(null, { status: 302, headers: { location: "/other" } });
  });
  await expect(
    reader(probe, base, new AbortController().signal, 5).read(base),
  ).rejects.toThrow("destination");
  expect(probe.connect).toHaveBeenCalledTimes(2);
});
it("26 • no automatic lead, explicit contact retries deduplicate in native handler", async () => {
  await run();
  expect(count("leads")).toBe(0);
  const body = new FormData();
  for (const [k, v] of Object.entries({
    name: "Test Account",
    phone: "0711111111",
    email: "test@example.org",
    business: "example.org",
    description: "Solicitare verificare pagină",
    product: "compliance-audit",
    consent: "yes",
    request_id: crypto.randomUUID(),
    turnstileToken: "test",
  }))
    body.set(k, v);
  vi.stubGlobal("fetch", async () =>
    Response.json({ success: true, action: "contact-demo", hostname: wm.host }),
  );
  for (let i = 0; i < 2; i++)
    await contactRouter.request(
      origin + "/api/contact/demo",
      { method: "POST", body },
      {
        ...s.env,
        TURNSTILE_SECRET: "mock",
        TURNSTILE_ALLOWED_HOSTNAMES: wm.host,
        PUBLIC_API_RATE_LIMITER: { limit: async () => ({ success: true }) },
      } as typeof s.env,
    );
  expect(count("leads")).toBe(1);
});
it("27 • formula-safe CSV and verified read-only property", async () => {
  expect(csv([["=1", "\r@cmd", "\t+1", "-1"]])).toContain(
    `"'=1","' @cmd","' +1","'-1"`,
  );
  const g = {
    project: "a",
    owner: "alice",
    origin: base,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    expires: Date.now() + 10000,
  };
  const send = vi.fn(async () =>
    Response.json({
      inspectionResult: { indexStatusResult: { verdict: "PASS" } },
    }),
  );
  expect(await inspectGoogle(g, "bob", "a", base, send)).toBeUndefined();
  expect(send).not.toHaveBeenCalled();
  expect(await inspectGoogle(g, "alice", "a", base, send)).toEqual({
    verdict: "PASS",
  });
});

it("12/23 • revocation between scheduling and collection prevents even the first request", async () => {
  const { id } = await run();
  await buy(id, "lifetime");
  expect((await s.request(account + "/unlock", { id })).status).toBe(200);
  expect(
    (await s.request(account + "/project", { id, project: "alice" })).status,
  ).toBe(200);
  const rule = (await read(id)).report!.checks[0].rule;
  expect((await s.request(account + "/monitor", { id, rule })).status).toBe(
    200,
  );
  sql.prepare("UPDATE webmetry_runs SET monitor_at=1 WHERE id=?").run(id);
  await s.tick();
  const child = sql
    .prepare("SELECT id,state,scheduled FROM webmetry_runs WHERE previous=?")
    .get(id)!;
  expect(child).toMatchObject({ state: "queued", scheduled: 1 });
  expect((await s.request(account + "/monitor", { id, rule: "" })).status).toBe(
    200,
  );
  await s.tick();
  expect(
    sql
      .prepare("SELECT state,reason FROM webmetry_runs WHERE id=?")
      .get(child.id),
  ).toMatchObject({ state: "review", reason: "access" });
  expect(
    sql
      .prepare("SELECT sum(calls) n FROM webmetry_log WHERE run=?")
      .get(child.id)?.n,
  ).toBe(0);
  expect(count("webmetry_usage")).toBe(1);
});
it("08/09 • invalid initial or renewal invoice cannot grant service or create a renewal", async () => {
  const { id } = await run();
  const { orderId } = (await (await buy(id, "annual")).json()) as {
    orderId: string;
  };
  const sub = "sub_" + orderId;
  const original = await pro(s.DB, "alice");
  const bad = {
    subscription: sub,
    id: "in_forged",
    amount_paid: 9900,
    currency: "ron",
    billing_reason: "subscription_cycle",
    status: "paid",
    parent: {
      subscription_details: {
        subscription: sub,
        metadata: { order_id: orderId, user_id: "bob", sku: plans.annual.sku },
      },
    },
    lines: {
      has_more: false,
      data: [
        {
          quantity: 1,
          amount: 9900,
          plan: { interval: "year", interval_count: 1 },
          period: { start: 10, end: 31536010 },
        },
      ],
    },
  };
  expect((await s.event("invoice.paid", bad, "wrong_owner")).status).toBe(400);
  expect(count("webmetry_periods")).toBe(1);
  expect(count("commerce_orders")).toBe(1);
  expect(await pro(s.DB, "alice")).toEqual(original);
});

it("Cost Guard • cached metrics are private, fresh on retest, and unknown attempts cannot replay", async () => {
  const lab = vi.spyOn(s.probe, "lab");
  const { id } = await run();
  expect(lab).toHaveBeenCalledTimes(2);
  await run();
  expect(lab).toHaveBeenCalledTimes(2);
  expect(
    sql
      .prepare(
        "SELECT count(*) n FROM webmetry_measurements WHERE state='cached'",
      )
      .get()?.n,
  ).toBe(3);
  s.as("bob");
  await run();
  expect(lab).toHaveBeenCalledTimes(4);
  s.as("alice");
  await buy(id);
  const retest = await s.request(account + "/retest", { id, rule: "lcp" });
  expect(retest.status).toBe(201);
  await s.tick();
  expect(lab).toHaveBeenCalledTimes(6);
  const row = sql
    .prepare("SELECT id FROM webmetry_runs WHERE previous=?")
    .get(id)!;
  sql
    .prepare(
      "UPDATE webmetry_runs SET state='running',due=0,stage=2,data=? WHERE id=?",
    )
    .run(
      JSON.stringify({
        pages: [{ url: base + "/product", deep: true, status: 200 }],
        checks: [],
      }),
      row.id,
    );
  sql
    .prepare(
      "UPDATE webmetry_measurements SET state='reserved',result=NULL,created=0 WHERE run=? AND provider='lab'",
    )
    .run(row.id);
  await s.tick();
  expect(lab).toHaveBeenCalledTimes(6);
  expect(
    sql
      .prepare(
        "SELECT count(*) n FROM webmetry_measurements WHERE state='review'",
      )
      .get()?.n,
  ).toBe(2);
});
it("external binding • no unbudgeted optional measurement, no unverified peer", async () => {
  const { isolatedTransport } =
    await import("../../cloudflare/workers/api/src/webmetry/gateway");
  expect(isolatedTransport(s.env)).toBeUndefined();
  const calls: string[] = [];
  Object.assign(s.env, {
    WEBMETRY_UI: "true",
    WEBMETRY_EGRESS_VERSION: "pinned-v1",
    WEBMETRY_EGRESS: {
      fetch: async (url: string, init: RequestInit) => {
        calls.push(url);
        expect(init.credentials).toBe("omit");
        if (url.endsWith("/resolve")) return Response.json(["93.184.216.34"]);
        return new Response("No", {
          headers: { "x-webmetry-peer": "127.0.0.1" },
        });
      },
    },
  });
  const probe = isolatedTransport(s.env)!;
  await expect(
    reader(probe, base + "/", AbortSignal.timeout(3000), 4).read(base + "/"),
  ).rejects.toThrow("peer");
  expect(calls).toEqual([
    "https://webmetry.internal/v1/resolve",
    "https://webmetry.internal/v1/read",
  ]);
  delete s.probe.simulated;
  const lab = vi.spyOn(s.probe, "lab");
  const { id } = await run();
  expect(lab).not.toHaveBeenCalled();
  expect((await read(id)).state).toBe("partial");
  expect(
    sql
      .prepare(
        "SELECT count(*) n FROM webmetry_measurements WHERE state='blocked'",
      )
      .get()?.n,
  ).toBe(5);
});
it("Checkout • native fields, private payment status, independent disputes and re-purchase after full refund", async () => {
  const { id } = await run();
  const { orderId } = (await (
    await s.request(account + "/order", {
      id,
      plan: "report",
      revision: 1,
      lang: "en",
      consent: false,
    })
  ).json()) as { orderId: string };
  expect(s.checkout.get(orderId)).toMatchObject({
    locale: "en",
    mode: "payment",
    success_url: origin + "/en/report/" + id + "?checkout=return",
    cancel_url: origin + "/en/report/" + id + "?checkout=cancel",
    "line_items[0][price_data][unit_amount]": 2500,
  });
  expect((await read(id)).payment?.state).toBe("confirmed");
  const charge = {
    payment_intent: "pi_" + orderId,
    currency: "ron",
    amount: 2500,
    status: "under_review",
  };
  for (const key of ["same", "same"])
    await s.event("charge.dispute.created", charge, key);
  await s.event("charge.dispute.closed", { ...charge, status: "won" }, "won");
  expect(count("webmetry_reviews")).toBe(2);
  expect(await unlocked(s.DB, "alice", id)).toBe(true);
  await s.event(
    "charge.refunded",
    { ...charge, refunded: true, amount_refunded: 2500 },
    "ref",
  );
  expect((await read(id)).payment?.state).toBe("refunded");
  expect((await buy(id)).ok).toBe(true);
  expect(count("webmetry_orders")).toBe(2);
  expect(await unlocked(s.DB, "alice", id)).toBe(true);
});
it("Annual reconciliation • repair missing paid period only against existing native receipt", async () => {
  const { reconcilePeriods } =
    await import("../../cloudflare/workers/api/src/webmetry/commerce");
  const { id } = await run();
  const { orderId } = (await (await buy(id, "annual")).json()) as {
    orderId: string;
  };
  expect(s.checkout.get(orderId)).toMatchObject({
    mode: "subscription",
    "line_items[0][price_data][recurring][interval]": "year",
  });
  const paid = sql.prepare("SELECT * FROM webmetry_periods").get()!;
  sql.exec("DELETE FROM webmetry_periods");
  expect((await read(id)).payment?.state).toBe("pending");
  const list = async (subscription: string) => [
    {
      id: paid.invoice,
      status: "paid",
      billing_reason: "subscription_create",
      currency: "ron",
      amount_paid: 9900,
      parent: {
        subscription_details: {
          subscription,
          metadata: {
            order_id: orderId,
            user_id: "alice",
            sku: plans.annual.sku,
          },
        },
      },
      lines: {
        has_more: false,
        data: [
          {
            quantity: 1,
            amount: 9900,
            period: {
              start: Number(paid.start) / 1000,
              end: Number(paid.end) / 1000,
            },
            plan: { interval: "year", interval_count: 1 },
          },
        ],
      },
    },
  ];
  expect(await reconcilePeriods(s.DB, list)).toBe(1);
  expect(await reconcilePeriods(s.DB, list)).toBe(0);
  expect(count("billing_invoices")).toBe(1);
  expect((await read(id)).payment?.state).toBe("confirmed");
});

it("Read-only archive • authenticated reports and exports survive UI rollback", async () => {
  const assets = { fetch: async () => new Response("asset") };
  const request = (path: string) =>
    productResponse(
      new Request(origin + path, { method: "POST", headers: { origin } }),
      assets,
      true,
      true,
      true,
      true,
    );
  expect(await request(account + "/read")).toBeNull();
  expect(await request(account + "/export")).toBeNull();
  for (const path of [
    account + "/scan",
    account + "/unlock",
    account + "/share",
    account + "/order",
    pub + "/scan",
  ])
    expect((await request(path))?.status).toBe(403);
  expect(
    (
      await productResponse(
        new Request(origin + "/en"),
        assets,
        true,
        true,
        true,
        true,
      )
    )?.headers.get("location"),
  ).toBe(origin + "/en/projects");
  const report = await productResponse(
    new Request(origin + "/report/" + crypto.randomUUID()),
    assets,
    true,
    true,
    true,
    true,
  );
  expect(report?.status).toBe(200);
  expect(report?.headers.get("x-robots-tag")).toContain("noindex");
});
it("Verified read connections • exact page, source periods, revocation, redaction and no cross-owner access", async () => {
  const { searchRequest, searchResult } =
    await import("../../cloudflare/workers/api/src/webmetry/providers");
  const url = base + "/product";
  const analytics = searchRequest("analytics", url, Date.now());
  expect(
    searchResult(analytics, {
      rows: [{ keys: [base], clicks: 2, impressions: 25 }],
    }),
  ).toBeUndefined();
  const google = searchResult(analytics, {
    rows: [{ keys: [url], clicks: 2, impressions: 25 }],
  });
  const bing = searchResult(searchRequest("bing", url, Date.now()), {
    d: [
      {
        Query: url,
        Clicks: 9,
        Impressions: 30,
        Date: "/Date(" + (Date.now() - 604800000) + "+0000)/",
      },
    ],
  });
  expect(bing).toMatchObject({ clicks: 9, impressions: 30 });
  const { id } = await run();
  await buy(id, "lifetime");
  for (const source of ["google", "bing"])
    sql
      .prepare(
        "INSERT INTO webmetry_connections VALUES('alice','alice',?,?,?,?,NULL)",
      )
      .run(base, source, "synthetic_" + source, Date.now() + 86400000);
  const search = vi.fn(async (source: string) =>
    source === "analytics"
      ? google
      : source === "bing"
        ? bing
        : { verdict: "PASS" },
  );
  s.probe.search = search;
  const scan = async () => {
    const { id: runId } = (await (
      await s.request(account + "/scan", { ...input(), project: "alice" })
    ).json()) as { id: string };
    await s.tick();
    expect((await read(runId)).report?.pages[0].search).toBeUndefined();
    await s.request(account + "/unlock", { id: runId });
    return (await read(runId)).report?.pages[0].search;
  };
  expect(await scan()).toMatchObject({
    analytics: google,
    bing,
    google: { verdict: "PASS" },
  });
  expect(search).toHaveBeenCalledTimes(3);
  const body = { origin: base, project: "alice", provider: "google" };
  s.as("bob");
  expect((await s.request(account + "/disconnect", body)).status).toBe(400);
  s.as("alice");
  expect((await s.request(account + "/disconnect", body)).ok).toBe(true);
  expect((await scan())?.analytics).toBeUndefined();
  expect(search).toHaveBeenCalledTimes(3);
});

it("Cost Guard • enforce one free unit through the native atomic usage ledger", async () => {
  sql.exec(`INSERT INTO ai_agents(id,slug,name,status,created_at,updated_at) VALUES('wm','webmetry','Synthetic','active',1,1);
 INSERT INTO financial_vendors(id,name,category,status,created_at,updated_at) VALUES('webmetry-lab','Lab fixture','other','free',1,1);
 INSERT INTO financial_agent_provider_policies(agent_slug,vendor_id,status,daily_budget_minor,monthly_budget_minor,max_request_cost_minor,created_at,updated_at) VALUES('webmetry','webmetry-lab','active',0,0,0,1,1);
 INSERT INTO financial_provider_quotas(id,vendor_id,quota_type,quota_total,status,created_at,updated_at) VALUES('wm_test','webmetry-lab','requests',1,'active',1,1);`);
  delete s.probe.simulated;
  const lab = vi.spyOn(s.probe, "lab");
  await run();
  expect(lab).toHaveBeenCalledTimes(1);
  expect(
    sql
      .prepare(
        "SELECT quota_used FROM financial_provider_quotas WHERE id='wm_test'",
      )
      .get()?.quota_used,
  ).toBe(1);
  expect(
    sql
      .prepare(
        "SELECT count(*) n FROM financial_usage_events WHERE vendor_id='webmetry-lab' AND decision='allowed'",
      )
      .get()?.n,
  ).toBe(1);
});

it("Guest delivery • proof, single order, one-use redemption, separate identity and refund", async () => {
  const proof = await run(undefined, true);
  const { id } = proof;
  const data = {
    ...proof,
    lang: "en",
    name: "Guest Test",
    email: "alice@example.test",
    revision: 1,
  };
  expect((await s.request(pub + "/letter", proof)).status).toBe(404);
  expect(
    (await s.request(pub + "/guest", { ...data, receipt: token() })).status,
  ).toBe(404);
  expect(
    (await s.request(pub + "/guest", { ...data, plan: "annual" })).status,
  ).toBe(400);
  expect(count("webmetry_deliveries")).toBe(0);
  const paid = await s.request(pub + "/guest", data);
  expect(paid.status).toBe(200);
  const value = (await paid.json()) as Status;
  expect(value).toMatchObject({
    guest: true,
    simulatedMail: true,
    report: { full: true },
    payment: { state: "confirmed" },
  });
  expect(JSON.stringify(value)).not.toContain(data.email);
  expect((await s.request(account + "/claim", proof)).status).toBe(404);
  expect((await s.request(account + "/read", { id })).status).toBe(404);
  expect((await s.request(pub + "/guest", data)).status).toBe(200);
  expect(
    (await s.request(pub + "/guest", { ...data, email: "bob@example.test" }))
      .status,
  ).toBe(409);
  expect(count("webmetry_orders")).toBe(1);
  expect(count("webmetry_deliveries")).toBe(1);
  const { path, text } = (await (
    await s.request(pub + "/letter", proof)
  ).json()) as { path: string; text: string };
  expect(path).toContain("/en/report/" + id + "#access=");
  expect(text).not.toContain(base);
  const access = path.split("=")[1];
  expect(
    JSON.stringify(sql.prepare("SELECT * FROM webmetry_deliveries").get()),
  ).not.toContain(access);
  const redeemed = await s.request(pub + "/redeem", { id, access });
  expect(redeemed.status).toBe(200);
  expect(redeemed.headers.get("set-cookie")).toContain("HttpOnly");
  expect((await s.request(pub + "/redeem", { id, access })).status).toBe(404);
  const { session: receipt } = (await redeemed.json()) as { session: string };
  const readGuest = async () =>
    (await (
      await s.request(pub + "/progress", { id, receipt })
    ).json()) as Status;
  expect((await readGuest()).report?.full).toBe(true);
  await s.event(
    "charge.refunded",
    {
      payment_intent: "pi_" + value.payment!.id,
      currency: "ron",
      amount: 2500,
      refunded: true,
      amount_refunded: 2500,
    },
    "guest-refund",
  );
  expect((await s.request(pub + "/progress", { id, receipt })).status).toBe(
    404,
  );
  expect(count("webmetry_deliveries")).toBe(0);
  expect((await s.request(pub + "/letter", proof)).status).toBe(404);
  expect((await s.request(pub + "/guest", data)).status).toBe(200);
  expect((await s.request(pub + "/progress", { id, receipt })).status).toBe(
    404,
  );
  const next = (await (await s.request(pub + "/letter", proof)).json()) as {
    path: string;
  };
  expect(next.path).not.toBe(path);
  sql.exec("UPDATE webmetry_deliveries SET expires=0");
  expect(
    (await s.request(pub + "/redeem", { id, access: next.path.split("=")[1] }))
      .status,
  ).toBe(404);
  expect((await s.request(pub + "/progress", { id, receipt })).status).toBe(
    404,
  );
});
it("Account delivery • only the confirmed owner receives a link without a bearer secret", async () => {
  const { id } = await run();
  expect((await s.request(account + "/letter", { id })).status).toBe(403);
  await buy(id);
  const msg = await (await s.request(account + "/letter", { id })).json();
  expect(msg).toMatchObject({ path: "/report/" + id });
  expect((await s.request(pub + "/progress", { id })).status).toBe(404);
});

it("Delivery transport • deny early access, avoid retries after uncertain acceptance", async () => {
  const { notifyReport } =
    await import("../../cloudflare/workers/api/src/webmetry/delivery");
  const { id } = await run();
  const send = vi.fn(async (_notice: { to: string; text: string }) => {
    throw Error("transport_timeout");
  });
  await notifyReport(s.DB, id, "alice", "ro", send);
  expect(send).not.toHaveBeenCalled();
  sql.exec("UPDATE users SET email_verified=0 WHERE id='alice'");
  await buy(id);
  expect(count("webmetry_deliveries")).toBe(0);
  sql.exec("UPDATE users SET email_verified=1 WHERE id='alice'");
  await expect(notifyReport(s.DB, id, "alice", "en", send)).rejects.toThrow(
    "transport_timeout",
  );
  await notifyReport(s.DB, id, "alice", "en", send);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0]).toMatchObject({
    to: "alice@example.test",
    text: expect.stringContaining(origin + "/en/report/" + id),
  });
  expect(
    sql.prepare("SELECT state FROM webmetry_deliveries").get()?.state,
  ).toBe("review");
});
it("SEO • sitemap contains precisely both home pages and the fourteen guides, private routes always excluded", async () => {
  const { topics, guidePath } = await import("../shared/webmetryGuides");
  const root = existsSync("dist/client/_wm") ? "dist/client" : "dist";
  const assets = {
    fetch: async (r: Request) =>
      new Response(readFileSync(root + new URL(r.url).pathname)),
  };
  const fetchPage = async (path: string, index = true) =>
    (await productResponse(
      new Request(origin + path),
      assets,
      true,
      false,
      index,
    ))!;
  const sitemap = await (await fetchPage("/sitemap.xml")).text();
  const paths = [
    "/",
    "/en",
    ...topics.flatMap((k) => [guidePath("ro", k), guidePath("en", k)]),
  ];
  expect(new Set(paths).size).toBe(16);
  expect(sitemap.match(/<loc>/g)).toHaveLength(16);
  for (const path of paths) {
    expect(sitemap).toContain("<loc>" + origin + path + "</loc>");
    const page = await fetchPage(path);
    expect(page.headers.get("x-robots-tag")).toBe("index, follow");
    expect(await page.text()).toContain('name="robots" content="index,follow"');
  }
  expect((await fetchPage("/en/guides/not-a-topic")).status).toBe(404);
  expect(
    (await fetchPage(paths[2] + "?ref=test")).headers.get("x-robots-tag"),
  ).toContain("noindex");
  expect(
    (await fetchPage("/report/" + crypto.randomUUID())).headers.get(
      "x-robots-tag",
    ),
  ).toContain("noindex");
  expect(await (await fetchPage("/robots.txt", false)).text()).toContain(
    "Disallow: /",
  );
});
