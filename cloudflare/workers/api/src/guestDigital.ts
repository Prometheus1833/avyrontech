import { menuLimits } from "../../../../src/shared/menuComposition";
import { cardBackgroundLimit } from "../../../../src/shared/cardTemplates";
import { studioInDevelopment } from "../../../../src/features/avyStudio/registry";
import { bodyLimit } from "hono/body-limit";
import { zipSync, strToU8 } from "fflate";
import { guestWhatsAppEnabled, sendGuestWhatsApp } from "./guestWhatsApp";
import { guestReceipt } from "./guestReceipt";
import { Hono } from "hono";
import { z } from "zod";
import type { Env, AppBindings } from "./types";
import { checkStripeAccount } from "./stripeAccount";
import { checkRateLimit } from "./antispam";
import { getScannedObject } from "./malware";
import { generateDigitalFile, validFields } from "../../../../src/shared/digitalExportFiles";
import {
  isStudioExport,
  studioExports,
} from "../../../../src/shared/digitalExports";

const api = "/api/public/digital",
  day = 86400000;
export const guestDigitalRouter = new Hono<AppBindings>();
export type GuestOrder = {
  id: string;
  request_hash: string;
  item_key: string;
  product_name: string;
  sku: string;
  amount: number;
  lang: "en" | "ro";
  file_key: string | null;
  fields_json: string;
  stripe_session: string | null;
  checkout_url: string | null;
  paid_at: number | null;
  email: string | null;
  created_at: number;
  license_terms: string;
  revoked_at: number | null;
  assisted: number;
  ready_at: number | null;
};
const enabled = (env: Env) =>
  Boolean(
    env.GUEST_DELIVERY_SECRET &&
      env.GUEST_DELIVERY_SECRET.length >= 32 &&
      env.STRIPE_SECRET_KEY &&
      env.STRIPE_WEBHOOK_SECRET &&
      env.STRIPE_ACCOUNT_ID &&
      env.RESEND_API_KEY,
  );
const itemId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,89}$/);
const input = z
  .object({
    key: z.string().uuid(),
    item: itemId,
    amount: z.number().int().positive(),
    lang: z.enum(["ro", "en"]),
    fields: z.record(z.string().max(30), z.string().max(cardBackgroundLimit)).refine(fields => Object.entries(fields).every(([key, value]) => key === "artwork" || value.length <= (key === "menuComposition" ? menuLimits.bytes : 4000))),
    terms: z.literal(true),
    revision:z.string().regex(/^[a-f0-9]{64}$/),
    whatsapp: z
      .object({
        phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
        consent: z.literal(true),
      })
      .strict()
      .optional(),
  })
  .strict();
type Offer = {
  assisted: number;
  name: string;
  amount: number;
  sku: string;
  accounting_code: string;
  vat_basis_points: number;
  file_key: string | null;
  license_terms: string;
};
import {stripeCheckoutOpen} from "./checkoutOperations";
export async function guestDigitalOffer(env: Env, key: string): Promise<Offer | null> {
  if (env.GUEST_DIGITAL_SALES_ENABLED !== "true" || !enabled(env)) return null;
  const approved =
    "c.active=1 AND c.tax_status='verified' AND c.payment_status='active' AND c.price_model='fixed' AND c.billing_cycle='one_time' AND c.currency='RON' AND c.base_price_minor>0 AND c.invoice_provider='manual' AND c.sku IS NOT NULL AND c.accounting_code IS NOT NULL AND coalesce(c.preferred_payment_provider,'stripe')='stripe'";
  // Past receipts use their stored order. Visibility applies only to new offers and purchases.
  const studioService = key.startsWith("service-studio-assisted-") ? key.slice("service-studio-assisted-".length) : key;
  if (studioInDevelopment.has(studioService)) return null;
  if (isStudioExport(key))
    return env.DB.prepare(
      `SELECT 0 assisted,c.display_name name,c.base_price_minor amount,c.sku,c.accounting_code,c.vat_basis_points,NULL file_key,'' license_terms FROM commercial_catalog_codes c WHERE c.entity_type='service' AND c.entity_key=? AND ${approved}`,
    )
      .bind("export-" + key)
      .first<Offer>();
  if (key.startsWith("service-"))
    return env.DB.prepare(
      `SELECT 1 assisted,c.display_name name,c.base_price_minor amount,c.sku,c.accounting_code,c.vat_basis_points,NULL file_key,'' license_terms FROM commercial_catalog_codes c WHERE c.entity_type='service' AND c.category NOT IN ('studio-export','studio-plan','maintenance','commercial-package') AND c.entity_key=? AND ${approved}`,
    )
      .bind(key.slice(8))
      .first<Offer>();
  return env.DB.prepare(
    `SELECT (s.delivery_mode='assisted') assisted,p.name_ro name,c.base_price_minor amount,c.sku,c.accounting_code,c.vat_basis_points,CASE WHEN s.delivery_mode='download' THEN v.r2_key END file_key,s.license_terms
    FROM product_items p JOIN commercial_catalog_codes c ON c.entity_type='product' AND c.entity_key=p.slug JOIN product_sales_profiles s ON s.slug=p.slug
    LEFT JOIN product_versions v ON v.id=(SELECT id FROM product_versions WHERE slug=p.slug ORDER BY created_at DESC,id DESC LIMIT 1)
    WHERE p.slug=? AND p.status='live' AND p.price_ron_cents=c.base_price_minor AND s.license_approved=1 AND ${approved}
      AND (s.delivery_mode='assisted' OR (s.delivery_mode='download' AND EXISTS(SELECT 1 FROM malware_object_verdicts m JOIN malware_scan_jobs scan ON scan.id=m.scan_id AND scan.status='clean' WHERE m.bucket='FILES' AND m.object_key=v.r2_key)))`,
  )
    .bind(key)
    .first<Offer>();
}
const enc = new TextEncoder();
const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
async function offerRevision(o:Offer){return hex(await crypto.subtle.digest("SHA-256",enc.encode(JSON.stringify([o.sku,o.name,o.amount,o.accounting_code,o.vat_basis_points,o.license_terms,o.file_key,o.assisted]))))}
async function signingKey(env: Env) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(env.GUEST_DELIVERY_SECRET!),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
async function tokenFor(env: Env, id: string) {
  return (
    id +
    "." +
    hex(
      await crypto.subtle.sign(
        "HMAC",
        await signingKey(env),
        enc.encode("guest:" + id),
      ),
    )
  );
}
const deliveryLink = (lang: string, token: string) =>
  "https://api.avyron.ro/api/public/digital/receipt?lang=" +
  (lang === "en" ? "en" : "ro") +
  "#" +
  token;
guestDigitalRouter.use(api + "/*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  c.header("Referrer-Policy", "no-referrer");
  await next();
});
guestDigitalRouter.get(api + "/offers/:item", async (c) => {
  const id = c.req.param("item") ?? "";
  if (!itemId.safeParse(id).success) return c.json({ offer: null });
  const o = await guestDigitalOffer(c.env, id);
  return c.json({
    offer: o
      ? {
          name: o.name,
          sku: o.sku,
          amount: o.amount,
          terms: o.license_terms,revision:await offerRevision(o),
          assisted: !!o.assisted,
          whatsapp: guestWhatsAppEnabled(c.env),
          formats: isStudioExport(id) ? studioExports[id].formats : ["zip"],
        }
      : null,
  });
});
guestDigitalRouter.use(api + "/checkout", bodyLimit({ maxSize: 32768 }));
guestDigitalRouter.use(api + "/delivery", bodyLimit({ maxSize: 2048 }));
guestDigitalRouter.post(api + "/checkout", async (c) => {
  if (!await stripeCheckoutOpen(c.env)) return c.json({error:"stripe_checkout_paused"}, 409);
  if (!enabled(c.env)) return c.json({ error: "unavailable" }, 503);
  const form = input.safeParse(await c.req.json().catch(() => null));
  if (!form.success) return c.json({ error: "invalid" }, 400);
  const v = form.data,
    db = c.env.DB;
  const limit = await checkRateLimit(db, [
    {
      key:
        "guest-export:" + String(c.req.header("CF-Connecting-IP") || "unknown"),
      limit: 12,
      windowSec: 600,
    },
  ]);
  if (!limit.ok) return c.json({ error: "slow_down" }, 429);
  const hash = hex(
    await crypto.subtle.digest(
      "SHA-256",
      enc.encode(
        JSON.stringify([
          v.item,v.revision,
          v.amount,
          v.whatsapp?.phone ?? null,
          v.lang,
          Object.entries(v.fields).sort(),
        ]),
      ),
    ),
  );
  if (v.whatsapp && !guestWhatsAppEnabled(c.env))
    return c.json({ error: "channel_unavailable" }, 409);
  const o = await guestDigitalOffer(c.env, v.item);
  if (!o || o.amount !== v.amount || (await offerRevision(o))!==v.revision)
    return c.json({ error: "offer_changed" }, 409);
  const valid = isStudioExport(v.item)
    ? validFields(v.item, v.fields)
    : o.assisted
      ? Object.keys(v.fields).length === 1 &&
        !!v.fields.brief?.trim() &&
        v.fields.brief.length <= 2000
      : Object.keys(v.fields).length === 0;
  if (!valid) return c.json({ error: "fields" }, 400);
  if (o.file_key) {
    const file = await getScannedObject(c.env, "FILES", o.file_key);
    if (!file) return c.json({ error: "file_unavailable" }, 409);
    await file.body.cancel();
  }
  const identity = await checkStripeAccount(c.env);
  if (!identity.ok || !identity.chargesEnabled)
    return c.json({ error: "payment_unavailable" }, 503);
  await db
    .prepare(
      "INSERT INTO guest_digital_orders(id,request_hash,item_key,product_name,sku,amount,lang,fields_json,file_key,license_terms,created_at,invoice_provider,accounting_code,vat_basis_points,assisted,whatsapp,whatsapp_opted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'manual',?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
    )
    .bind(
      v.key,
      hash,
      v.item,
      o.name,
      o.sku,
      o.amount,
      v.lang,
      JSON.stringify(v.fields),
      o.file_key,
      o.license_terms,
      Date.now(),
      o.accounting_code,
      o.vat_basis_points,
      o.assisted,
      v.whatsapp?.phone ?? null,
      v.whatsapp ? Date.now() : null,
    )
    .run();
  const row = await db
    .prepare("SELECT * FROM guest_digital_orders WHERE id=?")
    .bind(v.key)
    .first<GuestOrder>();
  if (
    !row ||
    row.request_hash !== hash ||
    row.paid_at ||
    Date.now() - row.created_at > day - 60000
  )
    return c.json({ error: "start_again" }, 409);
  if (row.checkout_url) return c.json({ url: row.checkout_url });
  const link = deliveryLink(row.lang, await tokenFor(c.env, row.id));
  const params = new URLSearchParams({
    mode: "payment",
    locale: v.lang,
    "payment_method_types[0]": "card",
    "line_items[0][price_data][currency]": "ron",
    "line_items[0][price_data][unit_amount]": String(row.amount),
    "line_items[0][price_data][product_data][name]": row.product_name,
    "line_items[0][quantity]": "1",
    client_reference_id: row.id,
    "metadata[avy_guest]": row.id,
    "payment_intent_data[metadata][avy_guest]": row.id,
    billing_address_collection: "required",
    "tax_id_collection[enabled]": "true",
    success_url: link,
    cancel_url: link.replace("#", "&cancel=1#"),
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: "Bearer " + c.env.STRIPE_SECRET_KEY,
      "Idempotency-Key": "avy-guest-" + row.id,
    },
    body: params,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return c.json({ error: "payment_unavailable" }, 503);
  const session = (await response.json()) as { id: string; url: string };
  if (
    !session.id?.startsWith("cs_") ||
    !session.url?.startsWith("https://checkout.stripe.com/")
  )
    return c.json({ error: "payment_unavailable" }, 502);
  await db
    .prepare(
      "UPDATE guest_digital_orders SET stripe_session=?,checkout_url=? WHERE id=? AND (stripe_session IS NULL OR stripe_session=?)",
    )
    .bind(session.id, session.url, row.id, session.id)
    .run();
  return c.json({ url: session.url });
});

type StripeSession = {
  id?: string;
  mode?: string;
  payment_status?: string;
  currency?: string;
  amount_total?: number;
  client_reference_id?: string;
  payment_intent?: string;
  metadata?: { avy_guest?: string };
  customer_details?: {
    email?: string;
    name?: string;
    address?: unknown;
    tax_ids?: unknown;
  };
};
export async function settleGuest(env: Env, s: StripeSession) {
  const id = s.metadata?.avy_guest;
  const row = await env.DB.prepare(
    "SELECT * FROM guest_digital_orders WHERE id=?",
  )
    .bind(id ?? "")
    .first<GuestOrder>();
  if (
    !row ||
    row.stripe_session !== s.id ||
    s.client_reference_id !== row.id ||
    s.mode !== "payment" ||
    s.payment_status !== "paid" ||
    s.currency !== "ron" ||
    s.amount_total !== row.amount ||
    !s.payment_intent?.startsWith("pi_") ||
    !z.string().email().safeParse(s.customer_details?.email).success
  )
    throw Error("guest_payment_unmatched");
  if (row.paid_at) return;
  const at = Date.now();
  const exports: D1PreparedStatement[] = [];
  if (isStudioExport(row.item_key)) {
    const fields = JSON.parse(row.fields_json);
    for (const format of studioExports[row.item_key].formats) {
      const file = generateDigitalFile(
        row.item_key,
        format,
        fields,
        row.id,
        at,
        row.lang,
      );
      exports.push(
        env.DB.prepare(
          "INSERT INTO guest_digital_exports(order_id,format,mime,content) VALUES(?,?,?,?) ON CONFLICT(order_id,format) DO NOTHING",
        ).bind(row.id, format, file.type, file.content),
      );
    }
  }
  await env.DB.batch([
    ...exports,
    env.DB.prepare(
      "UPDATE guest_digital_orders SET paid_at=?,ready_at=CASE WHEN assisted=0 THEN ? END,email=?,billing_json=?,checkout_url=NULL WHERE id=? AND paid_at IS NULL",
    ).bind(
      at,
      at,
      s.customer_details!.email!,
      JSON.stringify(s.customer_details),
      row.id,
    ),
    env.DB.prepare(
      "INSERT INTO financial_revenues(id,revenue_type,service_name,status,currency,gross_amount_minor,amount_ron_minor,payment_date,payment_processor,payment_method,stripe_reference,notes,source,created_at,updated_at) VALUES(?,'digital_products',?,'paid','RON',?,?,?,'stripe','card',?,?,'system_generated',?,?) ON CONFLICT(id) DO NOTHING",
    ).bind(
      "guest-" + row.id,
      row.product_name,
      row.amount,
      row.amount,
      at,
      s.payment_intent,
      "Comandă fără cont " + row.id + " · facturare manuală",
      at,
      at,
    ),
    env.DB.prepare(
      "INSERT INTO guest_digital_mail(order_id,next_at,stage) VALUES(?,?,?) ON CONFLICT(order_id,stage) DO NOTHING",
    ).bind(row.id, at, row.assisted ? "received" : "ready"),
    env.DB.prepare("INSERT OR IGNORE INTO guest_digital_mail(order_id,next_at,stage) VALUES(?,?,'team')").bind(row.id,at),
  ]);
}

const access = z
  .object({
    token: z.string().regex(/^[0-9a-f-]{36}\.[0-9a-f]{64}$/),
    format: z.string().max(8).optional(),
  })
  .strict();
guestDigitalRouter.post(api + "/delivery", async (c) => {
  const parsed = access.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success || !c.env.GUEST_DELIVERY_SECRET)
    return c.json({ error: "invalid" }, 403);
  const [id, mac] = parsed.data.token.split(".");
  const valid = await crypto.subtle.verify(
    "HMAC",
    await signingKey(c.env),
    Uint8Array.from(mac.match(/../g)!, (x) => parseInt(x, 16)),
    enc.encode("guest:" + id),
  );
  if (!valid) return c.json({ error: "invalid" }, 403);
  const row = await c.env.DB.prepare(
    "SELECT * FROM guest_digital_orders WHERE id=?",
  )
    .bind(id)
    .first<GuestOrder>();
  if (
    !row ||
    row.revoked_at ||
    ((row.ready_at !== null || !row.paid_at) &&
      Date.now() - (row.ready_at ?? row.created_at) > 30 * day)
  )
    return c.json({ error: "expired" }, 410);
  if (!row.paid_at)
    return c.json({ state: "awaiting_payment", resume: row.checkout_url }, 202);
  if (row.assisted && !row.ready_at)
    return c.json({ state: "in_progress", name: row.product_name });
  const generated = await c.env.DB.prepare(
    "SELECT format FROM guest_digital_exports WHERE order_id=? ORDER BY format",
  )
    .bind(id)
    .all<{ format: string }>();
  const formats = generated.results.length
    ? generated.results.map((f) => f.format)
    : ["zip"];
  if (!parsed.data.format)
    return c.json({
      state: "ready",
      name: row.product_name,
      formats,
      terms: row.license_terms,
    });
  const fmt = parsed.data.format;
  if (!(formats as readonly string[]).includes(fmt))
    return c.json({ error: "format" }, 400);
  const headers = {
    "Content-Disposition":
      'attachment; filename="' + row.item_key + "." + fmt + '"',
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'",
    "Cache-Control": "private, no-store",
  };
  if (generated.results.length) {
    const file = await c.env.DB.prepare(
      "SELECT content,mime FROM guest_digital_exports WHERE order_id=? AND format=?",
    )
      .bind(id, fmt)
      .first<{ content: string; mime: string }>();
    if (!file) return c.json({ error: "file_unavailable" }, 503);
    return new Response(file.content, {
      headers: { ...headers, "Content-Type": file.mime + "; charset=utf-8" },
    });
  }
  const file = row.file_key
    ? await getScannedObject(c.env, "FILES", row.file_key)
    : null;
  return file
    ? new Response(file.body, {
        headers: { ...headers, "Content-Type": "application/zip" },
      })
    : c.json({ error: "file_unavailable" }, 503);
});

export async function refundGuest(
  env: Env,
  charge: {
    metadata?: { avy_guest?: string };
    payment_intent?: string;
    amount_refunded?: number;
    refunded?: boolean;
    currency?: string;
  },
) {
  const id = charge.metadata?.avy_guest;
  if (!id || !charge.refunded) return;
  const at = Date.now();
  // A refund webhook can arrive before checkout.session.completed. Retry until the receipt exists.
  const revenue = await env.DB.prepare(
    "SELECT gross_amount_minor FROM financial_revenues WHERE id=? AND stripe_reference=? AND currency=?",
  )
    .bind(
      "guest-" + id,
      charge.payment_intent ?? "",
      (charge.currency ?? "").toUpperCase(),
    )
    .first<{ gross_amount_minor: number }>();
  if (!revenue || revenue.gross_amount_minor !== charge.amount_refunded)
    throw Error("guest_refund_unmatched");
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE guest_digital_orders SET revoked_at=coalesce(revoked_at,?) WHERE id=?",
    ).bind(at, id),
    env.DB.prepare(
      "UPDATE financial_revenues SET status='refunded',updated_at=? WHERE id=?",
    ).bind(at, "guest-" + id),
    env.DB.prepare(
      "UPDATE guest_digital_mail SET state='cancelled' WHERE order_id=? AND stage IN ('ready','received') AND state='queued'",
    ).bind(id),
    env.DB.prepare(
      "INSERT INTO guest_digital_mail(order_id,stage,next_at) VALUES(?,'refund',?) ON CONFLICT(order_id,stage) DO NOTHING",
    ).bind(id, at),
  ]);
}

export async function sendGuestMail(env: Env, onlyId?: string) {
  await Promise.all([
    deliverGuestEmail(env, onlyId),
    sendGuestWhatsApp(
      env,
      async (lang, id) => deliveryLink(lang, await tokenFor(env, id)),
      onlyId,
    ),
  ]);
}
async function deliverGuestEmail(env: Env, onlyId?: string) {
  if (!enabled(env)) return;
  const now = Date.now(),
    db = env.DB;
  const { results } = await db
    .prepare(
      "SELECT o.*,m.stage,m.first_attempt FROM guest_digital_mail m JOIN guest_digital_orders o ON o.id=m.order_id WHERE m.state='queued' AND m.next_at<=? AND (? IS NULL OR m.order_id=?) AND (m.stage='refund' OR o.revoked_at IS NULL) ORDER BY m.next_at,(m.stage='team') LIMIT 4",
    )
    .bind(now, onlyId ?? null, onlyId ?? null)
    .all<GuestOrder & { stage: string; first_attempt: number | null }>();
  for (const o of results) {
    const lease = now + 120000;
    if (o.first_attempt && now - o.first_attempt >= 23 * 3600000) {
      await db
        .prepare(
          "UPDATE guest_digital_mail SET state='review',last_error='provider_confirmation_required' WHERE order_id=? AND stage=? AND state='queued'",
        )
        .bind(o.id, o.stage)
        .run();
      continue;
    }
    if (o.stage === "ready" && o.ready_at && o.ready_at <= now - 30 * 86400000) {
      await db.prepare("UPDATE guest_digital_mail SET state='review',last_error='delivery_link_expired' WHERE order_id=? AND stage='ready' AND state='queued'").bind(o.id).run();
      continue;
    }
    if (o.stage === "ready" && o.file_key) {
      const file = await getScannedObject(env, "FILES", o.file_key);
      if (!file) {
        await db
          .prepare(
            "UPDATE guest_digital_mail SET next_at=?,last_error='file_unavailable' WHERE order_id=? AND stage='ready'",
          )
          .bind(now + 900000, o.id)
          .run();
        continue;
      }
      await file.body.cancel();
    }
    const dayStart = Date.UTC(
        new Date(now).getUTCFullYear(),
        new Date(now).getUTCMonth(),
        new Date(now).getUTCDate(),
      ),
      monthStart = Date.UTC(
        new Date(now).getUTCFullYear(),
        new Date(now).getUTCMonth(),
        1,
      );
    const [, reserve] = await db.batch([
      db
        .prepare(
          "UPDATE guest_digital_mail SET next_at=? WHERE order_id=? AND stage=? AND state='queued' AND next_at<=?",
        )
        .bind(lease, o.id, o.stage, now),
      db
        .prepare(
          "INSERT INTO guest_digital_mail_attempts(stamp) SELECT ? WHERE changes()=1 AND (SELECT count(*) FROM guest_digital_mail_attempts WHERE stamp>=?)<100 AND (SELECT count(*) FROM guest_digital_mail_attempts WHERE stamp>=?)<3000",
        )
        .bind(now, dayStart, monthStart),
    ]);
    if (!reserve.meta.changes) continue;
    await db
      .prepare(
        "UPDATE guest_digital_mail SET first_attempt=coalesce(first_attempt,?) WHERE order_id=? AND stage=?",
      )
      .bind(now, o.id, o.stage)
      .run();
    const en = o.lang === "en",
      refund = o.stage === "refund",
      price = new Intl.NumberFormat(en ? "en-IE" : "ro-RO", {
        style: "currency",
        currency: "RON",
      }).format(o.amount / 100);
    const received = o.stage === "received";
    const team=o.stage==="team";
    const subject = team ? "AVYRON Studio · Plată confirmată · "+price : received
      ? (en ? "Order received · " : "Comandă primită · ") + o.product_name
      : (refund
          ? en
            ? "Refund confirmed"
            : "Rambursare confirmată"
          : en
            ? "Payment confirmed · files ready"
            : "Plată confirmată · fișiere disponibile") +
        " — " +
        o.product_name;
    const artifacts =
      o.stage === "ready"
        ? (
            await db
              .prepare(
                "SELECT format,content FROM guest_digital_exports WHERE order_id=? ORDER BY format",
              )
              .bind(o.id)
              .all<{ format: string; content: string }>()
          ).results
        : [];
    const formats = artifacts.length
      ? artifacts.map((f) => f.format.toUpperCase()).join(", ")
      : "ZIP";
    const link = deliveryLink(o.lang, await tokenFor(env, o.id));
    const text = team ? "Plată confirmată pentru "+o.product_name+". Total "+price+". Beneficiar "+o.email+"." : received
      ? en
        ? `We received ${price} for ${o.product_name}. Our team has your brief. We will email you the files when ready. Order status: ${link}`
        : `Am primit plata de ${price} pentru ${o.product_name}. Echipa are brief-ul tău. Vei primi fișierele prin e-mail când sunt gata. Starea comenzii: ${link}`
      : refund
        ? en
          ? `The full refund of ${price} for ${o.product_name} was confirmed. Download access has ended.`
          : `Rambursarea integrală de ${price} pentru ${o.product_name} a fost confirmată. Accesul la descărcare s-a încheiat.`
        : en
          ? `We received ${price} for ${o.product_name}. Download your files (${formats}) using this private link within 30 days of delivery:\n${link}`
          : `Am primit plata de ${price} pentru ${o.product_name}. Descarcă fișierele (${formats}) folosind acest link privat în 30 de zile de la livrare:\n${link}`;
    const attachments = [];
    if (artifacts.length) {
      const files: Record<string, Uint8Array> = {};
      for (const file of artifacts)
        files[o.item_key + "." + file.format] = strToU8(file.content);
      const zip = zipSync(files, { level: 0, mtime: new Date(o.paid_at!) });
      attachments.push({
        filename: o.item_key + ".zip",
        content: btoa(Array.from(zip, (b) => String.fromCharCode(b)).join("")),
      });
    }
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": "guest/" + o.id + "/" + o.stage,
        },
        body: JSON.stringify({
          from: "AVYRON <contact@avyron.ro>",
          reply_to: "contact@avyron.ro",
          to: [team ? env.LEAD_TO || "avyrontech@gmail.com" : o.email],
          subject,
          text:
            text +
            (attachments.length
              ? en
                ? "\nYour generated files are also attached as a ZIP archive."
                : "\nFișierele generate sunt și în arhiva ZIP atașată."
              : "") +
            "\n\n" +
            (en ? "Order" : "Comanda") +
            " " +
            o.id +
            "\ncontact@avyron.ro",
          ...(attachments.length ? { attachments } : {}),
          tags: [{ name: "purpose", value: "guest_delivery" }, {name:"order_id",value:o.id}, {name:"stage",value:o.stage}],
        }),
        signal: AbortSignal.timeout(10000),
      });
      const body = (await response.json()) as { id?: string; name?: string };
      if (response.ok && body.id) {
        await db
          .prepare(
            "UPDATE guest_digital_mail SET state=CASE WHEN state='queued' THEN 'accepted' ELSE state END,provider_id=?,last_error=NULL WHERE order_id=? AND stage=?",
          )
          .bind(body.id, o.id, o.stage)
          .run();
        continue;
      }
      const retry = response.status === 429 || response.status >= 500;
      await db
        .prepare(
          "UPDATE guest_digital_mail SET state=?,next_at=?,last_error=?,first_attempt=CASE WHEN ?=429 THEN NULL ELSE first_attempt END WHERE order_id=? AND stage=?",
        )
        .bind(
          retry ? "queued" : "review",
          Date.now() +
            Math.max(
              900000,
              (Number(response.headers.get("retry-after")) || 0) * 1000,
            ),
          String(response.status),
          response.status,
          o.id,
          o.stage,
        )
        .run();
    } catch {
      await db
        .prepare(
          "UPDATE guest_digital_mail SET last_error='provider_unconfirmed' WHERE order_id=? AND stage=?",
        )
        .bind(o.id, o.stage)
        .run();
    }
  }
  if (!onlyId)
    await db.batch([
      db
        .prepare(
          "DELETE FROM guest_digital_exports WHERE order_id IN (SELECT id FROM guest_digital_orders WHERE ready_at<?)",
        )
        .bind(now - 31 * day),
      db
        .prepare(
          "DELETE FROM guest_digital_orders WHERE paid_at IS NULL AND created_at<?",
        )
        .bind(now - 7 * day),
      db
        .prepare("DELETE FROM guest_digital_mail_attempts WHERE stamp<?")
        .bind(now - 32 * day),
      db
        .prepare(
          "UPDATE guest_digital_orders SET fields_json='{}' WHERE ready_at<? AND fields_json!='{}'",
        )
        .bind(now - 31 * day),
    ]);
}

guestDigitalRouter.get(api + "/receipt", (c) => {
  const nonce = crypto.randomUUID();
  return new Response(guestReceipt(c.req.query("lang") === "en", nonce), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
});
