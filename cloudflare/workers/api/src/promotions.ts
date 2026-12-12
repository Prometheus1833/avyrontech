import { resolveOfferCode } from "./checkoutOffers";
import { Hono, type Context, type Next } from "hono";
import { COMMERCE_CATALOG, commerceItemBySku, serviceMatchesSubscription } from "../../../../src/data/commerceCatalog";
import type { AppBindings } from "./types";
import {guestDigitalOffer} from "./guestDigital";
import { bodyLimit } from "hono/body-limit";
import { guestRoot, guestScope, checkoutContact, isGuestCheckout, prepareGuest } from "./checkoutGuest";
import { now } from "./security";
import { platformRoleForUser } from "./authorization";
import { FALLBACK_RON_PER_EUR, getPublicExchangeRate, type ExchangeRateStatus } from "./exchangeRate";
import { SERVICE_COMMERCIAL_SOURCES } from "../../../../src/data/serviceCommercialSources";

const MAX_ORDER_ITEMS = 20;
export type PromotionDiscountScope = "order" | "annual_subscription";

type PromotionRow = {
  id: string;
  code: string;
  label: string;
  discount_percent: number;
  discount_scope: PromotionDiscountScope;
  active: number;
  registration_required: number;
  per_user_limit: number | null;
  max_redemptions: number | null;
  starts_at: number | null;
  expires_at: number | null;
  created_at: number;
  updated_at: number;
  total_redemptions?: number;
  user_redemptions?: number;
};

type OrderItemInput = {
  sku?: unknown;
  quantity?: unknown;
  period?: unknown;
  notes?: unknown;
  description?: unknown;
  serviceKey?: unknown;
  productSlug?: unknown;
};

type CommercialItem = { sku: string; entity_key: string; entity_type: "service" | "product"; display_name: string; accounting_code: string | null; base_price_minor: number | null; currency: string; price_model: string; billing_cycle?:string; tax_status: string; payment_status: string; active: number; license_name?:string|null; license_terms?:string|null; invoice_provider?:string|null; vat_basis_points?:number; unit_label?:string;delivery_mode?:string|null };

export type AccountCartSource = "dashboard" | "subscriptions" | "services" | "products";
export type AccountCartItem = {
  id: string;
  source: AccountCartSource;
  sku: string;
  type: "package" | "subscription" | "website" | "service" | "product" | "custom" | "partnership";
  name: string;
  period?: "monthly" | "annual";
  notes?: string;
  productSlug?: string;
  serviceKey?: string;
};

const CART_SOURCES = new Set<AccountCartSource>(["dashboard", "subscriptions", "services", "products"]);
const CART_TYPES = new Set<AccountCartItem["type"]>(["package", "subscription", "website", "service", "product", "custom", "partnership"]);

/** Normalizează coșul fără să accepte prețuri din browser. */
export function normalizeAccountCartItems(value: unknown, forcedSource?: AccountCartSource): AccountCartItem[] | null {
  if (!Array.isArray(value) || value.length > MAX_ORDER_ITEMS) return null;
  const items: AccountCartItem[] = [];
  const seen = new Set<string>();
  for (const raw of value as Array<Record<string, unknown>>) {
    const source = forcedSource ?? String(raw?.source ?? "dashboard") as AccountCartSource;
    const type = String(raw?.type ?? "custom") as AccountCartItem["type"];
    const id = String(raw?.id ?? "").trim().slice(0, 100);
    const sku = String(raw?.sku ?? "custom-request").trim().slice(0, 80);
    const name = String(raw?.name ?? "").trim().slice(0, 120);
    const periodValue = String(raw?.period ?? "");
    const notes = String(raw?.notes ?? "").trim().slice(0, 1000) || undefined;
    const productSlug = String(raw?.productSlug ?? "").trim().slice(0, 100) || undefined;
    const serviceKey = String(raw?.serviceKey ?? "").trim().slice(0, 120) || undefined;
    if (!CART_SOURCES.has(source) || !CART_TYPES.has(type) || !id || !sku || !name) return null;
    const period = periodValue === "monthly" || periodValue === "annual" ? periodValue : undefined;
    if ((type === "subscription" || type === "partnership") && !period) return null;
    if (type === "product" && !productSlug) return null;
    if (serviceKey && !SERVICE_COMMERCIAL_SOURCES.some((service) => service.entity_key === serviceKey)) return null;
    const identity = `${source}:${id}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    items.push({ id, source, sku, type, name, ...(period ? { period } : {}), ...(notes ? { notes } : {}), ...(productSlug ? { productSlug } : {}), ...(serviceKey ? { serviceKey } : {}) });
  }
  return items;
}

type PricedOrderItem = {
  sku: string;
  type: string;
  name: string;
  description: string | null;
  quantity: number;
  period: string | null;
  billingMonths: number;
  notes: string | null;
  unitPriceCents: number | null;
  lineTotalCents: number | null;
  referenceUnitPriceCents: number | null;
  referenceCurrency: string;
  serviceKey: string | null;
  productSlug: string | null;
  accountingCode: string | null;
  licenseName?:string|null; licenseTerms?:string|null; invoiceProvider?:string|null;vatBasisPoints?:number;unitLabel?:string;deliveryMode?:string|null;
};

export const normalizePromotionCode = (value: unknown) =>
  String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");

export const isValidPromotionCode = (value: string) => /^[A-Z0-9_-]{4,32}$/.test(value);

export function priceOrderItems(
  value: unknown,
  eurRonRate = FALLBACK_RON_PER_EUR,
  commercialItems: readonly CommercialItem[] = [],
): { items: PricedOrderItem[]; subtotalCents: number; requiresManualQuote: boolean } | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_ORDER_ITEMS) return null;
  if (!Number.isFinite(eurRonRate) || eurRonRate < 1 || eurRonRate > 20) return null;
  const items: PricedOrderItem[] = [];
  let subtotalCents = 0;
  let requiresManualQuote = false;
  let subscriptionCount = 0;

  for (const raw of value as OrderItemInput[]) {
    const sku = String(raw?.sku ?? "").trim();
    const catalogItem = commerceItemBySku(sku);
    const commercial = commercialItems.find((item) => item.sku === (catalogItem?.sku??sku));
    if (commercial && commercial.active !== 1) return null;
    const quantity = Number(raw?.quantity ?? 1);
    if ((!catalogItem && !commercial) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return null;
    const description = String(raw?.description ?? "").trim().slice(0, 120) || null;
    const rawPeriod = String(raw?.period ?? "").trim();
    const period = catalogItem?.type === "subscription" ? rawPeriod : null;
    const notes = String(raw?.notes ?? "").trim().slice(0, 1000) || null;
    const serviceKey = String(raw?.serviceKey ?? "").trim() || null;
    const productSlug = String(raw?.productSlug ?? "").trim().slice(0, 100) || null;
    if (commercial?.entity_type === "product" && productSlug && productSlug !== commercial.entity_key) return null;
    if (serviceKey && (!SERVICE_COMMERCIAL_SOURCES.some((service) => service.entity_key === serviceKey) || (catalogItem?.type === "subscription" ? serviceKey !== sku && !serviceMatchesSubscription(sku, serviceKey) : !commercial && sku !== "custom-request"))) return null;
    if (serviceKey && commercial && catalogItem?.type !== "subscription" && (commercial.entity_type !== "service" || commercial.entity_key !== serviceKey)) return null;
    if (sku === "custom-request" && !description) return null;
    if (catalogItem?.type === "subscription") {
      if (catalogItem.monthlyOnly && period !== "monthly") return null;
      subscriptionCount += 1;
      if (subscriptionCount > 1 || quantity !== 1 || (period !== "monthly" && period !== "annual")) return null;
    } else if (rawPeriod && rawPeriod !== "one_time") {
      return null;
    }
    const billingMonths = period === "annual" ? 12 : 1;
    const payableCommercial = (catalogItem?.type === "subscription" ? commercial?.billing_cycle === "monthly" : commercial?.billing_cycle === "one_time") && commercial?.price_model === "fixed" && commercial.tax_status === "verified" && commercial.payment_status === "active" && (commercial.currency === "RON" || (commercial.currency === "EUR" && catalogItem?.currency === "EUR"));
    const unitPriceCents = commercial ? payableCommercial && commercial.base_price_minor!==null ? Math.round(commercial.base_price_minor * (commercial.currency==="EUR" ? eurRonRate : 1)) : null : catalogItem!.unitPriceCents === null
      ? null
      : catalogItem!.currency === "EUR"
        ? Math.round(catalogItem!.unitPriceCents! * eurRonRate)
        : catalogItem!.unitPriceCents;
    const lineTotalCents = unitPriceCents === null ? null : unitPriceCents * quantity * billingMonths;
    if (lineTotalCents === null) requiresManualQuote = true;
    else subtotalCents += lineTotalCents;
    items.push({
      sku,
      type: catalogItem?.type === "subscription" ? "subscription" : commercial?.entity_type ?? catalogItem!.type,
      name: commercial?.display_name ?? catalogItem!.name,
      description,
      quantity,
      period,
      billingMonths,
      notes,
      unitPriceCents,
      lineTotalCents,
      referenceUnitPriceCents: commercial ? commercial.base_price_minor : catalogItem!.unitPriceCents,
      referenceCurrency: commercial ? commercial.currency : catalogItem!.currency,
      serviceKey,
      productSlug: commercial?.entity_type === "product" ? commercial.entity_key : productSlug,
      accountingCode: commercial?.accounting_code ?? null,
      ...(commercial ? {invoiceProvider:commercial.invoice_provider,vatBasisPoints:commercial.vat_basis_points,unitLabel:commercial.unit_label} : {}),
      ...(commercial?.entity_type==='product'&&commercial.license_terms?{licenseName:commercial.license_name,licenseTerms:commercial.license_terms,deliveryMode:commercial.delivery_mode}:{}),
    });
  }
  return { items, subtotalCents, requiresManualQuote };
}

export const discountFor = (subtotalCents: number, discountPercent: number) =>
  Math.min(subtotalCents, Math.round((subtotalCents * discountPercent) / 100));

export function promotionDiscountFor(
  priced: NonNullable<ReturnType<typeof priceOrderItems>>,
  discountPercent: number,
  discountScope: PromotionDiscountScope,
) {
  const discountBaseCents = discountScope === "annual_subscription"
    ? priced.items.reduce((sum, item) => item.type === "subscription" && item.period === "annual"
      ? sum + Number(item.lineTotalCents ?? 0)
      : sum, 0)
    : priced.subtotalCents;
  return {
    discountBaseCents,
    discountCents: discountFor(discountBaseCents, discountPercent),
  };
}

const needsEurRate = (value: unknown) => Array.isArray(value) && value.some((raw) => {
  const item = commerceItemBySku(String((raw as OrderItemInput)?.sku ?? "").trim());
  return item?.unitPriceCents !== null && item?.currency === "EUR";
});

async function priceRequest(c: Context<AppBindings>, value: unknown) {
  if(Array.isArray(value) && value.length===1 && typeof value[0]?.sku==="string" && value[0].sku.startsWith("partnership-")){
    const id=value[0].sku.slice("partnership-".length);
    if(isGuestCheckout(c) || value[0].quantity!==1)return {priced:null,exchangeRate:null};
    const plan=await c.env.DB.prepare("SELECT name,price_ron_cents,sku,accounting_code,invoice_provider,vat_basis_points,unit_label FROM avy_product_plan_offers WHERE id=?").bind(id).first<{name:string;price_ron_cents:number;sku:string;accounting_code:string;invoice_provider:string;vat_basis_points:number;unit_label:string}>();
    if(!plan)return {priced:null,exchangeRate:null};
    const amount=plan.price_ron_cents;
    const line={kind:"plan",id,type:"partnership",sku:plan.sku,name:plan.name+" · acces 12 luni",quantity:1,period:null,billingMonths:1,unitPriceCents:amount,lineTotalCents:amount,referenceUnitPriceCents:amount,referenceCurrency:"RON",accountingCode:plan.accounting_code,invoiceProvider:plan.invoice_provider,vatBasisPoints:plan.vat_basis_points,unitLabel:plan.unit_label,description:null,notes:null,serviceKey:null,productSlug:null};
    return {priced:{items:[line],subtotalCents:amount,requiresManualQuote:false},exchangeRate:null};
  }
  let exchangeRate: { rate: number; referenceDate: string; status: ExchangeRateStatus } | null = null;
  if (needsEurRate(value)) {
    const snapshot = await getPublicExchangeRate(c.env);
    exchangeRate = { rate: snapshot.rate, referenceDate: snapshot.referenceDate, status: snapshot.status };
  }
  const requestedSkus = Array.isArray(value) ? [...new Set(value.map((raw) => {const sku=String((raw as OrderItemInput)?.sku ?? "").trim();return commerceItemBySku(sku)?.sku??sku;}).filter(Boolean))].slice(0, MAX_ORDER_ITEMS) : [];
  const commercialItems = requestedSkus.length ? (await c.env.DB.prepare(`SELECT c.sku,c.entity_key,c.entity_type,c.display_name,c.accounting_code,c.base_price_minor,c.currency,c.price_model,c.billing_cycle,c.tax_status,c.payment_status,c.active,c.invoice_provider,c.vat_basis_points,c.unit_label,s.license_name,s.license_terms,s.delivery_mode FROM commercial_catalog_codes c LEFT JOIN product_sales_profiles s ON c.entity_type='product' AND s.slug=c.entity_key LEFT JOIN product_items p ON c.entity_type='product' AND p.slug=c.entity_key WHERE c.category!='studio-export' AND c.sku IN (${requestedSkus.map(() => "?").join(",")}) AND (c.entity_type!='product' OR (p.status='live' AND s.license_approved=1 AND c.base_price_minor=p.price_ron_cents))`).bind(...requestedSkus).all<CommercialItem>()).results : [];
  if(isGuestCheckout(c)){
    for(const item of commercialItems){
      if(item.entity_type==="product" && !await guestDigitalOffer(c.env,item.entity_key)) item.payment_status="needs_configuration";
    }
  }
  if(isGuestCheckout(c) && commercialItems.some(item=>item.entity_type==="service" && !commerceItemBySku(item.entity_key) && !SERVICE_COMMERCIAL_SOURCES.some(source=>source.entity_key===item.entity_key))) return {priced:null,exchangeRate};
  return { priced: priceOrderItems(value, exchangeRate?.rate, commercialItems), exchangeRate };
}

async function requirePromotionOwner(c: Context<AppBindings>, next: Next) {
  if ((await platformRoleForUser(c.env.DB, c.get("userId"))) !== "platform_owner") {
    return c.json({ error: { code: "promotion_owner_required", message: "Acces rezervat administratorului de promoții" } }, 403);
  }
  await next();
}

async function promotionForQuote(c: Context<AppBindings>, code: string): Promise<PromotionRow | null> {
  return c.env.DB.prepare(
    `SELECT p.id,p.code,p.label,p.discount_percent,p.discount_scope,p.active,p.registration_required,p.per_user_limit,
            p.max_redemptions,p.starts_at,p.expires_at,p.created_at,p.updated_at,
            (SELECT COUNT(*) FROM promotion_redemptions pr WHERE pr.promotion_id = p.id) AS total_redemptions,
            (SELECT COUNT(*) FROM promotion_redemptions pr WHERE pr.promotion_id = p.id AND pr.user_id = ?) AS user_redemptions
       FROM promotions p
      WHERE p.code = ? COLLATE NOCASE
      LIMIT 1`,
  ).bind(c.get("userId"), code).first<PromotionRow>();
}

const promotionUnavailable = (promotion: PromotionRow | null, timestamp: number) => {
  if (!promotion || !promotion.active) return "invalid_promotion";
  if (promotion.starts_at && promotion.starts_at > timestamp) return "promotion_not_started";
  if (promotion.expires_at && promotion.expires_at <= timestamp) return "promotion_expired";
  if (promotion.max_redemptions !== null && Number(promotion.total_redemptions || 0) >= promotion.max_redemptions) return "promotion_exhausted";
  if (promotion.per_user_limit !== null && Number(promotion.user_redemptions || 0) >= promotion.per_user_limit) return "promotion_already_used";
  return null;
};

const quoteResponse = (
  priced: NonNullable<ReturnType<typeof priceOrderItems>>,
  promotion: PromotionRow | null,
  exchangeRate: Awaited<ReturnType<typeof priceRequest>>["exchangeRate"],
) => {
  const discountPercent = promotion?.discount_percent ?? 0;
  const discountScope = promotion?.discount_scope ?? "order";
  const { discountBaseCents, discountCents } = promotion
    ? promotionDiscountFor(priced, discountPercent, discountScope)
    : { discountBaseCents: 0, discountCents: 0 };
  return {
    currency: "RON" as const,
    items: priced.items,
    subtotalCents: priced.subtotalCents,
    promotion: promotion ? { code: promotion.code, label: promotion.label, discountPercent, discountScope } : null,
    discountBaseCents,
    discountCents,
    totalCents: priced.subtotalCents - discountCents,
    requiresManualQuote: priced.requiresManualQuote,
    exchangeRate,
  };
};

export const promotionsRouter = new Hono<AppBindings>();

promotionsRouter.use(guestRoot + "/*", bodyLimit({maxSize:32768}), guestScope);
async function checkoutCatalog(c: Context<AppBindings>) {
  const [codes, products] = await Promise.all([
    c.env.DB.prepare(
      "SELECT entity_type,entity_key,sku,base_price_minor,currency,price_model,billing_cycle,tax_status,payment_status,active FROM commercial_catalog_codes WHERE entity_type IN ('service','product')",
    ).all<
      Pick<
        CommercialItem,
        | "entity_type"
        | "entity_key"
        | "sku"
        | "base_price_minor"
        | "currency"
        | "price_model"
        | "tax_status"
        | "payment_status"
        | "active"
      > & { billing_cycle: string }
    >(),
    c.env.DB.prepare(
      "SELECT slug,name_ro,type,price_ron_cents,status,EXISTS(SELECT 1 FROM product_sales_profiles s WHERE s.slug=product_items.slug AND s.license_approved=1) license_approved FROM product_items WHERE status='live' AND price_ron_cents IS NOT NULL ORDER BY name_ro",
    ).all<{
      slug: string;
      name_ro: string;
      type: string;
      price_ron_cents: number | null;
      license_approved: number;
      status: string;
    }>(),
  ]);
  const mapped = new Map(
    codes.results.map((item) => [
      `${item.entity_type}:${item.entity_key}`,
      item,
    ]),
  );
  const services = SERVICE_COMMERCIAL_SOURCES.flatMap((source) => {
    const code = mapped.get(`service:${source.entity_key}`);
    if (code && !code.active) return [];

    const defaultModel =
      "price_model" in source
        ? source.price_model
        : source.base_price_minor === null
          ? "quote"
          : "starting_at";
    const priceModel = code?.price_model ?? defaultModel;
    // Legacy project prices describe a single delivery. Explicit catalog cycles take precedence.
    const defaultCycle =
      "billing_cycle" in source ? source.billing_cycle : "one_time";
    const billingCycle =
      code && code.billing_cycle !== "unreviewed"
        ? code.billing_cycle
        : defaultCycle;
    return [
      {
        key: source.entity_key,
        name: source.display_name,
        category: source.category,
        sku: code?.sku ?? null,
        priceMinor:
          priceModel === "fixed" || priceModel === "starting_at"
            ? code
              ? code.base_price_minor
              : source.base_price_minor
            : null,
        currency: code?.currency ?? "RON",
        priceModel,
        billingCycle,
        payable: Boolean(
          code?.sku &&
          code.currency === "RON" &&
          (billingCycle === "one_time" ||
            commerceItemBySku(code.sku)?.type === "subscription") &&
          code.base_price_minor !== null &&
          priceModel === "fixed" &&
          code.tax_status === "verified" &&
          code.payment_status === "active",
        ),
      },
    ];
  });
  const availableProducts = products.results.flatMap((product) => {
    const code = mapped.get(`product:${product.slug}`);
    if (code && !code.active) return [];
    return [
      {
        key: product.slug,
        name: product.name_ro,
        category: product.type,
        sku: code?.sku ?? null,
        priceModel: code?.price_model,
        priceMinor:
          code?.price_model === "quote"
            ? null
            : (code?.base_price_minor ?? product.price_ron_cents),
        currency: code?.currency ?? "RON",
        payable: Boolean(
          code?.sku &&
          product.license_approved &&
          code.currency === "RON" &&
          code.billing_cycle === "one_time" &&
          code.base_price_minor === product.price_ron_cents &&
          Number(code.base_price_minor) > 0 &&
          code.price_model === "fixed" &&
          code.tax_status === "verified" &&
          code.payment_status === "active",
        ),
      },
    ];
  });
  const presets = COMMERCE_CATALOG.filter(
    (item) =>
      item.type === "package" ||
      (item.type === "subscription" && item.sku.startsWith("sub-")),
  ).flatMap((item) => {
    const code = mapped.get(`service:${item.sku}`);
    if (!code) return [item];
    if (!code.active || code.sku !== item.sku) return [];
    const payable =
      code.price_model === "fixed" &&
      code.billing_cycle === item.billing &&
      code.tax_status === "verified" &&
      code.payment_status === "active" &&
      code.currency === "RON" &&
      code.sku === item.sku;
    return [
      {
        ...item,
        referencePriceCents: code.price_model === "quote" ? null : code.base_price_minor,
        referenceCurrency: code.currency,
        priceModel: code.price_model,
        unitPriceCents: payable ? code.base_price_minor : null,
      },
    ];
  });
  return c.json({
    services,
    products: availableProducts,
    subscriptions: presets.filter((i) => i.type === "subscription"),
    packages: presets.filter((i) => i.type === "package"),
  });
}
promotionsRouter.get("/api/commerce/catalog",checkoutCatalog);
promotionsRouter.get(guestRoot + "/catalog",checkoutCatalog);
promotionsRouter.post(guestRoot + "/offer-code",resolveOfferCode);

promotionsRouter.get("/api/commerce/favorites/services", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT service_key FROM account_service_favorites WHERE user_id=? ORDER BY created_at DESC").bind(c.get("userId")).all<{ service_key: string }>();
  return c.json({ data: results.map((row) => row.service_key) });
});

promotionsRouter.put("/api/commerce/favorites/services/:key", async (c) => {
  const key = c.req.param("key");
  if (!SERVICE_COMMERCIAL_SOURCES.some((service) => service.entity_key === key)) return c.json({ error: { code: "unknown_service" } }, 404);
  await c.env.DB.prepare("INSERT OR IGNORE INTO account_service_favorites(user_id,service_key,created_at) VALUES (?,?,?)").bind(c.get("userId"), key, now()).run();
  return c.json({ ok: true });
});

promotionsRouter.delete("/api/commerce/favorites/services/:key", async (c) => {
  await c.env.DB.prepare("DELETE FROM account_service_favorites WHERE user_id=? AND service_key=?").bind(c.get("userId"), c.req.param("key")).run();
  return c.json({ ok: true });
});

async function checkoutQuote(c: Context<AppBindings>) {
  const body = await c.req.json().catch(() => ({})) as { items?: unknown; promotionCode?: unknown };
  const { priced, exchangeRate } = await priceRequest(c, body.items);
  if (!priced) return c.json({ error: { code: "invalid_order_items", message: "Elementele comenzii nu sunt valide" } }, 400);
  const code = normalizePromotionCode(body.promotionCode);
  let promotion: PromotionRow | null = null;
  if (code) {
    if (!isValidPromotionCode(code)) return c.json({ error: { code: "invalid_promotion" } }, 400);
    promotion = await promotionForQuote(c, code);
    if (isGuestCheckout(c) && (promotion?.registration_required || promotion?.per_user_limit != null)) return c.json({error:{code:"member_discount",message:"Autentifică-te pentru a utiliza acest cod personal."}},409);
    const unavailable = promotionUnavailable(promotion, now());
    if (unavailable) return c.json({ error: { code: unavailable, message: "Codul promoțional nu este disponibil pentru acest cont" } }, 409);
    if (promotion?.discount_scope === "annual_subscription" && promotionDiscountFor(priced, promotion.discount_percent, promotion.discount_scope).discountBaseCents === 0) {
      return c.json({ error: { code: "promotion_not_applicable", message: "Codul se aplică exclusiv unui abonament selectat pentru 12 luni" } }, 409);
    }
  }
  return c.json({ quote: quoteResponse(priced, promotion, exchangeRate) });
}
promotionsRouter.post("/api/commerce/quote",checkoutQuote);
promotionsRouter.post(guestRoot + "/quote",checkoutQuote);

async function checkoutOrder(c: Context<AppBindings>) {
  const body = await c.req.json().catch(() => ({})) as { items?: unknown; promotionCode?: unknown; clientRequestId?: unknown; expectedTotal?:unknown; contact?:unknown };
  const userId = c.get("userId");
  const clientRequestId = typeof body.clientRequestId === "string" && /^[a-f0-9]{64}$/.test(body.clientRequestId) ? body.clientRequestId : null;
  if (body.clientRequestId !== undefined && !clientRequestId) return c.json({ error: { code: "invalid_request_id" } }, 400);
  const contact=body.contact===undefined?null:checkoutContact.safeParse(body.contact);
  if(contact && !contact.success) return c.json({error:{code:"invalid_billing_contact"}},400);
  const clientRequestJson = clientRequestId ? JSON.stringify({ items: body.items, promotionCode: normalizePromotionCode(body.promotionCode),...(contact?.success?{contact:contact.data}:{}) }) : null;
  const previous = clientRequestId ? await c.env.DB.prepare("SELECT id,status,total_cents,currency,client_request_json FROM commerce_orders WHERE user_id=? AND client_request_id=?")
    .bind(userId, clientRequestId).first<{ id: string; status: string; total_cents: number; currency: string; client_request_json: string }>() : null;
  if (previous) {
    if (previous.client_request_json !== clientRequestJson) return c.json({ error: { code: "request_id_conflict" } }, 409);
    return c.json({ order: { id: previous.id, status: previous.status, totalCents: previous.total_cents, currency: previous.currency, replay: true } });
  }
  const { priced, exchangeRate } = await priceRequest(c, body.items);
  if (!priced) return c.json({ error: { code: "invalid_order_items", message: "Elementele comenzii nu sunt valide" } }, 400);
  const code = normalizePromotionCode(body.promotionCode);
  const timestamp = now();
  let promotion: PromotionRow | null = null;
  if (code) {
    promotion = await promotionForQuote(c, code);
    if (isGuestCheckout(c) && (promotion?.registration_required || promotion?.per_user_limit != null)) return c.json({error:{code:"member_discount",message:"Autentifică-te pentru a utiliza acest cod personal."}},409);
    const unavailable = promotionUnavailable(promotion, timestamp);
    if (unavailable) return c.json({ error: { code: unavailable, message: "Codul promoțional nu mai este disponibil" } }, 409);
    if (promotion?.discount_scope === "annual_subscription" && promotionDiscountFor(priced, promotion.discount_percent, promotion.discount_scope).discountBaseCents === 0) {
      return c.json({ error: { code: "promotion_not_applicable", message: "Codul se aplică exclusiv unui abonament selectat pentru 12 luni" } }, 409);
    }
  }

  const quote = quoteResponse(priced, promotion, exchangeRate);
  if ((isGuestCheckout(c) || body.expectedTotal !== undefined) && quote.totalCents !== body.expectedTotal) return c.json({error:{code:"quote_changed",message:"Totalul s-a modificat. Verifică din nou comanda."}},409);
  if (isGuestCheckout(c) && (!clientRequestId || !await prepareGuest(c, body.contact))) return c.json({error:{code:"invalid_guest_contact"}},400);
  const orderId = crypto.randomUUID();
  const orderInsert = promotion
    ? c.env.DB.prepare(
      `INSERT INTO commerce_orders
         (id,user_id,items_json,subtotal_cents,promotion_id,promotion_code,discount_percent,discount_base_cents,discount_cents,total_cents,currency,requires_manual_quote,status,created_at,updated_at,client_request_id,client_request_json)
       SELECT ?,?,?,?,p.id,p.code,p.discount_percent,?,?,?,'RON',?,'requested',?,?,?,?
         FROM promotions p
        WHERE p.id = ?
          AND p.active = 1
          AND p.discount_percent = ?
          AND p.discount_scope = ?
          AND (p.starts_at IS NULL OR p.starts_at <= ?)
          AND (p.expires_at IS NULL OR p.expires_at > ?)
          AND (p.max_redemptions IS NULL OR
               (SELECT COUNT(*) FROM promotion_redemptions pr WHERE pr.promotion_id = p.id) < p.max_redemptions)
          AND (p.per_user_limit IS NULL OR
               (SELECT COUNT(*) FROM promotion_redemptions pr WHERE pr.promotion_id = p.id AND pr.user_id = ?) < p.per_user_limit)`,
    ).bind(
      orderId, userId, JSON.stringify(priced.items), quote.subtotalCents, quote.discountBaseCents, quote.discountCents,
      quote.totalCents, quote.requiresManualQuote ? 1 : 0, timestamp, timestamp,
      clientRequestId, clientRequestJson, promotion.id, promotion.discount_percent, promotion.discount_scope, timestamp, timestamp, userId,
    )
    : c.env.DB.prepare(
      `INSERT INTO commerce_orders
         (id,user_id,items_json,subtotal_cents,promotion_id,promotion_code,discount_percent,discount_base_cents,discount_cents,total_cents,currency,requires_manual_quote,status,created_at,updated_at,client_request_id,client_request_json)
       VALUES (?,?,?,?,NULL,NULL,0,0,?,?,'RON',?,'requested',?,?,?,?)`,
    ).bind(
      orderId, userId, JSON.stringify(priced.items), quote.subtotalCents, quote.discountCents,
      quote.totalCents, quote.requiresManualQuote ? 1 : 0, timestamp, timestamp, clientRequestId, clientRequestJson,
    );
  const statements = [orderInsert];
  if(contact?.success){
    const v=contact.data;statements.push(c.env.DB.prepare("INSERT INTO checkout_order_contacts(order_id,name,email,address,tax_id) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM commerce_orders WHERE id=?)").bind(orderId,v.name,v.email,v.address,v.taxId,orderId));
  }
  if (promotion) {
    statements.push(c.env.DB.prepare(
      `INSERT INTO promotion_redemptions (id,promotion_id,user_id,order_id,discount_cents,created_at)
       SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM commerce_orders WHERE id = ?)`,
    ).bind(crypto.randomUUID(), promotion.id, userId, orderId, quote.discountCents, timestamp, orderId));
  }
  statements.push(c.env.DB.prepare(
    `INSERT INTO audit_log (user_id,action,meta_json,created_at)
     SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM commerce_orders WHERE id = ?)`,
  ).bind(userId, "commerce_order_created", JSON.stringify({ orderId, promotionCode: promotion?.code ?? null, totalCents: quote.totalCents }), timestamp, orderId));
  let results: D1Result<unknown>[];
  try { results = await c.env.DB.batch(statements); }
  catch (error) {
    if (clientRequestId) {
      const existing = await c.env.DB.prepare("SELECT id,status,total_cents,currency,client_request_json FROM commerce_orders WHERE user_id=? AND client_request_id=?")
        .bind(userId, clientRequestId).first<{ id: string; status: string; total_cents: number; currency: string; client_request_json: string }>();
      if (existing?.client_request_json === clientRequestJson) return c.json({ order: { id: existing.id, status: existing.status, totalCents: existing.total_cents, currency: existing.currency, replay: true } });
    }
    throw error;
  }
  if (!Number(results[0]?.meta.changes || 0)) {
    return c.json({ error: { code: "promotion_unavailable", message: "Codul promoțional a atins limita sau nu mai este activ" } }, 409);
  }
  return c.json({ order: { id: orderId, status: "requested", ...quote } }, 201);
}
promotionsRouter.post("/api/commerce/orders",checkoutOrder);
promotionsRouter.post(guestRoot + "/orders",checkoutOrder);

async function checkoutDetails(c:Context<AppBindings>) {
  const order = await c.env.DB.prepare("SELECT id,items_json,subtotal_cents,discount_cents,total_cents,currency,CASE WHEN EXISTS(SELECT 1 FROM checkout_receipts WHERE order_id=commerce_orders.id AND refunded_at IS NOT NULL) THEN 'refunded' ELSE status END status,requires_manual_quote,(SELECT tender FROM checkout_tenders WHERE order_id=commerce_orders.id) tender FROM commerce_orders WHERE id=? AND user_id=?").bind(c.req.param("id"),c.get("userId")).first();
  return order ? c.json({order}) : c.json({error:{code:"unknown_order"}},404);
}
promotionsRouter.get("/api/commerce/orders/:id",checkoutDetails);
promotionsRouter.get(guestRoot + "/orders/:id",checkoutDetails);

promotionsRouter.get("/api/commerce/orders", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id,items_json,subtotal_cents,promotion_code,discount_percent,discount_base_cents,discount_cents,total_cents,currency,requires_manual_quote,status,created_at
       FROM commerce_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
  ).bind(c.get("userId")).all();
  return c.json({ data: results });
});

promotionsRouter.get("/api/commerce/cart", async (c) => {
  try {
    const row = await c.env.DB.prepare("SELECT items_json,updated_at FROM account_carts WHERE user_id=?")
      .bind(c.get("userId")).first<{ items_json: string; updated_at: number }>();
    const items = normalizeAccountCartItems(row ? JSON.parse(row.items_json) : []) ?? [];
    return c.json({ data: items, updatedAt: row?.updated_at ?? null });
  } catch (error) {
    if (/no such table: account_carts/i.test(String(error))) return c.json({ data: [], updatedAt: null, unavailable: "migration_pending" });
    throw error;
  }
});

promotionsRouter.put("/api/commerce/cart", async (c) => {
  const body = await c.req.json().catch(() => ({})) as { items?: unknown };
  const items = normalizeAccountCartItems(body.items);
  if (!items) return c.json({ error: { code: "invalid_cart", message: "Conținutul coșului nu este valid" } }, 400);
  const timestamp = now();
  try {
    await c.env.DB.prepare(
      `INSERT INTO account_carts(user_id,items_json,updated_at) VALUES (?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET items_json=excluded.items_json,updated_at=excluded.updated_at`,
    ).bind(c.get("userId"), JSON.stringify(items), timestamp).run();
    return c.json({ data: items, updatedAt: timestamp });
  } catch (error) {
    if (/no such table: account_carts/i.test(String(error))) return c.json({ error: { code: "cart_unavailable" } }, 503);
    throw error;
  }
});

promotionsRouter.post("/api/commerce/cart/sync", async (c) => {
  const body = await c.req.json().catch(() => ({})) as { source?: unknown; items?: unknown };
  const source = String(body.source ?? "") as AccountCartSource;
  if (!CART_SOURCES.has(source)) return c.json({ error: { code: "invalid_cart_source" } }, 400);
  const incoming = normalizeAccountCartItems(body.items, source);
  if (!incoming) return c.json({ error: { code: "invalid_cart" } }, 400);
  try {
    const current = await c.env.DB.prepare("SELECT items_json FROM account_carts WHERE user_id=?")
      .bind(c.get("userId")).first<{ items_json: string }>();
    const existing = normalizeAccountCartItems(current ? JSON.parse(current.items_json) : []) ?? [];
    const items = [...existing.filter((item) => item.source !== source), ...incoming].slice(0, MAX_ORDER_ITEMS);
    const timestamp = now();
    await c.env.DB.prepare(
      `INSERT INTO account_carts(user_id,items_json,updated_at) VALUES (?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET items_json=excluded.items_json,updated_at=excluded.updated_at`,
    ).bind(c.get("userId"), JSON.stringify(items), timestamp).run();
    return c.json({ data: items, updatedAt: timestamp });
  } catch (error) {
    if (/no such table: account_carts/i.test(String(error))) return c.json({ error: { code: "cart_unavailable" } }, 503);
    throw error;
  }
});

promotionsRouter.use("/api/promotions/admin", requirePromotionOwner);
promotionsRouter.use("/api/promotions/admin/*", requirePromotionOwner);

promotionsRouter.get("/api/promotions/admin", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.id,p.code,p.label,p.discount_percent,p.discount_scope,p.active,p.registration_required,p.per_user_limit,p.max_redemptions,
            p.starts_at,p.expires_at,p.created_at,p.updated_at,COUNT(pr.id) AS redemptions,
            COALESCE(SUM(pr.discount_cents),0) AS discount_total_cents
       FROM promotions p LEFT JOIN promotion_redemptions pr ON pr.promotion_id = p.id
      GROUP BY p.id ORDER BY p.created_at DESC, p.code COLLATE NOCASE`,
  ).all();
  return c.json({ data: results, catalog: COMMERCE_CATALOG });
});

promotionsRouter.post("/api/promotions/admin", async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const code = normalizePromotionCode(body.code);
  const label = String(body.label ?? "").trim().slice(0, 120);
  const discountPercent = Number(body.discountPercent);
  const discountScope = body.discountScope === "annual_subscription" ? "annual_subscription" : "order";
  const perUserLimit = body.perUserLimit === null || body.perUserLimit === "" ? null : Number(body.perUserLimit ?? 1);
  const maxRedemptions = body.maxRedemptions === null || body.maxRedemptions === "" ? null : Number(body.maxRedemptions);
  const startsAt = body.startsAt ? Number(body.startsAt) : null;
  const expiresAt = body.expiresAt ? Number(body.expiresAt) : null;
  if (!isValidPromotionCode(code) || label.length < 3 || !Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 100)
    return c.json({ error: { code: "invalid_promotion_input" } }, 400);
  if (body.discountScope !== undefined && body.discountScope !== "order" && body.discountScope !== "annual_subscription")
    return c.json({ error: { code: "invalid_discount_scope" } }, 400);
  if (perUserLimit !== null && (!Number.isInteger(perUserLimit) || perUserLimit < 1 || perUserLimit > 100))
    return c.json({ error: { code: "invalid_per_user_limit" } }, 400);
  if (maxRedemptions !== null && (!Number.isInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 1_000_000))
    return c.json({ error: { code: "invalid_max_redemptions" } }, 400);
  if (startsAt && expiresAt && expiresAt <= startsAt) return c.json({ error: { code: "invalid_period" } }, 400);
  const id = crypto.randomUUID();
  const timestamp = now();
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO promotions
           (id,code,label,discount_percent,discount_scope,active,registration_required,per_user_limit,max_redemptions,starts_at,expires_at,created_by,created_at,updated_at)
         VALUES (?,?,?,?,?,1,?,?,?,?,?,?,?,?)`,
      ).bind(id, code, label, discountPercent, discountScope, body.registrationRequired === false ? 0 : 1, perUserLimit, maxRedemptions, startsAt, expiresAt, c.get("userId"), timestamp, timestamp),
      c.env.DB.prepare("INSERT INTO audit_log (user_id,action,meta_json,created_at) VALUES (?,?,?,?)")
        .bind(c.get("userId"), "promotion_created", JSON.stringify({ id, code, discountPercent, discountScope }), timestamp),
    ]);
  } catch (error) {
    if (String(error).toLowerCase().includes("unique")) return c.json({ error: { code: "promotion_code_exists" } }, 409);
    throw error;
  }
  return c.json({ id, code }, 201);
});

promotionsRouter.patch("/api/promotions/admin/:id", async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const active = body.active === true ? 1 : body.active === false ? 0 : null;
  if (active === null) return c.json({ error: { code: "invalid_patch" } }, 400);
  const timestamp = now();
  const result = await c.env.DB.prepare("UPDATE promotions SET active = ?, updated_at = ? WHERE id = ?")
    .bind(active, timestamp, c.req.param("id")).run();
  if (!result.meta.changes) return c.json({ error: { code: "promotion_not_found" } }, 404);
  await c.env.DB.prepare("INSERT INTO audit_log (user_id,action,meta_json,created_at) VALUES (?,?,?,?)")
    .bind(c.get("userId"), "promotion_status_changed", JSON.stringify({ id: c.req.param("id"), active: Boolean(active) }), timestamp).run();
  return c.json({ ok: true });
});
