import {guestDigitalOffer} from "./guestDigital";
import { Hono } from "hono";
import { z } from "zod";
import { platformRoleForUser, hasCapability } from "./authorization";
import { randomHex, sha256 } from "./security";
import type { AppBindings } from "./types";

export const checkoutOffersRouter = new Hono<AppBindings>();
const form = z
  .object({
    key: z.string().uuid(),
    email: z.string().trim().email().max(254),
    name: z.string().trim().min(2).max(160),
    title: z.string().trim().min(3).max(180),
    catalogId: z.string().min(1).max(160),
    amount: z.number().int().positive().max(99999999),
  })
  .strict();
checkoutOffersRouter.post("/api/finance/checkout-offers", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const actor = c.get("userId");
  if (
    !(await platformRoleForUser(c.env.DB, actor)) &&
    !(await hasCapability(c.env.DB, actor, "finance.write"))
  )
    return c.json({ error: { code: "forbidden" } }, 403);
  const parsed = form.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "invalid_offer" } }, 400);
  const v = parsed.data,
    db = c.env.DB,
    hash = await sha256(JSON.stringify(v));
  const prior = () =>
    db
      .prepare(
        "SELECT order_id,request_hash,guest_token FROM checkout_staff_offers WHERE issuer=? AND request_id=?",
      )
      .bind(actor, v.key)
      .first<{
        order_id: string;
        request_hash: string;
        guest_token: string | null;
      }>();
  const result = (id: string, token: string | null) =>
    c.json({
      url:
        "https://avyron.ro/checkout?order=" +
        id +
        (token ? "#offer=" + token : ""),
    });
  const old = await prior();
  if (old)
    return old.request_hash === hash
      ? result(old.order_id, old.guest_token)
      : c.json({ error: { code: "request_conflict" } }, 409);
  const buyer = await db
    .prepare(
      "SELECT id FROM users WHERE email=? COLLATE NOCASE AND email_verified=1 AND disabled_at IS NULL",
    )
    .bind(v.email)
    .first<{ id: string }>();
  if(!buyer){
    const product=await db.prepare("SELECT entity_key FROM commercial_catalog_codes WHERE id=? AND entity_type='product'").bind(v.catalogId).first<{entity_key:string}>();
    if(product && !await guestDigitalOffer(c.env,product.entity_key))return c.json({error:{code:"guest_product_unavailable"}},409);
  }
  const token = buyer ? null : randomHex(32),
    owner = buyer?.id || "guest-" + (await sha256(token!)),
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
  stmts.push(
    db
      .prepare(
        `INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,currency,status,created_at,updated_at)
  SELECT ?,?,json_array(json_object('type',entity_type,'productSlug',CASE WHEN entity_type='product' THEN entity_key END,'name',?,'sku',sku,'accountingCode',accounting_code,'unitLabel',unit_label,'quantity',1,'unitPriceCents',?,'lineTotalCents',?,'vatBasisPoints',vat_basis_points,'invoiceProvider',invoice_provider)),?,?,'RON','quoted',?,?
  FROM commercial_catalog_codes c WHERE id=? AND (entity_type='service' OR (entity_type='product' AND EXISTS(SELECT 1 FROM product_items p JOIN product_sales_profiles s ON s.slug=p.slug WHERE p.slug=c.entity_key AND p.status='live' AND s.license_approved=1))) AND active=1 AND billing_cycle='one_time' AND tax_status='verified' AND payment_status='active' AND currency='RON' AND accounting_code IS NOT NULL AND sku IS NOT NULL AND invoice_provider IS NOT NULL AND category NOT IN ('avy-credits','studio-export')`,
      )
      .bind(
        id,
        owner,
        v.title,
        v.amount,
        v.amount,
        v.amount,
        v.amount,
        at,
        at,
        v.catalogId,
      ),
    db
      .prepare("INSERT INTO checkout_staff_offers VALUES(?,?,?,?,?)")
      .bind(id, actor, v.key, hash, token),
    db
      .prepare(
        "INSERT INTO audit_log(user_id,action,meta_json,created_at) VALUES(?,'checkout_offer_created',?,?)",
      )
      .bind(actor, JSON.stringify({ orderId: id, amountMinor: v.amount }), at),
  );
  try {
    await db.batch(stmts);
  } catch (error) {
    const concurrent = await prior();
    if (concurrent?.request_hash === hash)
      return result(concurrent.order_id, concurrent.guest_token);
    if (String(error).includes("FOREIGN KEY"))
      return c.json({ error: { code: "unavailable_catalog_service" } }, 409);
    throw error;
  }
  return result(id, token);
});
