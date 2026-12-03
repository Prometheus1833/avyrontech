import { canQuoteOneTime } from "../../../../src/data/serviceCommercialSources";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { guestDigitalOffer } from "./guestDigital";
import { platformRoleForUser, hasCapability } from "./authorization";
import { randomHex, sha256 } from "./security";
import type { AppBindings } from "./types";

export const checkoutOffersRouter = new Hono<AppBindings>();
const identity = {
  key: z.string().uuid(),
  email: z.string().trim().email().max(254),
  name: z.string().trim().min(2).max(160),
};
const line = z
  .object({
    catalogId: z.string().min(1).max(160),
    amount: z.number().int().positive().max(99999999),
  })
  .strict();
const legacy = z
  .object({
    ...identity,
    title: z.string().trim().min(3).max(180),
    ...line.shape,
  })
  .strict();
const offer = z
  .object({
    ...identity,
    lines: z.array(line).min(1).max(20),
    discountPercent: z.number().int().min(0).max(99),
  })
  .strict();
type Article = {
  id: string;
  sku: string;
  display_name: string;
  entity_type: string;
  entity_key: string;
  accounting_code: string | null;
  unit_label: string;
  vat_basis_points: number;
  invoice_provider: string | null;
  billing_cycle: string;
  payment_status: string;
  tax_status: string;
  updated_at: number;
};
type Saved = {
  requires_manual_quote: number;
  order_id: string;
  request_hash: string;
  guest_token: string | null;
};
function access(id: string, token: string | null, readyForPayment: boolean) {
  const part = (token ?? id).replaceAll("-", "").slice(0, 24).toUpperCase();
  return {
    readyForPayment,
    code: "AVY-" + part.match(/.{4}/g)!.join("-"),
    url:
      "https://avyron.ro/checkout?order=" +
      id +
      (token ? "#offer=" + token : ""),
  };
}

// Mounted inside the rate-limited guest checkout middleware. Account orders still require their owner's session.
export async function resolveOfferCode(c: Context<AppBindings>) {
  const body = await c.req.json().catch(() => null);
  const code =
    typeof body?.code === "string"
      ? body.code.trim().replace(/[-\s]/g, "").toLowerCase()
      : "";
  if (!/^avy[0-9a-f]{24}$/.test(code))
    return c.json({ error: { code: "invalid_offer_code" } }, 400);
  const row = await c.env.DB.prepare(
    "SELECT order_id,guest_token FROM checkout_staff_offers WHERE substr(replace(coalesce(guest_token,order_id),'-',''),1,24)=?",
  )
    .bind(code.slice(3))
    .first<Pick<Saved, "order_id" | "guest_token">>();
  if (!row) return c.json({ error: { code: "offer_not_found" } }, 404);
  return c.json({ orderId: row.order_id, token: row.guest_token });
}
checkoutOffersRouter.post("/api/finance/checkout-offers", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const actor = c.get("userId"),
    db = c.env.DB;
  if (
    !(await platformRoleForUser(db, actor)) &&
    !(await hasCapability(db, actor, "finance.write"))
  )
    return c.json({ error: { code: "forbidden" } }, 403);
  const parsed = z
    .union([legacy, offer])
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "invalid_offer" } }, 400);
  const v = parsed.data,
    hash = await sha256(JSON.stringify(v));
  const prior = () =>
    db
      .prepare(
        "SELECT f.order_id,f.request_hash,f.guest_token,o.requires_manual_quote FROM checkout_staff_offers f JOIN commerce_orders o ON o.id=f.order_id WHERE f.issuer=? AND f.request_id=?",
      )
      .bind(actor, v.key)
      .first<Saved>();
  const replay = (row: Saved) =>
    row.request_hash === hash
      ? c.json(
          access(row.order_id, row.guest_token, !row.requires_manual_quote),
        )
      : c.json({ error: { code: "request_conflict" } }, 409);
  const old = await prior();
  if (old) return replay(old);
  const input = "lines" in v ? v.lines : [v],
    ids = input.map((i) => i.catalogId);
  if (new Set(ids).size !== ids.length)
    return c.json({ error: { code: "duplicate_article" } }, 400);
  const placeholders = ids.map(() => "?").join(",");
  const rows = await db
    .prepare(
      `SELECT c.* FROM commercial_catalog_codes c WHERE id IN (${placeholders})
    AND active=1 AND sku IS NOT NULL AND currency='RON' AND billing_cycle IN ('one_time','unreviewed')
    AND category NOT IN ('avy-credits','studio-export')
    AND (entity_type='service' OR (entity_type='product' AND EXISTS (SELECT 1 FROM product_items p
    JOIN product_sales_profiles s ON s.slug=p.slug WHERE p.slug=c.entity_key AND p.status='live' AND s.license_approved=1)))`,
    )
    .bind(...ids)
    .all<Article>();
  if (
    rows.results.length !== ids.length ||
    !rows.results.every(canQuoteOneTime)
  )
    return c.json({ error: { code: "unavailable_catalog_service" } }, 409);
  const articles = new Map(rows.results.map((r) => [r.id, r]));
  const payable = rows.results.every(
    (r) =>
      r.billing_cycle === "one_time" &&
      r.tax_status === "verified" &&
      r.payment_status === "active" &&
      r.accounting_code &&
      r.invoice_provider,
  );
  if (!payable && !("lines" in v))
    return c.json({ error: { code: "unavailable_catalog_service" } }, 409);
  const buyer = await db
    .prepare(
      "SELECT id FROM users WHERE email=? COLLATE NOCASE AND email_verified=1 AND disabled_at IS NULL",
    )
    .bind(v.email)
    .first<{ id: string }>();
  if (!buyer)
    for (const r of rows.results) {
      if (
        r.entity_type === "product" &&
        !(await guestDigitalOffer(c.env, r.entity_key))
      )
        return c.json({ error: { code: "guest_product_unavailable" } }, 409);
    }
  const lines = input.map((i) => {
    const r = articles.get(i.catalogId)!;
    return {
      type: r.entity_type,
      productSlug: r.entity_type === "product" ? r.entity_key : null,
      name: "title" in v ? v.title : r.display_name,
      sku: r.sku,
      accountingCode: r.accounting_code,
      unitLabel: r.unit_label,
      quantity: 1,
      unitPriceCents: i.amount,
      lineTotalCents: i.amount,
      vatBasisPoints: r.vat_basis_points,
      invoiceProvider: r.invoice_provider,
    };
  });
  const subtotal = input.reduce((sum, i) => sum + i.amount, 0),
    percent = "discountPercent" in v ? v.discountPercent : 0;
  const discount = Math.round((subtotal * percent) / 100),
    total = subtotal - discount;
  if (total < 1 || subtotal > 99999999)
    return c.json({ error: { code: "invalid_offer_total" } }, 400);
  const token = buyer ? null : randomHex(32),
    owner = buyer?.id ?? "guest-" + (await sha256(token!)),
    id = crypto.randomUUID(),
    at = Date.now();
  const stmts = [];
  if (!buyer)
    stmts.push(
      db
        .prepare(
          "INSERT INTO users(id,email,password_hash,display_name,created_at,updated_at,disabled_at) VALUES(?,?,'!',?,?,?,?)",
        )
        .bind(owner, owner + "@checkout.invalid", v.name, at, at, at),
      db
        .prepare(
          "INSERT INTO billing_profiles(user_id,legal_name,invoice_email,created_at,updated_at) VALUES(?,?,?,?,?)",
        )
        .bind(owner, v.name, v.email, at, at),
    );
  // A concurrent catalog edit invalidates this snapshot. The offer FK rolls back the entire batch.
  const snapshot = JSON.stringify(
    rows.results.map((r) => ({ id: r.id, at: r.updated_at })),
  );
  stmts.push(
    db
      .prepare(
        `INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,discount_percent,discount_base_cents,discount_cents,total_cents,currency,status,requires_manual_quote,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,'RON','quoted',?,?,? WHERE (SELECT COUNT(*) FROM commercial_catalog_codes c
    JOIN json_each(?) j ON c.id=json_extract(j.value,'$.id') AND c.updated_at=json_extract(j.value,'$.at')
    WHERE c.entity_type='service' OR EXISTS (SELECT 1 FROM product_items p JOIN product_sales_profiles s ON s.slug=p.slug
    WHERE p.slug=c.entity_key AND p.status='live' AND s.license_approved=1))=?`,
      )
      .bind(
        id,
        owner,
        JSON.stringify(lines),
        subtotal,
        percent,
        subtotal,
        discount,
        total,
        Number(!payable),
        at,
        at,
        snapshot,
        lines.length,
      ),
    db
      .prepare(
        "INSERT INTO checkout_staff_offers(order_id,issuer,request_id,request_hash,guest_token) VALUES(?,?,?,?,?)",
      )
      .bind(id, actor, v.key, hash, token),
    db
      .prepare(
        "INSERT INTO audit_log(user_id,action,meta_json,created_at) VALUES(?,'checkout_offer_created',?,?)",
      )
      .bind(
        actor,
        JSON.stringify({
          orderId: id,
          amountMinor: total,
          discountMinor: discount,
          articles: lines.length,
        }),
        at,
      ),
  );
  try {
    await db.batch(stmts);
  } catch (error) {
    const concurrent = await prior();
    if (concurrent) return replay(concurrent);
    if (String(error).includes("FOREIGN KEY"))
      return c.json({ error: { code: "unavailable_catalog_service" } }, 409);
    throw error;
  }
  return c.json(access(id, token, payable));
});
