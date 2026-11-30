import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings } from "./types";
import { platformRoleForUser } from "./authorization";

export const avyCreditsRouter = new Hono<AppBindings>();
const root = "/api/commerce/avy-credits",
  admin = "/api/finance/avy-credits";
const packFields = "catalog_id,units,display_name,base_price_minor,ready";
const ruleFields =
  "channel,enabled,eligible_pack,sponsor_units,buyer_units,min_minor,sponsor_limit,revision";
const purchase = z
  .object({
    pack: z.string().max(80),
    units: z.number().int().positive(),
    price: z.number().int().positive(),
    code: z.string().trim().max(80).default(""),
    key: z.string().uuid(),
  })
  .strict();
const bounded = z.number().int().min(0).max(10000);
const ruleSchema = z
  .object({
    channel: z.enum(["partner", "referral"]),
    enabled: z.boolean(),
    pack: z.string().min(1).max(80).nullable().default(null),
    sponsor: bounded,
    buyer: bounded,
    minimum: z.number().int().min(0).max(10000000),
    limit: z.number().int().min(1).max(10000),
    revision: z.number().int().positive(),
  })
  .strict();
type Rule = {
  channel: string;
  enabled: number;
  sponsor_units: number;
  buyer_units: number;
  min_minor: number;
  sponsor_limit: number;
  revision: number;
};
async function wallet(db: D1Database, user: string) {
  const [balance, history, packs, rules, codes, products, plans] =
    await db.batch<Record<string, unknown>>([
      db
        .prepare(
          "SELECT coalesce(sum(delta),0) available FROM avy_credit_ledger WHERE user_id=?",
        )
        .bind(user),
      db
        .prepare(
          "SELECT kind,delta,reference,created_at FROM avy_credit_ledger WHERE user_id=? ORDER BY id DESC LIMIT 50",
        )
        .bind(user),
      db.prepare(`SELECT ${packFields} FROM avy_credit_catalog ORDER BY units`),
      db.prepare(
        `SELECT ${ruleFields} FROM avy_credit_reward_rules WHERE enabled=1`,
      ),
      db
        .prepare(
          "SELECT i.code,i.channel FROM avy_credit_invites i JOIN avy_credit_reward_rules r ON r.channel=i.channel AND r.enabled=1 WHERE i.sponsor_id=?",
        )
        .bind(user),
      db
        .prepare(
          "SELECT slug,name_ro,units FROM avy_credit_redeemable r WHERE NOT EXISTS(SELECT 1 FROM product_entitlements e WHERE e.user_id=? AND e.slug=r.slug AND e.revoked_at IS NULL AND (e.expires_at IS NULL OR e.expires_at>unixepoch()*1000)) ORDER BY name_ro",
        )
        .bind(user),
      db.prepare(
        "SELECT c.id,c.display_name label,r.units FROM avy_credit_plan_rules r JOIN commercial_catalog_codes c ON c.id=r.catalog_id WHERE r.units>0 AND c.active=1 AND c.billing_cycle IN ('annual','monthly') ORDER BY label",
      ),
    ]);
  return {
    plans: plans.results,
    available: balance.results[0].available,
    history: history.results,
    packs: packs.results,
    rules: rules.results,
    codes: codes.results,
    products: products.results,
  };
}
avyCreditsRouter.use(root + "*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  await next();
});
avyCreditsRouter.get(root, async (c) =>
  c.json(await wallet(c.env.DB, c.get("userId"))),
);
avyCreditsRouter.post(root + "/code", async (c) => {
  const id = c.get("userId");
  await c.env.DB.prepare(
    "INSERT INTO avy_credit_codes(user_id,code) SELECT id,? FROM users WHERE id=? AND email_verified=1 AND disabled_at IS NULL AND EXISTS(SELECT 1 FROM avy_credit_reward_rules WHERE channel='referral' AND enabled=1) ON CONFLICT(user_id) DO NOTHING",
  )
    .bind("AVYR-" + crypto.randomUUID().toUpperCase(), id)
    .run();
  const row = await c.env.DB.prepare(
    "SELECT i.code FROM avy_credit_invites i JOIN avy_credit_reward_rules r ON r.channel=i.channel AND r.enabled=1 WHERE i.channel='referral' AND i.sponsor_id=?",
  )
    .bind(id)
    .first();
  return row
    ? c.json(row)
    : c.json({ error: { code: "credit_code_unavailable" } }, 409);
});
avyCreditsRouter.post(root + "/orders", async (c) => {
  const result = purchase.safeParse(await c.req.json().catch(() => null));
  if (!result.success) return c.json({ error: { code: "invalid_order" } }, 400);
  const v = result.data,
    db = c.env.DB,
    user = c.get("userId"),
    orderId = crypto.randomUUID(),
    t = Date.now(),
    code = v.code.toUpperCase();
  const replay = async () => {
    const row = await db
      .prepare(
        "SELECT order_id,pack_id,units,price_minor,code FROM avy_credit_orders WHERE user_id=? AND request_key=?",
      )
      .bind(user, v.key)
      .first();
    if (!row) return null;
    return row.pack_id === v.pack &&
      row.units === v.units &&
      row.price_minor === v.price &&
      row.code === code
      ? c.json({ orderId: row.order_id })
      : c.json({ error: { code: "credit_request_conflict" } }, 409);
  };
  const existing = await replay();
  if (existing) return existing;
  const terms = code
    ? await db
        .prepare(
          "SELECT i.sponsor_id,r.* FROM avy_credit_invites i JOIN avy_credit_reward_rules r ON r.channel=i.channel WHERE i.code=? COLLATE NOCASE AND enabled=1 AND i.sponsor_id<>? AND min_minor<=? AND (eligible_pack IS NULL OR eligible_pack=?) LIMIT 2",
        )
        .bind(code, user, v.price, v.pack)
        .all<Rule & { sponsor_id: string }>()
    : null;
  if (code && terms?.results.length !== 1)
    return c.json({ error: { code: "credit_code_unavailable" } }, 409);
  const reward = terms?.results[0];
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,currency,status,created_at,updated_at)
 SELECT ?,?,json_array(json_object('type','avy_credits','sku',sku,'accountingCode',accounting_code,'name',display_name,'quantity',1,'unitPriceCents',base_price_minor,'lineTotalCents',base_price_minor,'unitLabel',unit_label,'vatBasisPoints',vat_basis_points,'invoiceProvider',invoice_provider)),base_price_minor,base_price_minor,'RON','requested',?,?
 FROM avy_credit_catalog WHERE catalog_id=? AND ready=1 AND base_price_minor=? AND units=?`,
        )
        .bind(orderId, user, t, t, v.pack, v.price, v.units),
      db
        .prepare(
          "INSERT INTO avy_credit_orders(order_id,user_id,request_key,pack_id,units,price_minor,code,channel,sponsor_id,sponsor_units,buyer_units,sponsor_limit) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        )
        .bind(
          orderId,
          user,
          v.key,
          v.pack,
          v.units,
          v.price,
          code,
          reward?.channel ?? null,
          reward?.sponsor_id ?? null,
          reward?.sponsor_units ?? 0,
          reward?.buyer_units ?? 0,
          reward?.sponsor_limit ?? 0,
        ),
    ]);
  } catch (error) {
    const prior = await replay();
    if (prior) return prior;
    if (
      /credit_code_unavailable|credit_terms_changed|FOREIGN KEY/.test(
        String(error),
      )
    )
      return c.json(
        {
          error: {
            code: "credit_terms_changed",
            message:
              "Oferta sau codul nu mai este disponibil. Reîncarcă portofelul.",
          },
        },
        409,
      );
    throw error;
  }
  return c.json({ orderId }, 201);
});
avyCreditsRouter.post(root + "/redeem", async (c) => {
  const parsed = z
    .object({
      slug: z.string().min(1).max(160),
      units: z.number().int().positive(),
      key: z.string().uuid(),
    })
    .strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success)
    return c.json({ error: { code: "invalid_request" } }, 400);
  const { slug, units, key } = parsed.data,
    user = c.get("userId"),
    id = "avy-use-" + user + "-" + key;
  try {
    await c.env.DB.prepare(
      "INSERT INTO avy_credit_redemptions(id,user_id,slug,units,created_at) VALUES(?,?,?,?,?)",
    )
      .bind(id, user, slug, units, Date.now())
      .run();
  } catch (e) {
    const prior = await c.env.DB.prepare(
      "SELECT slug,units FROM avy_credit_redemptions WHERE user_id=? AND id=?",
    )
      .bind(user, id)
      .first();
    if (prior?.slug === slug && prior.units === units)
      return c.json({ ok: true });
    if (/insufficient_credits|product_unavailable|UNIQUE/.test(String(e)))
      return c.json(
        {
          error: {
            code: "redemption_unavailable",
            message: "Verifică soldul, tariful și colecția ta.",
          },
        },
        409,
      );
    throw e;
  }
  return c.json({ ok: true }, 201);
});
avyCreditsRouter.use(admin + "*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  if (!(await platformRoleForUser(c.env.DB, c.get("userId"))))
    return c.json({ error: { code: "forbidden" } }, 403);
  await next();
});
avyCreditsRouter.get(admin, async (c) => {
  const [rules, plans, products, totals, packs] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT ${ruleFields} FROM avy_credit_reward_rules`),
    c.env.DB.prepare(
      "SELECT c.id,c.display_name label,coalesce(r.units,0) units FROM commercial_catalog_codes c LEFT JOIN avy_credit_plan_rules r ON r.catalog_id=c.id WHERE c.entity_type='service' AND c.sku IS NOT NULL AND c.billing_cycle IN ('monthly','annual') AND c.active=1 ORDER BY label",
    ),
    c.env.DB.prepare(
      "SELECT p.slug id,p.name_ro label,coalesce(r.units,0) units FROM product_items p LEFT JOIN avy_credit_product_rates r ON r.slug=p.slug WHERE p.status='live' AND p.price_ron_cents>0 ORDER BY label",
    ),
    c.env.DB.prepare(
      "SELECT kind,count(*) operations,sum(delta) units FROM avy_credit_ledger GROUP BY kind",
    ),
    c.env.DB.prepare(
      "SELECT catalog_id id,display_name label FROM avy_credit_catalog ORDER BY units",
    ),
  ]);
  return c.json({
    rules: rules.results,
    plans: plans.results,
    products: products.results,
    totals: totals.results,
    packs: packs.results,
  });
});
avyCreditsRouter.put(admin, async (c) => {
  const body = await c.req.json().catch(() => null),
    rule = ruleSchema.safeParse(body);
  const db = c.env.DB;
  let change: D1PreparedStatement;
  if (rule.success) {
    const r = rule.data;
    if (r.enabled && r.buyer + r.sponsor === 0)
      return c.json({ error: { code: "empty_reward" } }, 400);
    change = db
      .prepare(
        "UPDATE avy_credit_reward_rules SET enabled=?,sponsor_units=?,buyer_units=?,min_minor=?,sponsor_limit=?,eligible_pack=?,revision=revision+1 WHERE channel=? AND revision=? AND (? IS NULL OR EXISTS(SELECT 1 FROM avy_credit_catalog WHERE catalog_id=?))",
      )
      .bind(
        +r.enabled,
        r.sponsor,
        r.buyer,
        r.minimum,
        r.limit,
        r.pack,
        r.channel,
        r.revision,
        r.pack,
        r.pack,
      );
  } else {
    const parsed = z
      .object({
        kind: z.enum(["plan", "product"]),
        id: z.string().min(1).max(160),
        previous: z.number().int().nonnegative(),
        units: z.number().int().min(0).max(1000000),
      })
      .strict()
      .safeParse(body);
    if (!parsed.success)
      return c.json({ error: { code: "invalid_rule" } }, 400);
    const r = parsed.data;
    const plan = r.kind === "plan",
      table = plan ? "avy_credit_plan_rules" : "avy_credit_product_rates",
      key = plan ? "catalog_id" : "slug";
    const source = plan
      ? "SELECT id FROM commercial_catalog_codes WHERE entity_type='service' AND billing_cycle IN('monthly','annual') AND active=1"
      : "SELECT slug id FROM product_items WHERE status='live' AND price_ron_cents>0";
    change = db
      .prepare(
        `INSERT INTO ${table}(${key},units) SELECT id,? FROM (${source}) WHERE id=? AND coalesce((SELECT units FROM ${table} WHERE ${key}=?),0)=? ON CONFLICT(${key}) DO UPDATE SET units=excluded.units`,
      )
      .bind(r.units, r.id, r.id, r.previous);
  }
  const [write] = await db.batch([
    change,
    db
      .prepare(
        "INSERT INTO security_events(id,actor_user_id,actor_type,action,target_type,target_id,outcome,severity,metadata_json,created_at) SELECT ?,?,'user','avy_credits.configure','commerce','avy-credits','allowed','info',?,? WHERE changes()>0",
      )
      .bind(
        crypto.randomUUID(),
        c.get("userId"),
        JSON.stringify(body),
        Date.now(),
      ),
  ]);
  return write.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "rule_conflict" } }, 409);
});
