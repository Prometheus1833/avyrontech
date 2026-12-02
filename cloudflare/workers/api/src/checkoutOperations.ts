import type { Context } from "hono";
import { z } from "zod";
import type { Env, AppBindings } from "./types";
import { hasCapability, platformRoleForUser } from "./authorization";
import { financialMfaSatisfied } from "./mfaPolicy";
import type {
  CheckoutSettings,
  InvoiceDraft,
} from "../../../../src/shared/checkoutOperations";
import { readJsonBodyUpTo } from "./requestBody";

const options = {
  language: z.enum(["RO", "EN"]),
  mentions: z.string().trim().max(800),
  email: z.boolean(),
};
export const settingsSchema = z
  .object({
    ...options,
    title: z.string().trim().min(1).max(85),
    intro: z.string().trim().max(240),
    recommendations: z.boolean(),
    stripe: z.boolean(),
    review: z.boolean(),
  })
  .strict();
export const draftSchema = z
  .object({
    ...options,
    buyer: z
      .object({
        name: z.string().trim().min(2).max(160),
        address: z.string().trim().min(2).max(300),
        taxId: z.string().trim().max(40),
        email: z.string().trim().email().max(254),
      })
      .strict(),
  })
  .strict();
export const version = z.number().int().nonnegative();
export async function boundedBody(c: Context<AppBindings>) {
  const b = await readJsonBodyUpTo(c.req.raw, 8192);
  return b.ok ? b.value : null;
}
export async function checkoutAccess(c: Context<AppBindings>, write: boolean) {
  if (
    !c.get("roles")?.some((r) => r === "staff" || r === "admin") ||
    !(await financialMfaSatisfied(c))
  )
    return false;
  if (await platformRoleForUser(c.env.DB, c.get("userId"))) return true;
  return await hasCapability(
    c.env.DB,
    c.get("userId"),
    write ? "finance.write" : "finance.read",
  );
}
export async function readOperations(env: Env) {
  const row = await env.DB.prepare(
    "SELECT settings,revision FROM checkout_operations WHERE id=?",
  )
    .bind(1)
    .first<{ settings: string; revision: number }>();
  if (!row) throw new Error("checkout_configuration_missing");
  return {
    settings: JSON.parse(row.settings) as CheckoutSettings,
    revision: row.revision,
  };
}
export async function stripeCheckoutOpen(env: Env) {
  return !!(
    await env.DB.prepare(
      "SELECT json_extract(settings,'$.stripe') AS enabled FROM checkout_operations WHERE id=?",
    )
      .bind(1)
      .first<{ enabled: number }>()
  )?.enabled;
}
export async function readInvoiceDraft(env: Env, id: string) {
  const row = await env.DB.prepare(
    "SELECT draft,revision FROM checkout_invoice_drafts WHERE order_id=?",
  )
    .bind(id)
    .first<{ draft: string; revision: number }>();
  return {
    draft: row ? (JSON.parse(row.draft) as InvoiceDraft) : null,
    revision: row?.revision || 0,
  };
}
export function changeAudit(
  c: Context<AppBindings>,
  action: string,
  id: string,
  revision: number,
) {
  return c.env.DB.prepare(
    "INSERT INTO financial_audit_events(id,actor_user_id,action,resource_type,resource_id,after_json,source,request_id,created_at) SELECT ?,?,?,'checkout',?,?,'manual',?,? WHERE changes()=1",
  ).bind(
    crypto.randomUUID(),
    c.get("userId"),
    action,
    id,
    JSON.stringify({ revision }),
    c.get("requestId") || null,
    Date.now(),
  );
}
export const orderPipeline = `SELECT o.id,CASE WHEN r.refunded_at IS NOT NULL THEN 'refunded' ELSE o.status END status,o.created_at,o.total_cents total,o.currency,
 CASE WHEN EXISTS(SELECT 1 FROM checkout_credit_payments a WHERE a.order_id=o.id) THEN 'AVY' ELSE
 (SELECT s.provider||' · '||s.status FROM billing_checkout_sessions s WHERE s.order_id=o.id ORDER BY s.created_at DESC LIMIT 1) END payment,
 COALESCE((SELECT provider||' · '||status FROM billing_invoices i WHERE i.order_id=o.id ORDER BY (i.status='issued') DESC,i.updated_at DESC LIMIT 1),'') invoice,
 r.state receipt,0 studio FROM commerce_orders o LEFT JOIN checkout_receipts r ON r.order_id=o.id
 UNION ALL SELECT g.id,CASE WHEN g.revoked_at IS NOT NULL THEN 'refunded' WHEN g.paid_at IS NULL THEN 'requested' ELSE 'paid' END,g.created_at,g.amount,'RON',
 CASE WHEN g.paid_at IS NOT NULL THEN 'stripe · paid' WHEN g.stripe_session IS NOT NULL THEN 'stripe · created' END,
 COALESCE((SELECT invoice_number FROM financial_revenues WHERE id='guest-'||g.id),'manual'),
 (SELECT state FROM guest_digital_mail WHERE order_id=g.id AND stage!='team' ORDER BY next_at DESC LIMIT 1),1 FROM guest_digital_orders g`;
