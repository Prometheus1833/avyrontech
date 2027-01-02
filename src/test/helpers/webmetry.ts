import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { createHmac } from "node:crypto";
import { Hono } from "hono";
import type {
  AppBindings,
  Env,
} from "../../../cloudflare/workers/api/src/types";
import {
  billingRouter,
  stripeCheckoutFields,
} from "../../../cloudflare/workers/api/src/billing";

import { router } from "../../../cloudflare/workers/api/src/webmetry/router";
import { drain } from "../../../cloudflare/workers/api/src/webmetry/jobs";
import type { Probe } from "../../../cloudflare/workers/api/src/webmetry/probe";

export function fixtureProbe(): Probe {
  return {
    simulated: true,
    resolve: async (host) =>
      ["shop.example.org", "service.example.org"].includes(host)
        ? ["93.184.216.34"]
        : [],
    connect: async (raw) => {
      const url = new URL(raw);
      if (url.pathname === "/robots.txt")
        return new Response("User-agent: *\nAllow: /", {
          headers: { "Content-Type": "text/plain" },
        });
      if (url.pathname === "/sitemap.xml")
        return new Response(
          "<sitemapindex><sitemap><loc>" +
            url.origin +
            "/pages.xml</loc></sitemap></sitemapindex>",
          { headers: { "Content-Type": "application/xml" } },
        );
      if (url.pathname === "/pages.xml")
        return new Response(
          "<urlset>" +
            ["/", "/product", "/unlinked"]
              .map((path) => "<url><loc>" + url.origin + path + "</loc></url>")
              .join("") +
            "</urlset>",
          { headers: { "Content-Type": "application/xml" } },
        );
      if (url.pathname === "/delivery")
        return new Response(null, { status: 404 });
      const shop = url.hostname === "shop.example.org";
      const text = shop
        ? '<script type="application/ld+json">{"@type":"Product","price":"25"}</script><a href="/product">Product</a><a href="/delivery">Livrare</a><button>Add to cart</button>'
        : '<a href="/contact">Contact</a><form><input type="text"></form>';
      const links = Array.from(
        { length: 28 },
        (_, i) => '<a href="/category/' + i + '">Section ' + i + "</a>",
      ).join("");
      return new Response(
        '<html lang="en"><title>Sample</title><body><main>' +
          text +
          '<img src="/hero.webp"></main><nav>' +
          links +
          "</nav></body></html>",
        { headers: { "Content-Type": "text/html" } },
      );
    },
    renderedTextLength: async () => 120,
    lab: async (_, device) => ({
      performance: 75,
      seo: 92,
      best: 86,
      access: 77,
      lcp: device === "mobile" ? 4100 : 1850,
      cls: 0.05,
      tbt: 300,
      fcp: 1200,
      issues: ["color-contrast"],
    }),
    field: async () => undefined,
  };
}
export function localDB(sql: DatabaseSync) {
  function prepare(query: string) {
    let args: SQLInputValue[] = [];
    return {
      bind(...values: SQLInputValue[]) {
        args = values;
        return this;
      },
      first: async () => sql.prepare(query).get(...args) ?? null,
      all: async () => ({ results: sql.prepare(query).all(...args) }),
      run: () => ({ meta: sql.prepare(query).run(...args) }),
    };
  }
  return {
    prepare,
    batch: async (stmts: ReturnType<typeof prepare>[]) => {
      sql.exec("BEGIN");
      try {
        const r = stmts.map((s) => s.run());
        sql.exec("COMMIT");
        return r;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  } as unknown as D1Database;
}
export function sandbox(sql: DatabaseSync, automatic = true) {
  const DB = localDB(sql);
  sql.exec(
    `UPDATE webmetry_policy SET config=json_set(config,'$.engine',json('true'),'$.anonymous',json('true'),'$.sales',json('true'),'$.pro',json('true'),'$.sharing',json('true'),'$.integrations',json('true'),'$.extended',json('true'),'$.monitoring',json('true')) WHERE revision=1`,
  );
  for (const id of ["alice", "bob"]) {
    sql
      .prepare(
        "INSERT INTO users(id,email,password_hash,email_verified,created_at,updated_at) VALUES(?,?,?,1,1,1)",
      )
      .run(id, id + "@example.test", "synthetic");
    sql
      .prepare(
        "INSERT INTO clients(id,company_name,email,created_at) VALUES(?,?,?,1)",
      )
      .run(id, id, id + "@example.test");
    sql
      .prepare(
        "INSERT INTO projects(id,client_id,name,owner_user_id,created_at) VALUES(?,?,?,?,1)",
      )
      .run(id, id, id, id);
    sql
      .prepare("INSERT INTO webmetry_properties VALUES(?,?,?,?)")
      .run(id, id, "https://shop.example.org", Date.now() + 86400000);
  }
  const app = new Hono<AppBindings>();
  const env = {
    DB,
    APP_ENV: "preview",
    TURNSTILE_ALLOWED_HOSTNAMES: "",
    STRIPE_SECRET_KEY: "sk_test_" + crypto.randomUUID(),
    STRIPE_WEBHOOK_SECRET: crypto.randomUUID(),
  } as Env;
  let user = "alice";
  const tokens = new Set<string>();
  const probe = fixtureProbe();
  const tick = () => drain(DB, probe);
  const wake = () => {
    if (automatic)
      setTimeout(
        () => void tick().catch(() => console.error("fixture_failed")),
        5,
      );
  };
  async function event(
    type: string,
    object: Record<string, unknown>,
    id: string,
    signed = true,
  ) {
    const body = JSON.stringify({
      id,
      type,
      livemode: false,
      data: { object },
    });
    const now = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", env.STRIPE_WEBHOOK_SECRET!)
      .update(now + "." + body)
      .digest("hex");
    return billingRouter.request(
      "/api/billing/webhooks/stripe",
      {
        method: "POST",
        body,
        headers: signed
          ? { "stripe-signature": "t=" + now + ",v1=" + sig }
          : {},
      },
      env,
    );
  }
  const checkout = new Map<string, ReturnType<typeof stripeCheckoutFields>>();
  async function settle(id: string) {
    const row = sql
      .prepare("SELECT * FROM commerce_orders WHERE id=?")
      .get(id)!;
    const line = JSON.parse(String(row.items_json))[0];
    const offer = sql
      .prepare("SELECT run,lang FROM webmetry_orders WHERE order_id=?")
      .get(id) as { run: string; lang: "ro" | "en" };
    const fields = stripeCheckoutFields(
      row as unknown as Parameters<typeof stripeCheckoutFields>[0],
      [line],
      "cus_fixture",
      false,
      "https://avyron.ro",
      false,
      undefined,
      offer,
    );
    checkout.set(id, fields);
    const mode = fields.mode,
      subscription = line.period ? "sub_" + id : undefined;
    const now = Date.now(),
      session = "cs_" + id;
    sql
      .prepare(
        "INSERT OR IGNORE INTO billing_checkout_sessions(id,user_id,order_id,provider,provider_session_id,mode,status,amount_minor,created_at,updated_at) VALUES(?,?,?,'stripe',?,?,'created',?,?,?)",
      )
      .run(
        session,
        row.user_id,
        id,
        session,
        String(mode),
        row.total_cents,
        now,
        now,
      );
    const r = await event(
      "checkout.session.completed",
      {
        id: session,
        mode,
        client_reference_id: id,
        metadata: { order_id: id, user_id: row.user_id, sku: line.sku },
        currency: "ron",
        amount_total: fields["line_items[0][price_data][unit_amount]"],
        payment_status: "paid",
        payment_intent: "pi_" + id,
        subscription,
      },
      "evt_" + id,
    );
    if (!r.ok) throw Error("synthetic_webhook_" + r.status);
    if (subscription) {
      const start = Math.floor(Number(row.created_at) / 1000);
      const confirmation = await event(
        "invoice.paid",
        {
          subscription,
          id: "in_" + id,
          amount_paid: row.total_cents,
          currency: "ron",
          status: "paid",
          billing_reason: "subscription_create",
          parent: {
            subscription_details: {
              subscription,
              metadata: { order_id: id, user_id: row.user_id, sku: line.sku },
            },
          },
          lines: {
            has_more: false,
            data: [
              {
                quantity: 1,
                amount: row.total_cents,
                plan: { interval: "year", interval_count: 1 },
                period: { start, end: start + 365 * 86400 },
              },
            ],
          },
        },
        "evt_invoice_" + id,
      );
      if (!confirmation.ok)
        throw Error("synthetic_invoice_" + confirmation.status);
    }
  }
  app.use("*", async (c, next) => {
    c.set("userId", user);
    await next();
  });
  app.route(
    "/",
    router({
      mailbox: new Map(),
      probe,
      challenge: async (token) => {
        if (token.length !== 64 || tokens.has(token)) return false;
        tokens.add(token);
        return true;
      },
      wake,
      settle,
    }),
  );
  const request = (path: string, data?: unknown) =>
    app.request(
      path,
      {
        method: data ? "POST" : "GET",
        headers: { "Content-Type": "application/json" },
        body: data ? JSON.stringify(data) : undefined,
      },
      env,
    );
  return {
    checkout,
    request,
    app,
    env,
    probe,
    tick,
    DB,
    event,
    settle,
    as: (name: string) => {
      user = name;
    },
  };
}
