import {
  plans,
  type Plan,
  type Lang,
  type DocumentView,
} from "../../../../../src/shared/webmetry";
import { z } from "zod";
import { sha256 } from "../security";
import { projectOwnerAccessSql, clientProjectGrantSql } from "../authorization";

export const membership =
  "(" + projectOwnerAccessSql("p") + " OR " + clientProjectGrantSql("p") + ")";
export async function allowed(
  db: D1Database,
  owner: string,
  project: string | null,
) {
  return (
    !project ||
    !!(await db
      .prepare("SELECT 1 FROM projects p WHERE p.id=? AND " + membership)
      .bind(project, owner, owner)
      .first())
  );
}
export async function property(
  db: D1Database,
  owner: string,
  project: string | null,
  url: string,
) {
  return (
    !!project &&
    (await allowed(db, owner, project)) &&
    !!(await db
      .prepare(
        `SELECT 1 FROM webmetry_properties p WHERE owner=? AND project=? AND origin=? AND expires>?
 AND (NOT EXISTS (SELECT 1 FROM webmetry_connections c WHERE c.owner=p.owner AND c.project=p.project AND c.origin=p.origin)
 OR EXISTS (SELECT 1 FROM webmetry_connections c WHERE c.owner=p.owner AND c.project=p.project AND c.origin=p.origin AND c.revoked IS NULL AND c.expires>?))`,
      )
      .bind(owner, project, new URL(url).origin, Date.now(), Date.now())
      .first())
  );
}
export function month(now = Date.now()) {
  const d = new Date(now);
  return {
    period: d.toISOString().slice(0, 7),
    reset: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1),
  };
}
// Only verified AVYRON payments. No access via a browser success URL or a matching total.
const paid = ` FROM webmetry_orders w JOIN commerce_orders o ON o.id=w.order_id AND o.user_id=w.owner
 JOIN billing_order_fulfillments f ON f.order_id=o.id AND f.provider='stripe'
 JOIN checkout_receipts r ON r.order_id=o.id AND r.refunded_at IS NULL
 WHERE o.status='paid' AND o.currency='RON' AND json_array_length(o.items_json)=1
 AND json_extract(o.items_json,'$[0].sku')=w.sku AND json_extract(o.items_json,'$[0].quantity')=1 AND w.owner=? `;
export async function pro(db: D1Database, owner: string) {
  const life = await db
    .prepare(
      "SELECT w.order_id AS source,r.created_at AS started" +
        paid +
        " AND w.sku=? AND o.total_cents=?",
    )
    .bind(owner, plans.lifetime.sku, plans.lifetime.amount)
    .first<{ source: string; started: number }>();
  if (life)
    return { ...life, plan: "lifetime" as const, until: null, cancel: false };
  const annual = await db
    .prepare(
      `SELECT t.order_id AS source,t.start AS started,t.end AS until,b.cancel_at_period_end AS cancel
 FROM webmetry_periods t JOIN billing_subscriptions b ON b.provider_subscription_id=t.subscription AND b.provider='stripe'
 JOIN webmetry_orders w ON w.order_id=b.order_id AND w.owner=b.user_id AND b.sku=w.sku
 JOIN commerce_orders o ON o.id=t.order_id AND o.user_id=w.owner
 JOIN checkout_receipts r ON r.order_id=o.id AND r.refunded_at IS NULL
 JOIN billing_order_fulfillments f ON f.order_id=o.id AND f.provider='stripe'
 WHERE w.owner=? AND w.sku=? AND o.status='paid' AND o.currency='RON' AND o.total_cents=? AND t.start<=? AND t.end>?
 ORDER BY t.end DESC LIMIT 1`,
    )
    .bind(owner, plans.annual.sku, plans.annual.amount, Date.now(), Date.now())
    .first<{
      source: string;
      started: number;
      until: number;
      cancel: number;
    }>();
  return annual
    ? { ...annual, plan: "annual" as const, cancel: !!annual.cancel }
    : null;
}
export async function unlocked(db: D1Database, owner: string, id: string) {
  if (
    await db
      .prepare(
        "SELECT 1" +
          paid +
          " AND w.run=? AND w.version=1 AND w.sku=? AND o.total_cents=?",
      )
      .bind(owner, id, plans.report.sku, plans.report.amount)
      .first()
  )
    return true;
  if (
    await db
      .prepare(
        "SELECT 1" +
          paid +
          " AND w.run=(SELECT previous FROM webmetry_runs WHERE id=? AND owner=w.owner) AND w.sku=? AND o.total_cents=?",
      )
      .bind(owner, id, plans.report.sku, plans.report.amount)
      .first()
  )
    return true;
  const usage = await db
    .prepare("SELECT 1 FROM webmetry_usage WHERE owner=? AND run=?")
    .bind(owner, id)
    .first();
  return !!usage && !!(await pro(db, owner));
}
export async function useCredit(
  db: D1Database,
  owner: string,
  id: string,
  limit: number,
  revision: number,
) {
  const access = await pro(db, owner);
  if (!access) return false;
  const { period } = month();
  await db
    .prepare(
      `INSERT INTO webmetry_usage(run,owner,source_order,period,units,created)
 SELECT id,owner,?,?,1,? FROM webmetry_runs WHERE id=? AND owner=? AND state IN ('ready','partial')
 AND json_extract(data,'$.report.eligible')=1 AND ?=(SELECT max(revision) FROM webmetry_policy)
 AND (SELECT coalesce(sum(units),0) FROM webmetry_usage WHERE owner=? AND period=?)<?
 ON CONFLICT(run) DO NOTHING`,
    )
    .bind(
      access.source,
      period,
      Date.now(),
      id,
      owner,
      revision,
      owner,
      period,
      limit,
    )
    .run();
  return unlocked(db, owner, id);
}
export type Purchase = {
  plan: Plan;
  revision: number;
  consent: boolean;
  lang: Lang;
};
export async function order(
  db: D1Database,
  owner: string,
  run: string,
  doc: DocumentView,
  input: Purchase,
) {
  const { plan, revision, consent, lang } = input,
    p = plans[plan];
  if (
    !doc.eligible ||
    (plan === "annual" && !consent) ||
    (await pro(db, owner)) ||
    (plan === "report" && (await unlocked(db, owner, run)))
  )
    return null;
  // Reopen only when the previous charge is conclusively refunded and no subscription can still renew.
  const prior = await db
    .prepare(
      `SELECT w.order_id,w.logical_key,r.refunded_at,EXISTS(SELECT 1 FROM billing_subscriptions b WHERE b.order_id=w.order_id AND b.status NOT IN ('cancelled','expired')) renewing
 FROM webmetry_orders w LEFT JOIN checkout_receipts r ON r.order_id=w.order_id
 WHERE w.owner=? AND ((?='report' AND w.run=? AND w.sku=?) OR (?<>'report' AND w.sku<>?)) ORDER BY w.created DESC,w.rowid DESC LIMIT 1`,
    )
    .bind(owner, plan, run, plans.report.sku, plan, plans.report.sku)
    .first<{
      order_id: string;
      logical_key: string;
      refunded_at: number | null;
      renewing: number;
    }>();
  if (prior?.refunded_at && prior.renewing) return null;
  const logical =
    prior && !prior.refunded_at
      ? prior.logical_key
      : await sha256(
          JSON.stringify([
            owner,
            plan === "report" ? run : "pro",
            doc.version,
            ...(prior?.refunded_at ? [prior.order_id] : []),
          ]),
        );
  const id = crypto.randomUUID(),
    now = Date.now();
  const line = {
    id: run,
    sku: p.sku,
    name: p[lang],
    quantity: 1,
    version: doc.version,
    unitPriceCents: p.amount,
    lineTotalCents: p.amount,
    ...(plan === "annual"
      ? { type: "subscription", period: "annual" }
      : { type: "service" }),
  };
  await db.batch([
    db
      .prepare(
        `INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,created_at,updated_at)
 SELECT ?,owner,?,?,?,?,? FROM webmetry_runs WHERE owner=? AND id=? AND version=? AND json_extract(data,'$.report.eligible')=1
 AND ?=(SELECT max(revision) FROM webmetry_policy) AND NOT EXISTS(SELECT 1 FROM webmetry_orders WHERE logical_key=?)`,
      )
      .bind(
        id,
        JSON.stringify([line]),
        p.amount,
        p.amount,
        now,
        now,
        owner,
        run,
        doc.version,
        revision,
        logical,
      ),
    db
      .prepare(
        `INSERT INTO webmetry_orders(order_id,owner,run,version,sku,lang,revision,consent_at,logical_key,created)
 SELECT id,user_id,?,?,?,?,?,?,?,? FROM commerce_orders WHERE id=? AND user_id=?`,
      )
      .bind(
        run,
        doc.version,
        p.sku,
        lang,
        revision,
        plan === "annual" ? now : null,
        logical,
        now,
        id,
        owner,
      ),
  ]);
  return db
    .prepare(
      "SELECT order_id FROM webmetry_orders WHERE owner=? AND logical_key=? AND sku=? AND run=? AND revision=?",
    )
    .bind(owner, logical, p.sku, run, revision)
    .first<{ order_id: string }>();
}
export type PaidInvoice = {
  id: string;
  subscription: string;
  order: string;
  owner: string;
  start: number;
  end: number;
  amount: number;
  currency: string;
  paid: boolean;
  interval: string;
  quantity: number;
  sku: string;
};
// Input only from a trusted Stripe invoice adapter after native signature and account verification.
export async function invoicePeriod(db: D1Database, i: PaidInvoice) {
  if (
    !i.paid ||
    i.amount !== plans.annual.amount ||
    i.currency !== "RON" ||
    i.sku !== plans.annual.sku ||
    i.quantity !== 1 ||
    i.interval !== "year" ||
    i.end - i.start < 364 * 86400000 ||
    i.end - i.start > 367 * 86400000
  )
    return false;
  return !!(await db
    .prepare(
      `INSERT INTO webmetry_periods(invoice,order_id,subscription,start,end)
 SELECT ?,o.id,b.provider_subscription_id,?,? FROM billing_subscriptions b
 JOIN webmetry_orders w ON w.order_id=b.order_id AND w.sku=b.sku AND w.owner=b.user_id
 JOIN commerce_orders o ON o.user_id=w.owner AND o.id=? AND (o.id=w.order_id OR o.id=?)
 JOIN checkout_receipts r ON r.order_id=o.id AND r.refunded_at IS NULL
 WHERE w.owner=? AND b.provider='stripe' AND b.provider_subscription_id=? AND w.sku=? AND o.total_cents=? AND o.currency='RON' AND o.status='paid'
 ON CONFLICT DO NOTHING RETURNING invoice`,
    )
    .bind(
      i.id,
      i.start,
      i.end,
      i.order,
      "stripe-invoice-" + i.id,
      i.owner,
      i.subscription,
      i.sku,
      i.amount,
    )
    .first());
}

export function annualMarker(input: unknown) {
  return z
    .object({
      parent: z.object({
        subscription_details: z.object({
          metadata: z.object({ sku: z.literal(plans.annual.sku) }),
        }),
      }),
    })
    .safeParse(input).success;
}
export function annualInvoice(
  input: unknown,
  subscription: string,
  local: { order_id: string; user_id: string; items_json: string },
): PaidInvoice | null {
  const parsed = z
    .object({
      id: z.string().regex(/^in_[a-zA-Z0-9_-]+$/),
      status: z.literal("paid"),
      billing_reason: z.enum(["subscription_create", "subscription_cycle"]),
      currency: z.literal("ron"),
      amount_paid: z.literal(plans.annual.amount),
      parent: z.object({
        subscription_details: z.object({
          subscription: z.literal(subscription),
          metadata: z.object({
            sku: z.literal(plans.annual.sku),
            order_id: z.literal(local.order_id),
            user_id: z.literal(local.user_id),
          }),
        }),
      }),
      lines: z.object({
        has_more: z.literal(false),
        data: z
          .array(
            z.object({
              quantity: z.literal(1),
              amount: z.literal(plans.annual.amount),
              period: z.object({
                start: z.number().int().positive(),
                end: z.number().int().positive(),
              }),
              plan: z.object({
                interval: z.literal("year"),
                interval_count: z.literal(1),
              }),
            }),
          )
          .length(1),
      }),
    })
    .safeParse(input);
  if (!parsed.success) return null;
  const lines = JSON.parse(local.items_json);
  if (
    lines.length !== 1 ||
    lines[0].sku !== plans.annual.sku ||
    lines[0].quantity !== 1 ||
    lines[0].period !== "annual"
  )
    return null;
  const i = parsed.data,
    period = i.lines.data[0].period;
  const span = (period.end - period.start) / 86400;
  if (span < 364 || span > 367) return null;
  return {
    id: i.id,
    subscription,
    order:
      i.billing_reason === "subscription_create"
        ? local.order_id
        : "stripe-invoice-" + i.id,
    owner: local.user_id,
    sku: plans.annual.sku,
    currency: "RON",
    interval: "year",
    quantity: 1,
    amount: i.amount_paid,
    start: period.start * 1000,
    end: period.end * 1000,
    paid: true,
  };
}
export async function applyAnnualInvoice(
  db: D1Database,
  evidence: PaidInvoice,
) {
  return (
    (await invoicePeriod(db, evidence)) ||
    !!(await db
      .prepare(
        "SELECT 1 FROM webmetry_periods WHERE invoice=? AND order_id=? AND subscription=? AND start=? AND end=?",
      )
      .bind(
        evidence.id,
        evidence.order,
        evidence.subscription,
        evidence.start,
        evidence.end,
      )
      .first())
  );
}

export async function reviewCharge(
  db: D1Database,
  event: {
    id: string;
    type: string;
    data: { object: Record<string, unknown> };
  },
) {
  const charge = event.data.object,
    refund = event.type === "charge.refunded";
  const amount = refund ? charge.amount_refunded : charge.amount;
  if (
    typeof charge.payment_intent !== "string" ||
    !charge.payment_intent.startsWith("pi_") ||
    charge.currency !== "ron" ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    return;
  const order = await db
    .prepare(
      "SELECT o.id,o.total_cents FROM billing_order_fulfillments f JOIN commerce_orders o ON o.id=f.order_id WHERE f.provider='stripe' AND f.provider_reference=? AND o.currency='RON' AND json_extract(o.items_json,'$[0].sku') IN (?,?,?)",
    )
    .bind(charge.payment_intent, ...Object.values(plans).map((x) => x.sku))
    .first<{ id: string; total_cents: number }>();
  if (!order || amount > order.total_cents) return;
  const status = refund
    ? charge.refunded === true && amount === order.total_cents
      ? "full"
      : "partial"
    : z
        .enum([
          "won",
          "lost",
          "needs_response",
          "under_review",
          "warning_closed",
          "warning_under_review",
          "warning_needs_response",
        ])
        .catch("under_review")
        .parse(charge.status);
  await db
    .prepare(
      "INSERT OR IGNORE INTO webmetry_reviews(event,order_id,kind,amount,status,created) VALUES(?,?,?,?,?,?)",
    )
    .bind(
      event.id,
      order.id,
      refund ? "refund" : "dispute",
      amount,
      status,
      Date.now(),
    )
    .run();
  return true;
}

export async function reconcilePeriods(
  db: D1Database,
  list: (subscription: string) => Promise<unknown[]>,
) {
  const rows = await db
    .prepare(
      `SELECT b.order_id,b.user_id,b.provider_subscription_id AS sub,o.items_json
 FROM billing_subscriptions b JOIN webmetry_orders w ON w.order_id=b.order_id AND b.user_id=w.owner AND w.sku=b.sku
 JOIN commerce_orders o ON o.id=w.order_id JOIN checkout_receipts r ON r.order_id=o.id AND r.refunded_at IS NULL
 WHERE b.provider='stripe' AND b.sku=? AND o.status='paid'
 AND NOT EXISTS(SELECT 1 FROM webmetry_periods p WHERE p.subscription=b.provider_subscription_id AND p.end>?)
 ORDER BY b.updated_at LIMIT 5`,
    )
    .bind(plans.annual.sku, Date.now())
    .all<{
      order_id: string;
      user_id: string;
      sub: string;
      items_json: string;
    }>();
  let restored = 0;
  for (const row of rows.results) {
    const invoices = await list(row.sub);
    for (const raw of invoices.slice(0, 5)) {
      const evidence = annualInvoice(raw, row.sub, row);
      if (
        evidence &&
        evidence.end > Date.now() &&
        (await applyAnnualInvoice(db, evidence))
      )
        restored++;
    }
  }
  return restored;
}
