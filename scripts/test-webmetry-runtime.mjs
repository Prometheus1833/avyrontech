// No account credentials or network. Run the Worker HTTP stack with local D1, KV and Email bindings.
import assert from "node:assert/strict";
import { createHmac, randomUUID, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { unstable_splitSqlQuery } from "wrangler";

const target = "https://webmetry.avyron.ro",
  site = "https://store.example.org",
  recipient = "owner@example.test";
const nonce = () => randomBytes(32).toString("hex");
const id = randomUUID(),
  signing = "whsec_" + nonce();
const code = `
import {Hono} from "hono";
import {router} from "./cloudflare/workers/api/src/webmetry/router";
import {searchWithGrant} from "./cloudflare/workers/api/src/webmetry/search";
import {billingRouter, createWebmetryCheckout} from "./cloudflare/workers/api/src/billing";
import {drainNotices} from "./cloudflare/workers/api/src/webmetry/outbox";
import {deliverMail} from "./cloudflare/workers/api/src/mailer";
const app=new Hono();
app.use("*",async(c,next)=>{
 c.set("userId","owner");
 await next();
});
app.post("/fixture/drain",async c=>{
 await drainNotices(c.env,deliverMail);
 return c.json({ok:true});
});
app.post("/fixture/read/:provider",async c=>{
 const provider=c.req.param("provider");
 const row=await c.env.DB.prepare("SELECT handle FROM webmetry_connections WHERE provider=? AND revoked IS NULL").bind(provider).first();
 if(!row)return c.json({ok:false},403);
 const read = source=>searchWithGrant(c.env,source,"https://store.example.org/item",row.handle,AbortSignal.timeout(6000));
 const result=await read(provider==="google"?"inspection":"bing");
 return c.json({result,...(provider==="google"?{traffic:await read("analytics")}:{})});
});
app.route("/",router(undefined,undefined,{checkout:createWebmetryCheckout,notify:()=>{}}));
app.route("/",billingRouter);
export default {fetch(request,env,ctx){
 return app.fetch(request,{...env,WEBMETRY_EGRESS:{fetch(){throw Error("unexpected scan")}}},ctx)
}};
`;
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: code },
  bundle: true,
  format: "esm",
  platform: "browser",
  external: ["node:*", "cloudflare:*"],
  write: false,
});
const calls = [];
let redirectToken = false,
  redirectCheckout = false;
const fixture = async (req) => {
  const u = new URL(req.url);
  const path = u.origin + u.pathname;
  calls.push(path);
  if (path === "https://api.stripe.com/v1/account")
    return Response.json({ id: "acct_fixture", charges_enabled: true });
  if (path === "https://api.stripe.com/v1/customers")
    return Response.json({ id: "cus_fixture" });
  if (path === "https://api.stripe.com/v1/checkout/sessions") {
    if (redirectCheckout)
      return Response.redirect("https://reject.invalid/stripe", 307);
    const fields = new URLSearchParams(await req.text());
    assert.equal(fields.get("metadata[sku]"), "webmetry-lifetime-v1");
    assert.equal(fields.get("line_items[0][price_data][unit_amount]"), "19900");
    assert.equal(
      fields.get("success_url"),
      target + "/report/" + id + "?checkout=return",
    );
    return Response.json({
      id: "cs_test_fixture",
      url: "https://checkout.stripe.com/c/pay/cs_test_fixture",
      livemode: false,
    });
  }
  const google = path === "https://oauth2.googleapis.com/token";
  if (google || path === "https://www.bing.com/webmasters/oauth/token") {
    if (redirectToken)
      return Response.redirect("https://reject.invalid/oauth", 307);
    const params = new URLSearchParams(await req.text());
    assert.equal(params.get("redirect_uri"), target + "/projects");
    assert.equal(params.get("grant_type"), "authorization_code");
    if (google) assert.equal(params.get("code_verifier")?.length, 64);
    return Response.json({
      token_type: "Bearer",
      access_token: nonce(),
      refresh_token: nonce(),
      expires_in: 3600,
      ...(google
        ? { scope: "https://www.googleapis.com/auth/webmasters.readonly" }
        : {}),
    });
  }
  if (
    path ===
    "https://www.googleapis.com/webmasters/v3/sites/" +
      encodeURIComponent(site + "/")
  )
    return Response.json({ permissionLevel: "siteOwner", siteUrl: site + "/" });
  if (
    path ===
    "https://www.googleapis.com/webmasters/v3/sites/" +
      encodeURIComponent(site + "/") +
      "/searchAnalytics/query"
  ) {
    const body = await req.json();
    assert.deepEqual(body.dimensionFilterGroups[0].filters, [
      { dimension: "page", operator: "equals", expression: site + "/item" },
    ]);
    return Response.json({
      rows: [{ keys: [site + "/item"], clicks: 3, impressions: 7 }],
    });
  }
  if (
    path ===
    "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect"
  )
    return Response.json({
      inspectionResult: { indexStatusResult: { verdict: "PASS" } },
    });
  if (path === "https://www.bing.com/webmaster/api.svc/json/GetUserSites")
    return Response.json({ d: [{ Url: site, IsVerified: true }] });
  if (path === "https://www.bing.com/webmaster/api.svc/json/GetPageStats")
    return Response.json({
      d: [
        {
          Query: site + "/item",
          Clicks: 1,
          Impressions: 4,
          Date: "/Date(" + (Date.now() - 604800000) + ")/",
        },
      ],
    });
  throw Error("Unexpected destination");
};
const config = readFileSync("wrangler.jsonc", "utf8");
const runtime = new Miniflare(
  convertV4MiniflareOptions({
    workers: [
      {
        name: "wm-test",
        modules: true,
        script: outputFiles[0].text,
        compatibilityDate: config.match(
          /"compatibility_date":\s*"([\d-]+)"/,
        )[1],
        compatibilityFlags: ["nodejs_compat"],
        outboundService: fixture,
        d1Databases: ["DB"],
        kvNamespaces: ["KV"],
        email: {
          send_email: [
            {
              name: "TRANSACTIONAL_EMAIL",
              allowed_sender_addresses: ["contact@avyron.ro"],
              allowed_destination_addresses: [recipient],
            },
          ],
        },
        bindings: {
          APP_ENV: "preview",
          WEBMETRY_UI: "true",
          WEBMETRY_STRIPE_TEST: "true",
          WEBMETRY_EMAIL_TEST: "true",
          WEBMETRY_SEARCH_TEST: "true",
          WEBMETRY_TEST_RECIPIENT: recipient,
          SMTP_FROM: "contact@avyron.ro",
          WEBMETRY_EGRESS_VERSION: "pinned-v1",
          MFA_ENCRYPTION_KEY: nonce(),
          STRIPE_SECRET_KEY: "sk_test_" + nonce(),
          STRIPE_WEBHOOK_SECRET: signing,
          STRIPE_ACCOUNT_ID: "acct_fixture",
          WEBMETRY_GOOGLE_CLIENT_ID: "google",
          WEBMETRY_GOOGLE_CLIENT_SECRET: nonce(),
          WEBMETRY_BING_CLIENT_ID: "bing",
          WEBMETRY_BING_CLIENT_SECRET: nonce(),
        },
      },
    ],
  }),
);
const post = async (path, data, headers = {}) =>
  runtime.dispatchFetch(target + path, {
    method: "POST",
    headers: { origin: target, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
const account = "/api/compliance/account/v2/";
try {
  const db = await runtime.getD1Database("DB");
  const migrations = "cloudflare/d1/migrations";
  for (const file of readdirSync(migrations)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    const queries = unstable_splitSqlQuery(
      readFileSync(migrations + "/" + file, "utf8"),
    );
    try {
      if (queries.length) await db.batch(queries.map((q) => db.prepare(q)));
    } catch (e) {
      throw Error("D1 migration " + file, { cause: e });
    }
  }
  const statements = [
    "INSERT INTO users(id,email,password_hash,email_verified,created_at,updated_at) VALUES('owner','owner@example.test','synthetic',1,1,1)",
    "INSERT INTO clients(id,company_name,email,created_at) VALUES('owner','Example','owner@example.test',1)",
    "INSERT INTO projects(id,client_id,name,owner_user_id,created_at) VALUES('sample','owner','Sample','owner',1)",
    "UPDATE checkout_operations SET settings=json_set(settings,'$.stripe',1) WHERE id=1",
    "UPDATE webmetry_policy SET config=json_set(config,'$.sales',json('true'),'$.pro',json('true'),'$.integrations',json('true')) WHERE revision=1",
  ];
  await db.batch(statements.map((q) => db.prepare(q)));
  await db
    .prepare(
      "INSERT INTO webmetry_runs(id,receipt_hash,owner,project,revision,plan,data,state,due,created,updated,origin_hash) VALUES(?,?,'owner','sample',1,'{}',?,'ready',1,1,1,'fixture')",
    )
    .bind(
      id,
      nonce(),
      JSON.stringify({
        report: { eligible: true, version: 1, pages: [], checks: [] },
      }),
    )
    .run();
  const order = {
    id,
    plan: "lifetime",
    revision: 1,
    lang: "ro",
    consent: false,
  };
  redirectCheckout = true;
  assert.equal((await post(account + "order", order)).status, 409);
  assert.ok(!calls.some((s) => s.includes("reject.invalid")));
  redirectCheckout = false;
  const checkout = await post(account + "order", order);
  assert.equal(checkout.status, 200, "checkout");
  const { orderId } = await checkout.json();
  assert.ok(orderId);
  const payment = {
    id: "evt_fixture",
    type: "checkout.session.completed",
    livemode: false,
    data: {
      object: {
        id: "cs_test_fixture",
        mode: "payment",
        client_reference_id: orderId,
        payment_status: "paid",
        currency: "ron",
        amount_total: 19900,
        payment_intent: "pi_fixture",
        metadata: {
          sku: "webmetry-lifetime-v1",
          user_id: "owner",
          order_id: orderId,
        },
      },
    },
  };
  const ts = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", signing)
    .update(ts + "." + JSON.stringify(payment))
    .digest("hex");
  const hook = () =>
    post("/api/billing/webhooks/stripe", payment, {
      "stripe-signature": "t=" + ts + ",v1=" + signature,
    });
  assert.equal(
    await db.prepare("SELECT count(*) n FROM webmetry_deliveries").first("n"),
    0,
  );
  assert.equal((await hook()).status, 200, "signed payment");
  assert.equal((await hook()).status, 200, "replay");
  assert.equal(
    await db.prepare("SELECT count(*) n FROM checkout_receipts").first("n"),
    1,
  );
  assert.equal(
    (await post(account + "unlock", { id, lang: "ro" })).status,
    200,
    "credit",
  );
  for (let i = 0; i < 2; i++)
    assert.equal((await post("/fixture/drain", {})).status, 200);
  assert.equal(
    await db
      .prepare(
        "SELECT count(*) n FROM webmetry_deliveries WHERE state='accepted'",
      )
      .first("n"),
    1,
    "local mail binding",
  );
  for (const provider of ["google", "bing"]) {
    const input = { provider, project: "sample", origin: site };
    for (const fail of [true, false]) {
      redirectToken = fail;
      const start = await post(account + "connect", { ...input, lang: "ro" });
      assert.equal(start.status, 200, "start " + provider);
      const cookie = start.headers.get("set-cookie").split(";")[0];
      const state = new URL((await start.json()).url).searchParams.get("state");
      const auth = () =>
        post(account + "authorize", { state, code: "one-use" }, { cookie });
      assert.equal(
        (await auth()).status,
        fail ? 409 : 200,
        provider + " exchange",
      );
      assert.equal((await auth()).status, 409, "no replay");
      assert.ok(!calls.some((s) => s.includes("reject.invalid")));
    }
    const read = await post("/fixture/read/" + provider, {});
    assert.equal(read.status, 200, provider + " read");
    const { result, traffic } = await read.json();
    if (provider === "google") {
      assert.equal(result.verdict, "PASS");
      assert.equal(traffic.clicks, 3);
    } else assert.equal(result.clicks, 1);
    assert.equal((await post(account + "disconnect", input)).status, 200);
    assert.equal((await post("/fixture/read/" + provider, {})).status, 403);
  }
  assert.equal(
    calls.filter((s) => s === "https://oauth2.googleapis.com/token").length,
    2,
  );
  assert.equal(
    calls.filter((s) => s === "https://www.bing.com/webmasters/oauth/token")
      .length,
    2,
  );
  assert.equal(
    calls.filter((s) => s === "https://api.stripe.com/v1/checkout/sessions")
      .length,
    2,
  );
  assert.equal(
    (
      await (
        await runtime.getKVNamespace("KV")
      ).list({ prefix: "webmetry:oauth:" })
    ).keys.length,
    0,
  );
  console.log(
    "Webmetry • workerd, local D1/KV, local Email binding, signed payment and OAuth fixtures passed. External calls disabled.",
  );
} finally {
  await runtime.dispose();
}
