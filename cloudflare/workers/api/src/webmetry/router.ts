import { Hono, type Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import type { AppBindings } from "../types";
import {
  wm,
  goals,
  type Status,
  type Offer,
} from "../../../../../src/shared/webmetry";
import { preview } from "../../../../../src/shared/webmetryRules";
import { readJsonBodyUpTo } from "../requestBody";
import { checkRateLimit, hashKey, verifyTurnstile } from "../antispam";
import { sha256, randomHex } from "../security";
import { normalize, resolve, type Probe } from "./probe";
import {
  policy,
  reserve,
  retry,
  isolatedTransport,
  type Run,
  type Snapshot,
} from "./jobs";
import {
  allowed,
  month,
  pro,
  property,
  membership,
  order,
  useCredit,
  unlocked,
} from "./commerce";
import { guestId, notifyReport, type Mailbox } from "./delivery";
import { checkoutContact, prepareGuest } from "../checkoutGuest";
import { readiness, testOwner } from "./activation";
import { beginLink, finishLink, startLink, forgetGrant } from "./search";
import { scheduleReport } from "./outbox";
import { admin } from "./settings";

export const pub = "/api/public/compliance/v2",
  account = "/api/compliance/account/v2";
type Ctx = Context<AppBindings>;
const day = 86400000;
function cfgForSearch(
  cfg: Awaited<ReturnType<typeof policy>>,
  env: Ctx["env"],
  provider?: "google" | "bing",
) {
  return (
    (provider === "google"
      ? !(
          cfg.stopped?.includes("analytics") &&
          cfg.stopped.includes("inspection")
        )
      : provider === "bing"
        ? !cfg.stopped?.includes("bing")
        : true) &&
    cfg.integrations &&
    cfg.pro &&
    !!isolatedTransport(env) &&
    readiness(env).preview
  );
}
const receipt = z.string().regex(/^[0-9a-f]{64}$/);
const key = z.object({ id: z.string().uuid() });
const proof = key.extend({ receipt: receipt.optional() }).strict();
function cookieName(id: string, grant: boolean, local: boolean) {
  return (
    (local ? "wm_test_" : "__Host-wm_") + (grant ? "share_" : "scan_") + id
  );
}
function remember(
  c: Ctx,
  id: string,
  value: string,
  grant: boolean,
  local: boolean,
) {
  setCookie(c, cookieName(id, grant, local), value, {
    secure: !local,
    httpOnly: true,
    sameSite: "Strict",
    path: "/",
    maxAge: value ? 86400 : 0,
  });
}
function recover(
  c: Ctx,
  id: string,
  value: string | undefined,
  grant: boolean,
  local: boolean,
) {
  const result = receipt.safeParse(
    value ?? getCookie(c, cookieName(id, grant, local)),
  );
  return result.success ? result.data : undefined;
}
const scan = z
  .object({
    urls: z.array(z.string().max(1024)).min(1).max(3),
    goal: z.enum(goals),
    desktop: z.boolean(),
    extended: z.boolean(),
    token: z.string().min(1).max(2048),
    company_url: z.literal(""),
    receipt,
    project: z.string().max(128).optional(),
  })
  .strict();
const fail = (code: string) => ({ error: { code } });
export async function body(c: Ctx) {
  const result = await readJsonBodyUpTo(c.req.raw, 8192);
  return result.ok ? result.value : null;
}
function limited(c: Ctx, seconds = 60) {
  c.header("Retry-After", String(seconds));
  return c.json(fail("quota"), 429);
}
async function view(db: D1Database, r: Run, owner?: string): Promise<Status> {
  const s: Status = {
    id: r.id,
    state: r.state,
    stage: r.stage,
    reason: r.reason ?? undefined,
  };
  const data = JSON.parse(r.data) as Snapshot;
  if (data.report && ["ready", "partial"].includes(r.state)) {
    s.report =
      owner && (await unlocked(db, owner, r.id))
        ? data.report
        : preview(data.report);
  } else if (data.pages)
    s.report = {
      pages: data.pages.map(({ url, status, deep, reason }) => ({
        url,
        status,
        deep,
        reason,
      })),
      checks: [],
      extra: 0,
      eligible: false,
      at: r.updated,
      version: 1,
      goal: "auto",
      revision: r.revision,
      full: false,
    };
  if (owner)
    Object.assign(s, {
      guest: owner.startsWith("guest-"),
      simulatedMail:
        !!s.report?.full &&
        !!(await db
          .prepare(
            "SELECT 1 FROM webmetry_deliveries WHERE run=? AND owner=? AND state='simulated' AND expires>?",
          )
          .bind(r.id, owner, Date.now())
          .first()),
      payment: await db
        .prepare(
          `SELECT w.sku,w.order_id AS id,CASE WHEN cr.refunded_at IS NOT NULL THEN 'refunded' WHEN o.status='paid' AND cr.order_id IS NOT NULL AND (w.sku!='webmetry-annual-v1' OR EXISTS(SELECT 1 FROM webmetry_periods p WHERE p.order_id=w.order_id)) THEN 'confirmed' WHEN EXISTS(SELECT 1 FROM billing_checkout_sessions b WHERE b.order_id=o.id AND b.status IN ('expired','failed')) AND NOT EXISTS(SELECT 1 FROM billing_checkout_sessions b WHERE b.order_id=o.id AND b.status IN ('created','pending','paid')) THEN 'expired' ELSE 'pending' END AS state FROM webmetry_orders w JOIN commerce_orders o ON o.id=w.order_id LEFT JOIN checkout_receipts cr ON cr.order_id=w.order_id WHERE w.owner=? AND w.run=? ORDER BY w.created DESC,w.rowid DESC LIMIT 1`,
        )
        .bind(owner, r.id)
        .first(),
      project: r.project,
      brand: r.brand,
      monitor_at: r.monitor_at,
      previous: r.previous,
      scope: r.scope,
      alert: r.alert,
    });
  return s;
}
// Only the loopback test harness injects providers. No test header, parameter or worker binding selects it.
export type LocalAdapters = {
  mailbox: Mailbox;
  probe: Probe;
  challenge: (token: string) => Promise<boolean>;
  wake: () => void;
  settle: (id: string) => Promise<void>;
};
export function router(
  local?: LocalAdapters,
  wake?: (c: Context<AppBindings>) => void,
  native?: {
    checkout: (c: Ctx, id: string) => Promise<string | undefined>;
    notify: (c: Ctx) => void;
  },
) {
  const app = new Hono<AppBindings>();
  for (const prefix of [pub, account, "/api/admin/compliance/webmetry"]) {
    app.use(prefix + "/*", async (c, next) => {
      const path = c.req.path.split("/").pop()!;
      if (
        c.req.method === "POST" &&
        !/^application\/json(?:;|$)/i.test(c.req.header("content-type") || "")
      )
        return c.json(fail("json"), 415);
      const ip = c.req.header("cf-connecting-ip") || "unknown";
      const who = await hashKey(c.get("userId") || ip);
      const rate = await checkRateLimit(
        c.env.DB,
        [
          {
            key: "wm-" + path + ":" + who,
            limit:
              path === "scan"
                ? 8
                : ["progress", "read", "history", "offer"].includes(path)
                  ? 360
                  : 30,
            windowSec: 3600,
          },
        ],
        c.env.PUBLIC_API_RATE_LIMITER
          ? { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: "wm:" + who }
          : undefined,
      );
      if (!rate.ok) return limited(c, rate.retryAfter);
      await next();
    });
  }
  app.route("/api/admin/compliance/webmetry", admin);
  app.get(pub + "/offer", async (c) => {
    const cfg = await policy(c.env.DB);
    const settings = await c.env.DB.prepare(
      "SELECT max_pages,price FROM compliance_settings",
    ).first<{ max_pages: number; price: number }>();
    const {
      revision,
      monthly,
      copy,
      sample,
      anonymous,
      extended,
      sharing,
      monitoring,
      pro,
      integrations,
    } = cfg;
    const engine = cfg.engine && !!(local?.probe || isolatedTransport(c.env));
    return c.json({
      revision,
      monthly,
      copy,
      sample,
      anonymous,
      extended,
      sharing,
      monitoring,
      pro,
      integrations,
      engine,
      maxPages: settings?.max_pages || 1,
      ...(c.env.WEBMETRY_UI === "read-only"
        ? {
            archive: true,
            sharing: false,
            monitoring: false,
            pro: false,
            extended: false,
            anonymous: false,
            integrations: false,
          }
        : {}),
      unavailablePlans: cfg.unavailablePlans,
      local: !!local,
      sales:
        (!!local || (!!native && readiness(c.env).stripe)) &&
        cfg.sales &&
        settings?.price === 19900 &&
        c.env.WEBMETRY_UI !== "read-only",
      stripeTest: !local && !!native && readiness(c.env).stripe,
      emailTest: !local && !!native && readiness(c.env).email,
    } satisfies Offer);
  });
  const start = async (c: Ctx, owner: string | null) => {
    const db = c.env.DB,
      cfg = await policy(db),
      parsed = scan.safeParse(await body(c));
    if (!parsed.success) return c.json(fail("invalid"), 400);
    const d = parsed.data,
      project = d.project || null;
    let urls: string[];
    try {
      const first = normalize(d.urls[0]);
      urls = [
        ...new Set([first, ...d.urls.slice(1).map((u) => normalize(u, first))]),
      ];
    } catch {
      return c.json(fail("url"), 400);
    }
    const probe = local?.probe || isolatedTransport(c.env);
    if (!cfg.engine || !probe || (!owner && !cfg.anonymous))
      return c.json(fail("offline"), 503);
    if (
      (project && (!owner || !(await allowed(db, owner, project)))) ||
      (d.extended &&
        (!cfg.extended ||
          !owner ||
          !(await pro(db, owner)) ||
          !(await property(db, owner, project, urls[0]))))
    )
      return c.json(fail("property"), 403);
    const valid = local
      ? await local.challenge(d.token)
      : c.env.TURNSTILE_SECRET &&
        c.env.TURNSTILE_ALLOWED_HOSTNAMES.split(",").includes(wm.host) &&
        (
          await verifyTurnstile(
            c.env.TURNSTILE_SECRET,
            d.token,
            c.req.header("cf-connecting-ip") || "",
            {
              expectedAction: "compliance-scan",
              allowedHostnames: wm.host,
              signal: AbortSignal.timeout(6000),
            },
          )
        ).ok;
    if (!valid) return c.json(fail("challenge"), 403);
    try {
      await resolve(probe, urls[0], AbortSignal.timeout(4000));
    } catch {
      return c.json(fail("destination"), 400);
    }
    const id = await reserve(
      db,
      cfg,
      { urls, goal: d.goal, extended: d.extended, desktop: d.desktop },
      await sha256(d.receipt),
      owner,
      project,
    );
    if (!id) return limited(c);
    if (!owner) remember(c, id, d.receipt, false, !!local);
    if (local) local.wake();
    else wake?.(c);
    return c.json({ id }, 201);
  };
  app.post(pub + "/scan", (c) => start(c, null));
  app.post(account + "/scan", (c) => start(c, c.get("userId")));
  async function anonymousRun(c: Ctx, id: string, submitted?: string) {
    const credential = recover(c, id, submitted, false, !!local);
    if (!credential) return;
    const hash = await sha256(credential);
    return c.env.DB.prepare(
      `SELECT * FROM webmetry_runs r WHERE r.id=? AND (
      (r.receipt_hash=? AND r.created>? AND (r.owner IS NULL OR r.owner=?))
      OR EXISTS(SELECT 1 FROM webmetry_deliveries d WHERE d.run=r.id AND d.owner=r.owner AND d.session_hash=? AND d.expires>? AND d.state IN ('accepted','simulated'))
    )`,
    )
      .bind(
        id,
        hash,
        Date.now() - day,
        await guestId(id, credential),
        hash,
        Date.now(),
      )
      .first<Run>();
  }
  app.post(pub + "/redeem", async (c) => {
    const parsed = key
      .extend({ access: receipt })
      .strict()
      .safeParse(await body(c));
    if (!parsed.success) return c.json(fail("invalid"), 400);
    const { id, access } = parsed.data,
      db = c.env.DB;
    const hash = await sha256(access);
    const row = await db
      .prepare(
        "SELECT owner FROM webmetry_deliveries WHERE run=? AND access_hash=? AND expires>? AND state IN ('accepted','simulated')",
      )
      .bind(id, hash, Date.now())
      .first<{ owner: string }>();
    if (
      !row?.owner.startsWith("guest-") ||
      !(await unlocked(db, row.owner, id))
    )
      return c.json(fail("expired"), 404);
    const session = randomHex();
    const changed = await db
      .prepare(
        "UPDATE webmetry_deliveries SET session_hash=?,access_hash=NULL WHERE run=? AND access_hash=? AND expires>? RETURNING run",
      )
      .bind(await sha256(session), id, hash, Date.now())
      .first();
    if (!changed) return c.json(fail("expired"), 404);
    remember(c, id, session, false, !!local);
    return c.json({ session });
  });
  app.post(pub + "/resume", async (c) => {
    if (!native || !readiness(c.env).stripe) return c.json(fail("offer"), 409);
    const parsed = proof.safeParse(await body(c));
    if (!parsed.success) return c.json(fail("invalid"), 400);
    const { id, receipt: submitted } = parsed.data;
    const row = await anonymousRun(c, id, submitted);
    if (!row?.owner?.startsWith("guest-")) return c.json(fail("expired"), 404);
    c.set("userId", row.owner);
    return resume(c, row);
  });
  async function resume(c: Ctx, r: Run) {
    if (!native || !r.owner || !readiness(c.env).stripe)
      return c.json(fail("offer"), 409);
    const s = await view(c.env.DB, r, r.owner);
    if (s.payment?.state !== "pending") return c.json(fail("checkout"), 409);
    const checkout = await native.checkout(c, s.payment.id);
    return checkout ? c.json({ checkout }) : c.json(fail("checkout"), 409);
  }
  app.post(pub + "/guest", async (c) => {
    const parsed = proof
      .extend({
        name: checkoutContact.shape.name,
        email: checkoutContact.shape.email,
        lang: z.enum(["ro", "en"]),
        revision: z.number().int(),
      })
      .strict()
      .safeParse(await body(c));
    if (!parsed.success) return c.json(fail("invalid"), 400);
    const { id, receipt: submitted, revision, lang, name, email } = parsed.data,
      db = c.env.DB,
      cfg = await policy(db);
    if (
      (!local &&
        (!native ||
          !readiness(c.env).stripe ||
          !readiness(c.env).email ||
          email !== c.env.WEBMETRY_TEST_RECIPIENT)) ||
      !cfg.sales ||
      cfg.unavailablePlans?.includes("report") ||
      cfg.revision !== revision ||
      !(await db
        .prepare("SELECT 1 FROM compliance_settings WHERE id=1 AND price=19900")
        .first())
    )
      return c.json(fail("offer"), 409);
    const credential = recover(c, id, submitted, false, !!local);
    if (!credential) return c.json(fail("expired"), 404);
    const owner = await guestId(id, credential),
      hash = await sha256(credential);
    const row = await anonymousRun(c, id, credential);
    if (!row || (row.owner && row.owner !== owner) || row.project)
      return c.json(fail("expired"), 404);
    const doc = (JSON.parse(row.data) as Snapshot).report;
    if (!doc?.eligible || !["ready", "partial"].includes(row.state))
      return c.json(fail("locked"), 403);
    c.set("userId", owner);
    if (!(await prepareGuest(c, { name, email })))
      return c.json(fail("conflict"), 409);
    const claimed = await db
      .prepare(
        "UPDATE webmetry_runs SET owner=? WHERE id=? AND receipt_hash=? AND created>? AND (owner IS NULL OR owner=?) RETURNING *",
      )
      .bind(owner, id, hash, Date.now() - day, owner)
      .first<Run>();
    if (!claimed) return c.json(fail("expired"), 404);
    if (!(await unlocked(db, owner, id))) {
      const created = await order(db, owner, id, doc, {
        plan: "report",
        revision,
        lang,
        consent: false,
      });
      if (!created) return c.json(fail("conflict"), 409);
      if (!local) {
        await scheduleReport(c.env, id, owner, lang, created.order_id);
        const checkout = await native!.checkout(c, created.order_id);
        if (!checkout) return c.json(fail("checkout"), 409);
        return c.json({ checkout });
      }
      await local.settle(created.order_id);
    }
    if (local) await notifyReport(db, id, owner, lang, local.mailbox);
    return c.json(await view(db, claimed, owner));
  });
  app.post(pub + "/letter", async (c) => {
    const parsed = proof.safeParse(await body(c));
    if (!parsed.success || !local) return c.json(fail("invalid"), 400);
    const row = await anonymousRun(c, parsed.data.id, parsed.data.receipt);
    const letter = row?.owner && local.mailbox.get(row.id);
    if (
      !letter ||
      !row?.owner ||
      !(await unlocked(c.env.DB, row.owner, row.id))
    )
      return c.json(fail("expired"), 404);
    return c.json(letter);
  });
  app.post(pub + "/progress", async (c) => {
    const parsed = proof.safeParse(await body(c));
    if (!parsed.success) return c.json(fail("invalid"), 400);
    const row = await anonymousRun(c, parsed.data.id, parsed.data.receipt);
    return row
      ? c.json(await view(c.env.DB, row, row.owner || undefined))
      : c.json(fail("expired"), 404);
  });
  app.post(account + "/claim", async (c) => {
    const parsed = proof.safeParse(await body(c));
    if (!parsed.success) return c.json(fail("invalid"), 400);
    const credential = recover(
      c,
      parsed.data.id,
      parsed.data.receipt,
      false,
      !!local,
    );
    if (!credential) return c.json(fail("expired"), 404);
    const owner = c.get("userId");
    const row = await c.env.DB.prepare(
      "UPDATE webmetry_runs SET owner=? WHERE id=? AND receipt_hash=? AND created>? AND (owner IS NULL OR owner=?) RETURNING id",
    )
      .bind(
        owner,
        parsed.data.id,
        await sha256(credential),
        Date.now() - day,
        owner,
      )
      .first();
    if (row) remember(c, parsed.data.id, "", false, !!local);
    return row ? c.json(row) : c.json(fail("expired"), 404);
  });
  app.get(account + "/history", async (c) => {
    const db = c.env.DB,
      owner = c.get("userId"),
      access = await pro(db, owner),
      { period, reset } = month();
    const projects = (
      await db
        .prepare(
          "SELECT p.id,p.name FROM projects p WHERE " +
            membership +
            " LIMIT 200",
        )
        .bind(owner, owner)
        .all<{ id: string; name: string }>()
    ).results;
    const reports = (
      await db
        .prepare(
          "SELECT id,state,created,project,alert,version,revision,json_extract(plan,'$.urls[0]') AS url FROM webmetry_runs WHERE owner=? AND (project IS NULL OR project IN (SELECT value FROM json_each(?))) ORDER BY created DESC LIMIT 100",
        )
        .bind(owner, JSON.stringify(projects.map((p) => p.id)))
        .all()
    ).results;
    const used = await db
      .prepare(
        "SELECT coalesce(sum(units),0) AS n FROM webmetry_usage WHERE owner=? AND period=?",
      )
      .bind(owner, period)
      .first<{ n: number }>();
    const permissions = await policy(db);
    return c.json({
      owner,
      searchProviders:
        cfgForSearch(permissions, c.env) &&
        !!access &&
        (await testOwner(c.env, owner))
          ? (["google", "bing"] as const).filter(
              (k) => readiness(c.env)[k] && cfgForSearch(permissions, c.env, k),
            )
          : [],
      connections: (
        await db
          .prepare(
            "SELECT project,origin,provider,expires FROM webmetry_connections WHERE owner=? AND revoked IS NULL AND expires>? AND project IN (SELECT value FROM json_each(?))",
          )
          .bind(owner, Date.now(), JSON.stringify(projects.map((p) => p.id)))
          .all()
      ).results,
      reports,
      projects,
      used: used?.n,
      reset,
      pro: access?.plan ?? null,
      until: access?.until ?? null,
      cancel: access?.cancel,
      started: access?.started,
    });
  });
  app.post(account + "/:action", async (c) => {
    const owner = c.get("userId"),
      db = c.env.DB,
      action = c.req.param("action"),
      input = await body(c),
      cfg = await policy(db);
    if (action === "connect" || action === "authorize") {
      if (!cfgForSearch(cfg, c.env)) return c.json(fail("connection"), 409);
      const cookie = "__Host-wm_oauth";
      const rememberBrowser = (v: string) =>
        setCookie(c, cookie, v, {
          secure: true,
          httpOnly: true,
          sameSite: "Strict",
          path: "/",
          maxAge: v ? 600 : 0,
        });
      try {
        if (action === "connect") {
          const parsed = startLink.parse(input),
            proof = randomHex();
          if (!cfgForSearch(cfg, c.env, parsed.provider))
            throw Error("connection");
          const url = await beginLink(c.env, owner, parsed, proof);
          rememberBrowser(proof);
          return c.json({ url });
        }
        const data = z
          .object({ state: receipt, code: z.string().min(1).max(4096) })
          .strict()
          .parse(input);
        const browser = receipt.parse(getCookie(c, cookie));
        rememberBrowser("");
        return c.json(
          await finishLink(c.env, owner, data.state, browser, data.code, (p) =>
            cfgForSearch(cfg, c.env, p),
          ),
        );
      } catch {
        return c.json(fail("connection"), 409);
      }
    }
    if (action === "disconnect") {
      const choice = z
        .object({
          project: z.string().min(1).max(128),
          origin: z.string().max(512),
          provider: z.enum(["google", "bing"]),
        })
        .strict()
        .safeParse(input);
      if (!choice.success || !(await allowed(db, owner, choice.data.project)))
        return c.json(fail("invalid"), 400);
      const revoked = await db
        .prepare(
          "UPDATE webmetry_connections SET revoked=? WHERE owner=? AND project=? AND origin=? AND provider=? AND revoked IS NULL RETURNING handle",
        )
        .bind(
          Date.now(),
          owner,
          choice.data.project,
          choice.data.origin,
          choice.data.provider,
        )
        .first<{ handle: string }>();
      if (revoked) await forgetGrant(c.env, revoked.handle);
      return c.json({ ok: true });
    }
    const request = key.safeParse(input);
    if (!request.success) return c.json(fail("invalid"), 400);
    const { id } = request.data;
    const r = await db
      .prepare("SELECT * FROM webmetry_runs WHERE id=? AND owner=?")
      .bind(id, owner)
      .first<Run>();
    if (!r || !(await allowed(db, owner, r.project)))
      return c.json(fail("missing"), 404);
    const doc = (JSON.parse(r.data) as Snapshot).report;
    if (action === "resume") return resume(c, r);
    if (action === "read") return c.json(await view(db, r, owner));
    if (action === "revoke") {
      await db
        .prepare(
          "UPDATE webmetry_grants SET revoked=? WHERE run=? AND revoked IS NULL",
        )
        .bind(Date.now(), id)
        .run();
      return c.json({ ok: true });
    }
    if (
      action === "monitor" &&
      z.object({ rule: z.literal("") }).safeParse(input).success
    ) {
      await db
        .prepare(
          "UPDATE webmetry_runs SET monitor_at=NULL,monitor_rule=NULL WHERE id=? AND owner=?",
        )
        .bind(id, owner)
        .run();
      return c.json({ ok: true });
    }
    if (!doc || !["ready", "partial"].includes(r.state))
      return c.json(fail("pending"), 409);
    if (action === "order") {
      const parsed = key
        .extend({
          plan: z.enum(["report", "annual", "lifetime"]),
          revision: z.number().int(),
          consent: z.boolean(),
          lang: z.enum(["ro", "en"]),
        })
        .strict()
        .safeParse(input);
      if (
        !parsed.success ||
        (!local &&
          (!native ||
            !readiness(c.env).stripe ||
            !(await testOwner(c.env, owner)))) ||
        !cfg.sales ||
        cfg.unavailablePlans?.includes(parsed.data.plan) ||
        cfg.revision !== parsed.data.revision ||
        (parsed.data.plan !== "report" && !cfg.pro) ||
        !(await db
          .prepare(
            "SELECT 1 FROM compliance_settings WHERE id=1 AND price=19900",
          )
          .first())
      )
        return c.json(fail("offer"), 409);
      const created = await order(db, owner, id, doc, parsed.data);
      if (!created) return c.json(fail("conflict"), 409);
      if (!local) {
        if (parsed.data.plan === "report")
          await scheduleReport(
            c.env,
            id,
            owner,
            parsed.data.lang,
            created.order_id,
          );
        const checkout = await native!.checkout(c, created.order_id);
        return checkout
          ? c.json({ checkout, orderId: created.order_id })
          : c.json(fail("checkout"), 409);
      }
      await local.settle(created.order_id);
      if (parsed.data.plan === "report")
        await notifyReport(db, id, owner, parsed.data.lang, local.mailbox);
      return c.json({ orderId: created.order_id });
    }
    if (action === "unlock" && cfg.pro) {
      if (!(await useCredit(db, owner, id, cfg.monthly, cfg.revision)))
        return limited(c);
      if (local)
        await notifyReport(
          db,
          id,
          owner,
          z.object({ lang: z.literal("en") }).safeParse(input).success
            ? "en"
            : "ro",
          local.mailbox,
        );
      else if (
        native &&
        readiness(c.env).email &&
        (await testOwner(c.env, owner))
      ) {
        await scheduleReport(
          c.env,
          id,
          owner,
          z.object({ lang: z.literal("en") }).safeParse(input).success
            ? "en"
            : "ro",
        );
        native.notify(c);
      }
      return c.json(await view(db, r, owner));
    }
    if (!(await unlocked(db, owner, id))) return c.json(fail("locked"), 403);
    if (action === "letter" && local && local.mailbox.has(id))
      return c.json(local.mailbox.get(id)!);
    if (action === "export") return c.json(await view(db, r, owner));
    const rule = z.object({ rule: z.string().max(40) }).safeParse(input);
    if (
      action === "retest" &&
      rule.success &&
      !r.previous &&
      doc.checks.some((x) => x.rule === rule.data.rule)
    ) {
      const probe = local?.probe || isolatedTransport(c.env);
      const next = probe && (await retry(db, cfg, r, rule.data.rule, probe));
      if (!next) return limited(c);
      if (local) local.wake();
      else wake?.(c);
      return c.json({ id: next }, 201);
    }
    if (!(await pro(db, owner))) return c.json(fail("pro"), 403);
    if (
      action === "monitor" &&
      cfg.pro &&
      cfg.monitoring &&
      rule.success &&
      doc.checks.some((x) => x.rule === rule.data.rule) &&
      (await property(db, owner, r.project, doc.pages[0].url))
    ) {
      await db
        .prepare(
          "UPDATE webmetry_runs SET monitor_rule=?,monitor_at=? WHERE id=? AND owner=?",
        )
        .bind(rule.data.rule, Date.now() + 7 * day, id, owner)
        .run();
      return c.json({ ok: true });
    }
    if (
      action === "project" &&
      !r.project &&
      !(await db
        .prepare("SELECT 1 FROM webmetry_runs WHERE previous=?")
        .bind(id)
        .first()) &&
      !(await db
        .prepare("SELECT 1 FROM webmetry_grants WHERE run=?")
        .bind(id)
        .first())
    ) {
      const selection = key
        .extend({ project: z.string().min(1).max(128) })
        .strict()
        .safeParse(input);
      if (
        selection.success &&
        (await allowed(db, owner, selection.data.project))
      ) {
        const changed = await db
          .prepare(
            "UPDATE webmetry_runs SET project=? WHERE id=? AND owner=? AND project IS NULL AND previous IS NULL RETURNING id",
          )
          .bind(selection.data.project, id, owner)
          .first();
        if (changed) return c.json({ ok: true });
      }
    }
    if (action === "brand" || (action === "share" && cfg.sharing)) {
      const brand = key
        .extend({
          brand: z
            .string()
            .trim()
            .min(2)
            .max(80)
            .regex(/^[\p{L}\p{N} &.'-]+$/u),
        })
        .strict()
        .safeParse(input);
      if (!brand.success) return c.json(fail("brand"), 400);
      if (action === "brand") {
        await db
          .prepare("UPDATE webmetry_runs SET brand=? WHERE id=? AND owner=?")
          .bind(brand.data.brand, id, owner)
          .run();
        return c.json({ ok: true });
      }
      const code = randomHex(),
        grant = crypto.randomUUID(),
        expires = Date.now() + day;
      await db.batch([
        db
          .prepare(
            "UPDATE webmetry_grants SET revoked=? WHERE run=? AND revoked IS NULL",
          )
          .bind(Date.now(), id),
        db
          .prepare(
            "INSERT INTO webmetry_grants(id,run,code_hash,expires,brand) VALUES(?,?,?,?,?)",
          )
          .bind(grant, id, await sha256(code), expires, brand.data.brand),
        db
          .prepare("UPDATE webmetry_runs SET brand=? WHERE id=?")
          .bind(brand.data.brand, id),
      ]);
      return c.json({ grant, code, expires });
    }
    return c.json(fail("unavailable"), 409);
  });
  app.post(pub + "/exchange", async (c) => {
    const schema = key
      .extend({ code: receipt })
      .strict()
      .safeParse(await body(c));
    if (!schema.success || !(await policy(c.env.DB)).sharing)
      return c.json(fail("invalid"), 400);
    const session = randomHex();
    const row = await c.env.DB.prepare(
      "UPDATE webmetry_grants SET session_hash=?,code_hash=NULL WHERE id=? AND code_hash=? AND revoked IS NULL AND expires>? RETURNING id",
    )
      .bind(
        await sha256(session),
        schema.data.id,
        await sha256(schema.data.code),
        Date.now(),
      )
      .first();
    if (row) remember(c, schema.data.id, session, true, !!local);
    return row ? c.json({ session }) : c.json(fail("expired"), 404);
  });
  app.post(pub + "/shared", async (c) => {
    const input = key
        .extend({ session: receipt.optional() })
        .strict()
        .safeParse(await body(c)),
      db = c.env.DB;
    if (!input.success || !(await policy(db)).sharing)
      return c.json(fail("expired"), 404);
    const credential = recover(
      c,
      input.data.id,
      input.data.session,
      true,
      !!local,
    );
    if (!credential) return c.json(fail("expired"), 404);
    const r = await db
      .prepare(
        "SELECT r.*,g.brand AS client FROM webmetry_runs r JOIN webmetry_grants g ON g.run=r.id WHERE g.id=? AND g.session_hash=? AND g.revoked IS NULL AND g.expires>?",
      )
      .bind(input.data.id, await sha256(credential), Date.now())
      .first<Run & { client: string }>();
    if (
      !r?.owner ||
      !(await allowed(db, r.owner, r.project)) ||
      !(await pro(db, r.owner)) ||
      !(await unlocked(db, r.owner, r.id))
    )
      return c.json(fail("expired"), 404);
    const report = JSON.parse(r.data)
      .report as import("../../../../../src/shared/webmetry").DocumentView;
    for (const page of report.pages) delete page.search;
    return c.json({ report, brand: r.client });
  });
  return app;
}
