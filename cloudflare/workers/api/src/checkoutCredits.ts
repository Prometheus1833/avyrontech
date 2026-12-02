import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings } from "./types";
import { sendCheckoutReceipts } from "./checkoutReceipt";

export const checkoutCreditsRouter = new Hono<AppBindings>();
checkoutCreditsRouter.post("/api/commerce/checkout-credits", async (c) => {
  const parsed = z
    .object({
      orderId: z.string().uuid(),
      expectedMinor: z.number().int().positive(),
    })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "invalid_order" } }, 400);
  const db = c.env.DB,
    user = c.get("userId"),
    { orderId, expectedMinor } = parsed.data,
    at = Date.now();
  const previous = () =>
    db
      .prepare(
        "SELECT 1 FROM checkout_credit_payments WHERE order_id=? AND user_id=? AND minor=?",
      )
      .bind(orderId, user, expectedMinor)
      .first();
  if (await previous()) return c.json({ ok: true });
  const owned = await db
    .prepare("SELECT 1 FROM commerce_orders WHERE id=? AND user_id=?")
    .bind(orderId, user)
    .first();
  if (!owned) return c.json({ error: { code: "unknown_order" } }, 404);
  try {
    await db.batch([
      db.prepare("INSERT INTO checkout_tenders VALUES(?,'avy')").bind(orderId),
      db
        .prepare(
          `INSERT INTO checkout_credit_payments(order_id,user_id,minor,whole_debit,carry_after,created_at)
    SELECT ?,?,?,max(0,(CAST(? AS INTEGER)-carry+99)/100),max(0,(CAST(? AS INTEGER)-carry+99)/100)*100+carry-?,?
    FROM (SELECT coalesce((SELECT minor FROM checkout_credit_change WHERE user_id=?),0) carry)`,
        )
        .bind(
          orderId,
          user,
          expectedMinor,
          expectedMinor,
          expectedMinor,
          expectedMinor,
          at,
          user,
        ),
      db
        .prepare(
          "INSERT INTO billing_invoices(id,user_id,order_id,provider,status,currency,total_minor,error_code,created_at,updated_at) VALUES(?,?,?,'oblio','pending','RON',?,'avy_credit_settlement',?,?)",
        )
        .bind(crypto.randomUUID(), user, orderId, expectedMinor, at, at),
    ]);
  } catch (e) {
    if (await previous()) return c.json({ ok: true });
    if (
      /insufficient_credits|checkout_credit_|UNIQUE constraint/.test(String(e))
    )
      return c.json(
        {
          error: {
            code: "credit_payment_unavailable",
            message:
              "Verifică soldul și starea comenzii. O plată deja inițiată cu cardul trebuie finalizată în Stripe.",
          },
        },
        409,
      );
    throw e;
  }
  c.executionCtx.waitUntil(
    sendCheckoutReceipts(c.env, orderId).catch(() =>
      console.error("checkout_receipt_deferred"),
    ),
  );
  return c.json({ ok: true }, 201);
});
