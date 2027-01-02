import type { Env } from "../types";
import { z } from "zod";
import { plans, type Lang } from "../../../../../src/shared/webmetry";
import { allowed } from "./commerce";

export function readiness(env: Env) {
  const preview =
    env.APP_ENV === "preview" &&
    env.WEBMETRY_UI === "true" &&
    z.string().email().safeParse(env.WEBMETRY_TEST_RECIPIENT).success;
  const stripe =
    preview &&
    env.WEBMETRY_STRIPE_TEST === "true" &&
    /^sk_test_\S+$/.test(env.STRIPE_SECRET_KEY || "") &&
    !!env.STRIPE_ACCOUNT_ID?.startsWith("acct_") &&
    !!env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_") &&
    env.OBLIO_AUTO_ISSUE_ENABLED !== "true" &&
    env.OBLIO_SEND_EMAIL_ENABLED !== "true" &&
    !env.RESEND_API_KEY;
  const email =
    preview &&
    env.WEBMETRY_EMAIL_TEST === "true" &&
    env.SMTP_FROM === "contact@avyron.ro" &&
    typeof env.TRANSACTIONAL_EMAIL?.send === "function" &&
    !env.SMTP_PASS;
  const search =
    preview &&
    env.WEBMETRY_SEARCH_TEST === "true" &&
    !!env.KV &&
    (env.MFA_ENCRYPTION_KEY?.length || 0) >= 32;
  return {
    preview,
    stripe,
    email,
    google:
      search &&
      !!env.WEBMETRY_GOOGLE_CLIENT_ID &&
      !!env.WEBMETRY_GOOGLE_CLIENT_SECRET,
    bing:
      search &&
      !!env.WEBMETRY_BING_CLIENT_ID &&
      !!env.WEBMETRY_BING_CLIENT_SECRET,
  };
}
export async function testOwner(env: Env, owner: string) {
  if (!readiness(env).preview) return false;
  return !!(await env.DB.prepare(
    "SELECT 1 FROM users WHERE id=? AND email=? AND email_verified=1 AND disabled_at IS NULL",
  )
    .bind(owner, env.WEBMETRY_TEST_RECIPIENT!)
    .first());
}
export type CheckoutContext = { run: string; lang: Lang };
export async function verifiedCheckout(
  env: Env,
  order: {
    id: string;
    user_id: string;
    items_json: string;
    total_cents: number;
    currency: string;
  },
): Promise<CheckoutContext | undefined> {
  if (!readiness(env).stripe || order.currency !== "RON") return;
  const db = env.DB,
    owner = order.user_id;
  const row = await db
    .prepare(
      `SELECT w.run,w.lang,w.sku,w.version,w.consent_at,r.project,p.config FROM webmetry_orders w
 JOIN webmetry_runs r ON r.id=w.run AND r.owner=w.owner AND r.version=w.version
 JOIN webmetry_policy p ON p.revision=w.revision
 WHERE w.order_id=? AND w.owner=? AND p.revision=(SELECT max(revision) FROM webmetry_policy)
 AND r.state IN ('ready','partial') AND json_extract(r.data,'$.report.eligible')=1
 AND EXISTS(SELECT 1 FROM compliance_settings WHERE id=1 AND price=19900)`,
    )
    .bind(order.id, owner)
    .first<
      CheckoutContext & {
        project: string | null;
        config: string;
        sku: string;
        version: number;
        consent_at: number | null;
      }
    >();
  if (!row || !(await allowed(db, owner, row.project))) return;
  const plan = Object.values(plans).find((p) => p.sku === row.sku);
  const cfg = JSON.parse(row.config),
    items = JSON.parse(order.items_json);
  const key = Object.keys(plans).find(
    (k) => plans[k as keyof typeof plans] === plan,
  );
  if (
    !plan ||
    !cfg.sales ||
    cfg.unavailablePlans?.includes(key) ||
    (!cfg.pro && plan !== plans.report) ||
    plan.amount !== order.total_cents ||
    items.length !== 1
  )
    return;
  const line = items[0];
  if (
    line.id !== row.run ||
    line.version !== row.version ||
    line.sku !== row.sku ||
    line.quantity !== 1 ||
    line.lineTotalCents !== plan.amount ||
    line.unitPriceCents !== plan.amount
  )
    return;
  if (
    plan === plans.annual
      ? !row.consent_at ||
        line.period !== "annual" ||
        line.type !== "subscription"
      : line.period || line.type !== "service"
  )
    return;
  if (owner.startsWith("guest-")) {
    if (
      plan !== plans.report ||
      !readiness(env).email ||
      !(await db
        .prepare(
          "SELECT 1 FROM billing_profiles b JOIN users u ON u.id=b.user_id WHERE b.user_id=? AND b.invoice_email=? AND u.disabled_at IS NOT NULL",
        )
        .bind(owner, env.WEBMETRY_TEST_RECIPIENT!)
        .first())
    )
      return;
  } else if (!(await testOwner(env, owner))) return;
  return { run: row.run, lang: row.lang };
}
