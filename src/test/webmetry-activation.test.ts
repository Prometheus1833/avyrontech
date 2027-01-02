// @vitest-environment node
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { Hono } from "hono";
import { type DatabaseSync } from "node:sqlite";
import { migratedDatabaseFixture } from "./helpers/migratedDatabase";
import { sandbox } from "./helpers/webmetry";
import { type AppBindings } from "../../cloudflare/workers/api/src/types";
import {
  router,
  pub,
  account,
} from "../../cloudflare/workers/api/src/webmetry/router";
import { createWebmetryCheckout } from "../../cloudflare/workers/api/src/billing";
import { deliverMail } from "../../cloudflare/workers/api/src/mailer";
import { drainNotices } from "../../cloudflare/workers/api/src/webmetry/outbox";
import { property } from "../../cloudflare/workers/api/src/webmetry/commerce";
import { readiness } from "../../cloudflare/workers/api/src/webmetry/activation";
import { searchWithGrant } from "../../cloudflare/workers/api/src/webmetry/search";
import { randomHex } from "../../cloudflare/workers/api/src/security";
import { plans, origin } from "../shared/webmetry";

const fixture = migratedDatabaseFixture();
let sql: DatabaseSync, s: ReturnType<typeof sandbox>, app: Hono<AppBindings>;
const site = "https://shop.example.org",
  vault = new Map<string, string>();
const recipient = "alice@example.test";
const token = () => randomHex();
const post = (path: string, data: object, cookie = "") =>
  app.request(
    origin + path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(data),
    },
    s.env,
  );
const count = (table: string) =>
  sql.prepare("SELECT count(*) n FROM " + table).get()!.n;
async function start(guest = false) {
  const receipt = token();
  const scan = await s.request((guest ? pub : account) + "/scan", {
    urls: [site + "/product"],
    goal: "auto",
    extended: false,
    desktop: false,
    token: token(),
    receipt,
    company_url: "",
  });
  expect(scan.status).toBe(201);
  const { id } = (await scan.json()) as { id: string };
  await s.tick();
  return { id, receipt };
}
beforeEach(() => {
  sql = fixture();
  s = sandbox(sql, false);
  vault.clear();
  Object.assign(s.env, {
    WEBMETRY_UI: "true",
    WEBMETRY_STRIPE_TEST: "true",
    WEBMETRY_EMAIL_TEST: "true",
    WEBMETRY_TEST_RECIPIENT: recipient,
    STRIPE_ACCOUNT_ID: "acct_" + token(),
    STRIPE_WEBHOOK_SECRET: "whsec_" + token(),
    TRANSACTIONAL_EMAIL: {
      send: vi.fn(async () => ({ messageId: "synthetic" })),
    },
    SMTP_FROM: "contact@avyron.ro",
    WEBMETRY_SEARCH_TEST: "true",
    WEBMETRY_GOOGLE_CLIENT_ID: "google-client",
    WEBMETRY_GOOGLE_CLIENT_SECRET: token(),
    WEBMETRY_BING_CLIENT_ID: "bing-client",
    WEBMETRY_BING_CLIENT_SECRET: token(),
    WEBMETRY_EGRESS: {},
    WEBMETRY_EGRESS_VERSION: "pinned-v1",
    MFA_ENCRYPTION_KEY: token(),
    KV: {
      get: async (k: string) => vault.get(k),
      put: async (k: string, v: string) => vault.set(k, v),
      delete: async (k: string) => vault.delete(k),
    },
  });
  sql.exec(
    "UPDATE checkout_operations SET settings=json_set(settings,'$.stripe',1) WHERE id=1",
  );
  app = new Hono<AppBindings>();
  app.use("*", async (c, next) => {
    c.set("userId", "alice");
    await next();
  });
  app.route(
    "/",
    router(undefined, undefined, {
      checkout: createWebmetryCheckout,
      notify: () => {},
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw Error("unexpected request");
    }),
  );
});
afterEach(() => {
  sql.close();
  vi.unstubAllGlobals();
});
function stripe() {
  const calls: URLSearchParams[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init: RequestInit) => {
      expect(init.redirect).toBe("manual");
      if (input === "https://api.stripe.com/v1/account")
        return Response.json({
          id: s.env.STRIPE_ACCOUNT_ID,
          charges_enabled: true,
        });
      if (input === "https://api.stripe.com/v1/customers")
        return Response.json({ id: "cus_fixture" });
      if (input === "https://api.stripe.com/v1/checkout/sessions") {
        calls.push(new URLSearchParams(String(init.body)));
        return Response.json({
          id: "cs_test_fixture",
          url: "https://checkout.stripe.com/c/pay/cs_test_fixture",
          livemode: false,
        });
      }
      throw Error("unexpected request");
    }),
  );
  return calls;
}
it("activation gates reject production, non-test Stripe, fiscal side effects and mismatched recipients", async () => {
  const data = {
    ...(await start(true)),
    lang: "en",
    name: "Guest Test",
    email: recipient,
    revision: 1,
  };
  for (const override of [
    { APP_ENV: "production" },
    { STRIPE_SECRET_KEY: "unapproved" },
    { WEBMETRY_UI: "read-only" },
    { OBLIO_AUTO_ISSUE_ENABLED: "true" },
    { RESEND_API_KEY: token() },
    { WEBMETRY_STRIPE_TEST: "false" },
  ]) {
    expect(readiness({ ...s.env, ...override } as typeof s.env).stripe).toBe(
      false,
    );
  }
  expect(
    (await post(pub + "/guest", { ...data, email: "bob@example.test" })).status,
  ).toBe(409);
  expect(count("webmetry_orders")).toBe(0);
  expect(fetch).not.toHaveBeenCalled();
});
it.each(["report", "annual", "lifetime", "guest"] as const)(
  "Stripe preview %s • checkout once, verified SKU and gated mail",
  async (kind) => {
    const guest = kind === "guest",
      plan = guest ? "report" : kind,
      { id, receipt } = await start(guest);
    const calls = stripe();
    const payload = guest
      ? {
          id,
          receipt,
          name: "Guest Test",
          email: recipient,
          lang: "en",
          revision: 1,
        }
      : { id, plan, consent: plan === "annual", lang: "en", revision: 1 };
    const res = await post(
      guest ? pub + "/guest" : account + "/order",
      payload,
    );
    expect(await res.json()).toMatchObject({
      checkout: "https://checkout.stripe.com/c/pay/cs_test_fixture",
    });
    const resume = await post(
      (guest ? pub : account) + "/resume",
      guest ? { id, receipt } : { id },
    );
    expect(resume.status).toBe(200);
    expect(calls).toHaveLength(1);
    const p = calls[0],
      order = p.get("client_reference_id")!,
      owner = p.get("metadata[user_id]")!;
    expect(p.get("metadata[sku]")).toBe(plans[plan].sku);
    expect(p.get("line_items[0][price_data][unit_amount]")).toBe(
      String(plans[plan].amount),
    );
    expect(p.get("success_url")).toBe(
      origin + "/en/report/" + id + "?checkout=return",
    );
    expect(p.get("mode")).toBe(plan === "annual" ? "subscription" : "payment");
    expect(p.toString()).not.toContain(receipt);
    const send = vi.fn(deliverMail);
    const binding = vi.mocked(s.env.TRANSACTIONAL_EMAIL!.send);
    if (kind === "report") binding.mockRejectedValueOnce(Error("uncertain"));
    await drainNotices(s.env, send);
    expect(send).not.toHaveBeenCalled();
    const payment = {
      id: "cs_test_fixture",
      mode: p.get("mode"),
      client_reference_id: order,
      payment_status: "paid",
      currency: "ron",
      amount_total: plans[plan].amount,
      payment_intent: "pi_fixture",
      subscription: plan === "annual" ? "sub_fixture" : undefined,
    };
    const metadata = { order_id: order, user_id: owner, sku: plans[plan].sku };
    const hook = "checkout.session.completed";
    expect(
      (
        await s.event(
          hook,
          { ...payment, metadata: { ...metadata, sku: "other" } },
          "bad",
        )
      ).status,
    ).toBe(400);
    expect(count("checkout_receipts")).toBe(0);
    expect(
      (await s.event(hook, { ...payment, metadata }, "confirmed")).status,
    ).toBe(200);
    expect(count("checkout_receipts")).toBe(1);
    if (plan === "lifetime") {
      expect((await post(account + "/unlock", { id, lang: "en" })).status).toBe(
        200,
      );
    }
    await Promise.all([drainNotices(s.env, send), drainNotices(s.env, send)]);
    await drainNotices(s.env, send);
    expect(send).toHaveBeenCalledTimes(plan === "annual" ? 0 : 1);
    expect(binding).toHaveBeenCalledTimes(plan === "annual" ? 0 : 1);
    if (plan !== "annual") {
      expect(binding).toHaveBeenCalledWith(
        expect.objectContaining({
          from: "contact@avyron.ro",
          to: recipient,
          subject: expect.stringMatching(/^\[TEST\]/),
          html: expect.stringContaining("/en/report/"),
        }),
      );
      expect(
        sql.prepare("SELECT state FROM webmetry_deliveries WHERE run=?").get(id)
          ?.state,
      ).toBe(kind === "report" ? "review" : "accepted");
    }
    if (plan !== "annual")
      expect(send).toHaveBeenCalledWith(
        s.env,
        expect.objectContaining({
          to: recipient,
          text: expect.stringContaining(
            "/en/report/" + id + (guest ? "#access=" : ""),
          ),
        }),
      );
  },
);

it.each(["google", "bing"] as const)(
  "%s • browser binding, ownership, encrypted credentials, refresh, scoped read and disconnect",
  async (provider) => {
    const { id } = await start();
    await s.request(account + "/order", {
      id,
      plan: "lifetime",
      revision: 1,
      lang: "en",
      consent: false,
    });
    const data = { project: "alice", provider, origin: site, lang: "ro" };
    expect(
      (await post(account + "/connect", { ...data, project: "bob" })).status,
    ).toBe(409);
    expect(
      (
        await post(account + "/connect", {
          ...data,
          origin: site + "/?utm_source=x",
        })
      ).status,
    ).toBe(409);
    const login = await post(account + "/connect", data);
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    const url = new URL(((await login.json()) as { url: string }).url),
      state = url.searchParams.get("state")!;
    const scope =
      provider === "google"
        ? "https://www.googleapis.com/auth/webmasters.readonly"
        : "Webmaster.read";
    expect(url.searchParams.get("scope")).toBe(scope);
    expect(url.searchParams.get("redirect_uri")).toBe(origin + "/projects");
    const auth = () =>
      post(account + "/authorize", { state, code: "one-use" }, cookie);
    expect(
      (await post(account + "/authorize", { state, code: "one-use" })).status,
    ).toBe(409);
    expect(fetch).not.toHaveBeenCalled();
    const access = token(),
      refresh = token();
    const http = vi.fn(async (endpoint: string, init: RequestInit) => {
      expect(init.redirect).toBe("manual");
      if (endpoint.endsWith("/token"))
        return Response.json({
          scope,
          access_token: access,
          refresh_token: refresh,
          token_type: "Bearer",
          expires_in: 3600,
        });
      expect(new Headers(init.headers).get("Authorization")).toBe(
        "Bearer " + access,
      );
      if (endpoint.endsWith("GetUserSites"))
        return Response.json({ d: [{ IsVerified: true, Url: site }] });
      if (endpoint.includes("/sites/") && !endpoint.endsWith("query"))
        return Response.json({
          permissionLevel: "siteOwner",
          siteUrl: site + "/",
        });
      if (endpoint.includes("GetPageStats?siteUrl="))
        return Response.json({
          d: [
            {
              Query: site + "/product",
              Clicks: 4,
              Impressions: 8,
              Date: "/Date(" + (Date.now() - 604800000) + ")/",
            },
          ],
        });
      if (endpoint.endsWith("searchAnalytics/query"))
        return Response.json({
          rows: [{ keys: [site + "/product"], clicks: 4, impressions: 8 }],
        });
      if (endpoint.endsWith("index:inspect"))
        return Response.json({
          inspectionResult: { indexStatusResult: { verdict: "PASS" } },
        });
      throw Error("unexpected request");
    });
    vi.stubGlobal("fetch", http);
    const done = await auth();
    expect(done.status).toBe(200);
    expect((await auth()).status).toBe(409);
    const grant = sql
      .prepare("SELECT * FROM webmetry_connections WHERE provider=?")
      .get(provider)!;
    const handle = String(grant.handle);
    expect(handle).toMatch(/^vault_/);
    expect(vault.size).toBe(1);
    for (const secret of [access, refresh, state])
      expect(
        JSON.stringify([grant, [...vault], await done.clone().text()]),
      ).not.toContain(secret);
    const search = (base = site) =>
      searchWithGrant(
        s.env,
        provider === "google" ? "analytics" : "bing",
        base + "/product",
        handle,
        AbortSignal.timeout(6000),
      );
    expect(await search("https://service.example.org")).toBeUndefined();
    expect(http).toHaveBeenCalledTimes(2);
    expect(await search()).toMatchObject({ clicks: 4, impressions: 8 });
    if (provider === "google")
      expect(
        await searchWithGrant(
          s.env,
          "inspection",
          site + "/product",
          handle,
          AbortSignal.timeout(6000),
        ),
      ).toMatchObject({ verdict: "PASS" });
    const now = Date.now();
    const spy = vi.spyOn(Date, "now").mockReturnValue(now + 3600000);
    try {
      expect(await search()).toMatchObject({ clicks: 4, impressions: 8 });
    } finally {
      spy.mockRestore();
    }
    expect(
      http.mock.calls.filter(([url]) => url.endsWith("/token")),
    ).toHaveLength(2);
    if (provider === "bing") {
      const clock = vi.spyOn(Date, "now").mockReturnValue(now + 7200000);
      try {
        http.mockRejectedValueOnce(Error("uncertain"));
        expect(await search()).toBeUndefined();
        clock.mockReturnValue(now + 7400000);
        expect(await search()).toBeUndefined();
        expect(
          http.mock.calls.filter(([url]) => url.endsWith("/token")),
        ).toHaveLength(3);
        expect(vault.size).toBe(0);
        expect(await property(s.env.DB, "alice", "alice", site)).toBe(false);
      } finally {
        clock.mockRestore();
      }
      return;
    }
    const dis = await post(account + "/disconnect", {
      project: "alice",
      provider,
      origin: site,
    });
    expect(dis.ok).toBe(true);
    expect(await property(s.env.DB, "alice", "alice", site)).toBe(false);
    expect(vault.size).toBe(0);
    expect(await search()).toBeUndefined();
  },
);
it("Reject a broader Google scope and unverified Bing property", async () => {
  const { id } = await start();
  await s.request(account + "/order", {
    id,
    plan: "lifetime",
    revision: 1,
    lang: "ro",
    consent: false,
  });
  for (const provider of ["google", "bing"]) {
    const login = await post(account + "/connect", {
      provider,
      project: "alice",
      origin: site,
      lang: "en",
    });
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    const state = new URL(
      ((await login.json()) as { url: string }).url,
    ).searchParams.get("state");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json(
          url.endsWith("GetUserSites")
            ? { d: [{ Url: site, IsVerified: false }] }
            : {
                access_token: token(),
                token_type: "Bearer",
                scope:
                  provider === "google"
                    ? "https://www.googleapis.com/auth/webmasters"
                    : "Webmaster.read",
                expires_in: 3600,
              },
        ),
      ),
    );
    expect(
      (await post(account + "/authorize", { state, code: "fake" }, cookie))
        .status,
    ).toBe(409);
  }
  expect(count("webmetry_connections")).toBe(0);
  expect(vault.size).toBe(0);
});
