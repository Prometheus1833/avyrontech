import { Hono } from "hono";
import { getScannedObject } from "./malware";
import type { AppBindings, Env } from "./types";

export const checkoutReceiptRouter = new Hono<AppBindings>();
const receiptRoot = "/api/public/order-receipt";
checkoutReceiptRouter.use(receiptRoot + "/*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  c.header("Referrer-Policy", "no-referrer");
  await next();
});
checkoutReceiptRouter.get(receiptRoot + "/:id/:action", async (c) => {
  const id = c.req.param("id"),
    token = c.req.header("X-Checkout-Token") || "";
  if (!/^[a-f0-9]{64}$/.test(token)) return c.notFound();
  const order = await c.env.DB.prepare(
    "SELECT o.id,o.items_json,o.total_cents,o.currency,o.status,o.user_id FROM checkout_receipts r JOIN commerce_orders o ON o.id=r.order_id WHERE o.id=? AND r.receipt_token=? AND r.refunded_at IS NULL AND o.status='paid'",
  )
    .bind(id, token)
    .first<{
      id: string;
      items_json: string;
      total_cents: number;
      currency: string;
      status: string;
      user_id: string;
    }>();
  if (!order) return c.notFound();
  const action = c.req.param("action");
  if (action === "summary") {
    const { user_id: owner, ...summary } = order;
    const files = await c.env.DB.prepare(
      "SELECT DISTINCT e.slug FROM product_entitlements e JOIN product_versions v ON v.slug=e.slug WHERE e.user_id=? AND e.order_id=? AND e.revoked_at IS NULL AND (e.expires_at IS NULL OR e.expires_at>?)",
    )
      .bind(owner, id, Date.now())
      .all<{ slug: string }>();
    return c.json({ order: summary, files: files.results.map((i) => i.slug) });
  }
  const file = await c.env.DB.prepare(
    "SELECT v.r2_key FROM product_entitlements e JOIN product_versions v ON v.slug=e.slug WHERE e.user_id=? AND e.order_id=? AND e.slug=? AND e.revoked_at IS NULL AND (e.expires_at IS NULL OR e.expires_at>?) ORDER BY v.created_at DESC LIMIT 1",
  )
    .bind(order.user_id, id, action, Date.now())
    .first<{ r2_key: string }>();
  if (!file) return c.notFound();
  const object = await getScannedObject(c.env, "FILES", file.r2_key);
  if (!object) return c.notFound();
  return new Response(object.body, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

type PendingReceipt = {
  order_id: string;
  email: string;
  receipt_token: string;
  first_attempt: number | null;
  items_json: string;
  total_cents: number;
  currency: string;
  credit_minor: number | null;
};
export async function sendCheckoutReceipts(env: Env, orderId?: string) {
  if (!env.RESEND_API_KEY) return;
  const now = Date.now();
  const rows = await env.DB.prepare(
    "SELECT r.*,o.items_json,o.total_cents,o.currency,(SELECT minor FROM checkout_credit_payments WHERE order_id=o.id) credit_minor FROM checkout_receipts r JOIN commerce_orders o ON o.id=r.order_id WHERE o.status='paid' AND r.refunded_at IS NULL AND r.state='queued' AND r.next_at<=? AND (? IS NULL OR r.order_id=?) ORDER BY r.next_at LIMIT 8",
  )
    .bind(now, orderId ?? null, orderId ?? null)
    .all<PendingReceipt>();
  for (const row of rows.results) {
    if (row.first_attempt && now - row.first_attempt >= 23 * 3600000) {
      await env.DB.prepare(
        "UPDATE checkout_receipts SET state='review' WHERE order_id=? AND state='queued'",
      )
        .bind(row.order_id)
        .run();
      continue;
    }
    const claim = await env.DB.prepare(
      "UPDATE checkout_receipts SET next_at=?,first_attempt=coalesce(first_attempt,?) WHERE order_id=? AND state='queued' AND next_at<=?",
    )
      .bind(now + 300000, now, row.order_id, now)
      .run();
    if (!claim.meta.changes) continue;
    const currency = new Intl.NumberFormat("ro-RO", {
      style: "currency",
      currency: row.currency,
    });
    const lines = (
      JSON.parse(row.items_json) as {
        name?: string;
        quantity?: number;
        period?: string;
      }[]
    ).map(
      (i) =>
        "• " +
        (i.name || "Serviciu AVYRON") +
        " × " +
        (i.quantity || 1) +
        (i.period === "monthly"
          ? " · lunar"
          : i.period === "annual"
            ? " · anual"
            : ""),
    );
    const total = row.credit_minor
      ? (row.credit_minor / 100).toLocaleString("ro-RO") + " AVY"
      : currency.format(row.total_cents / 100);
    const url =
      "https://avyron.ro/checkout?order=" +
      encodeURIComponent(row.order_id) +
      "#receipt=" +
      row.receipt_token;
    const escape = (value: string) =>
      value.replace(
        /[&<>"']/g,
        (ch) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[ch]!,
      );
    const html = `<html lang="ro"><body style="font:16px/1.6 Arial,sans-serif;color:#142332"><main style="max-width:560px;margin:32px auto;padding:24px"><p style="font-weight:bold;letter-spacing:3px">AVYRON</p><h1 style="font-size:26px">Plată confirmată</h1><p>Am primit plata de <strong>${escape(total)}</strong>.</p><ul>${lines.map((line) => "<li>" + escape(line.slice(2)) + "</li>").join("")}</ul><p><a href="${escape(url)}">Deschide detaliile comenzii</a></p><p>Referință: ${escape(row.order_id)}</p><p>Pentru informații despre livrare sau factură, răspundeți la acest mesaj.</p><p>Echipa AVYRON</p></main></body></html>`;
    const team = env.LEAD_TO || "avyrontech@gmail.com";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "checkout-receipt/" + row.order_id,
      },
      body: JSON.stringify({
        from: "AVYRON <contact@avyron.ro>",
        to: [row.email],
        ...(row.email.toLowerCase() !== team.toLowerCase()
          ? { bcc: [team] }
          : {}),
        reply_to: "contact@avyron.ro",
        html,
        subject: "AVYRON · Confirmarea plății de " + total,
        text: [
          "Bună ziua,",
          "",
          "Am primit plata de " +
            total +
            " pentru comanda " +
            row.order_id +
            ".",
          "",
          ...lines,
          "",
          "Detalii și fișiere disponibile pentru această comandă:",
          url,
          "",
          "Pentru întrebări despre livrare sau factură, răspundeți la acest mesaj.",
          "Echipa AVYRON",
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      const { id } = (await response.json()) as { id: string };
      await env.DB.prepare(
        "UPDATE checkout_receipts SET state='accepted',provider_id=? WHERE order_id=?",
      )
        .bind(id, row.order_id)
        .run();
    } else if (response.status < 500 && ![408, 429].includes(response.status)) {
      await env.DB.prepare(
        "UPDATE checkout_receipts SET state='review' WHERE order_id=?",
      )
        .bind(row.order_id)
        .run();
    }
  }
}
