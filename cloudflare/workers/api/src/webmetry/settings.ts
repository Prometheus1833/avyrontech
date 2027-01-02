import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings } from "../types";
import { readJsonBodyUpTo } from "../requestBody";
import { policy, schema, isolatedTransport } from "./jobs";

export const admin = new Hono<AppBindings>();
admin.get("/state", async (c) => {
  const db = c.env.DB;
  const config = await policy(db);
  const runs = (
    await db
      .prepare(
        "SELECT id,state,stage,reason,attempts,updated,created,due,EXISTS(SELECT 1 FROM webmetry_orders w JOIN checkout_receipts cr ON w.order_id=cr.order_id WHERE run=webmetry_runs.id AND refunded_at IS NULL) AS paid FROM webmetry_runs ORDER BY created DESC LIMIT 100",
      )
      .all()
  ).results;
  const history = (
    await db
      .prepare(
        "SELECT revision,actor,reason,config,created FROM webmetry_policy ORDER BY revision DESC LIMIT 30",
      )
      .all()
  ).results;
  const log = (
    await db
      .prepare("SELECT l.* FROM webmetry_log l ORDER BY started DESC LIMIT 200")
      .all()
  ).results;
  const sales = (
    await db
      .prepare(
        `SELECT w.sku,count(*) AS n,sum(o.total_cents) AS total FROM webmetry_orders w JOIN commerce_orders o ON o.id=w.order_id JOIN checkout_receipts r ON r.order_id=w.order_id AND r.refunded_at IS NULL WHERE o.status='paid' GROUP BY w.sku`,
      )
      .all()
  ).results;
  return c.json({
    config,
    runs,
    history,
    log,
    sales,
    renewals: await db
      .prepare(
        `SELECT count(*) n,coalesce(sum(o.total_cents),0) total FROM webmetry_periods p JOIN billing_subscriptions b ON b.provider='stripe' AND b.provider_subscription_id=p.subscription JOIN webmetry_orders w ON w.order_id=b.order_id JOIN commerce_orders o ON o.id=p.order_id JOIN checkout_receipts r ON r.order_id=o.id AND r.refunded_at IS NULL WHERE p.order_id<>w.order_id AND o.status='paid' AND o.currency='RON'`,
      )
      .first(),
    measures: (
      await db
        .prepare(
          "SELECT provider,simulated,state,count(*) n,sum(units) units,sum(estimate_minor) estimate,CASE WHEN count(actual_minor)=count(*) THEN sum(actual_minor) END actual FROM webmetry_measurements WHERE created>? GROUP BY provider,state,simulated",
        )
        .bind(Date.now() - 86400000)
        .all()
    ).results,
    reviews: (
      await db
        .prepare(
          "SELECT order_id,kind,amount,status,created FROM webmetry_reviews ORDER BY created DESC LIMIT 50",
        )
        .all()
    ).results,
    transport: !!isolatedTransport(c.env),
    configured: {
      PSI: !!c.env.PAGESPEED_API_KEY,
      Stripe: !!c.env.STRIPE_SECRET_KEY,
      AI: !!c.env.AI,
      Turnstile:
        c.env.TURNSTILE_ALLOWED_HOSTNAMES.split(",").includes(
          "webmetry.avyron.ro",
        ) && !!c.env.TURNSTILE_SECRET,
    },
  });
});
const change = z.object({
  revision: z.number().int().positive(),
  reason: z.string().trim().min(5).max(180),
});
admin.post("/policy", async (c) => {
  const raw = await readJsonBodyUpTo(c.req.raw, 8192);
  const parsed = change
    .extend({ config: schema })
    .strict()
    .safeParse(raw.ok ? raw.value : null);
  if (!parsed.success) return c.json({ error: { code: "invalid" } }, 400);
  const { revision, reason, config } = parsed.data;
  const row = await c.env.DB.prepare(
    "INSERT INTO webmetry_policy SELECT ?,?,?,?,? WHERE ?=(SELECT max(revision) FROM webmetry_policy) RETURNING revision",
  )
    .bind(
      revision + 1,
      c.get("userId"),
      reason,
      JSON.stringify(config),
      Date.now(),
      revision,
    )
    .first();
  return row ? c.json(row) : c.json({ error: { code: "conflict" } }, 409);
});
admin.post("/action", async (c) => {
  const raw = await readJsonBodyUpTo(c.req.raw, 8192);
  const parsed = change
    .extend({
      id: z.string().uuid(),
      action: z.enum(["pause", "cancel", "retry", "resume", "revoke"]),
      stage: z.number().int().min(1).max(4),
      updated: z.number().int(),
    })
    .strict()
    .safeParse(raw.ok ? raw.value : null);
  if (!parsed.success) return c.json({ error: { code: "invalid" } }, 400);
  const { revision, reason, id, action, stage, updated } = parsed.data;
  const db = c.env.DB,
    now = Date.now(),
    event = crypto.randomUUID();
  const before = {
    pause: ["queued"],
    resume: ["paused"],
    cancel: ["queued", "paused", "review"],
    retry: ["review"],
    revoke: ["ready", "partial"],
  };
  const after = {
    pause: "paused",
    resume: "queued",
    cancel: "cancelled",
    retry: "queued",
    revoke: "",
  };
  const condition =
    " WHERE id=? AND stage=? AND updated=? AND state IN (SELECT value FROM json_each(?)) AND ?=(SELECT max(revision) FROM webmetry_policy)";
  const args = [id, stage, updated, JSON.stringify(before[action]), revision];
  await db.batch([
    db
      .prepare(
        "INSERT INTO webmetry_log(id,run,stage,attempt,started,ended,state,provider,reason,actor) SELECT ?,id,stage,attempts,?,?,?,?,?,? FROM webmetry_runs" +
          condition,
      )
      .bind(event, now, now, action, "OS", reason, c.get("userId"), ...args),
    action === "revoke"
      ? db
          .prepare(
            "UPDATE webmetry_grants SET revoked=? WHERE run=? AND EXISTS(SELECT 1 FROM webmetry_log WHERE id=?)",
          )
          .bind(now, id, event)
      : db
          .prepare(
            "UPDATE webmetry_runs SET state=?,attempts=CASE WHEN ?='retry' THEN 0 ELSE attempts END,updated=?,due=?,lease=NULL" +
              condition,
          )
          .bind(after[action], action, now, now, ...args),
  ]);
  return (await db
    .prepare("SELECT 1 FROM webmetry_log WHERE id=?")
    .bind(event)
    .first())
    ? c.json({ ok: true })
    : c.json({ error: { code: "conflict" } }, 409);
});
