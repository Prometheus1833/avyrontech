import { publicStudioCategories } from "../../../../../src/features/avyStudio/registry";
import { qualificationRouter } from "./qualification";
import { Hono } from "hono";
import { z } from "zod";
import { platformRoleForUser } from "../authorization";
import { checkRateLimit } from "../antispam";
import { readJsonBodyUpTo } from "../requestBody";
import type { AppBindings } from "../types";
import {
  physicalUses,
  suppliers, type Supplier,
  pricePhysicalQuote,
  quoteFields,
  rehearsalSteps,
  type QuoteInputs,
  type RehearsalStep,
} from "../../../../../src/shared/studioPhysical";
import { minimumPrintRun } from "../../../../../src/shared/studioPrintBriefs";
import { adapters } from "./providers";

export const physicalRouter = new Hono<AppBindings>();
const base = "/api/produse/admin/physical";
const supplier = z.enum(["gelato", "printcom", "printoteca", "printurionline"]);
physicalRouter.use(base + "/*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  if (!(await platformRoleForUser(c.env.DB, c.get("userId"))))
    return c.json({ error: { code: "forbidden" } }, 403);
  if (c.req.method !== "GET") {
    const limit = await checkRateLimit(c.env.DB, [
      { key: "physical-admin:" + c.get("userId"), limit: 60, windowSec: 600 },
    ]);
    if (!limit.ok) return c.json({ error: { code: "rate_limited" } }, 429);
  }
  await next();
});

physicalRouter.route("/", qualificationRouter);

physicalRouter.get(base + "/suppliers", async c=>{
  const {results}=await c.env.DB.prepare(`SELECT q.supplier,q.decision FROM studio_physical_qualifications q
    WHERE q.scope='supplier' AND q.scope_key=q.supplier
    AND NOT EXISTS(SELECT 1 FROM studio_physical_qualifications n WHERE n.supplier=q.supplier AND n.scope=q.scope AND n.scope_key=q.scope_key AND n.revision>q.revision)`).all<{supplier:string;decision:string}>();
  return c.json({items:(Object.keys(suppliers) as Supplier[]).map(id=>({
    id, channel:adapters[id].channel, source:suppliers[id].source,
    credentialConfigured:id==="gelato" ? !!c.env.STUDIO_GELATO_CATALOG_KEY : id==="printcom" ? !!c.env.STUDIO_PRINTCOM_STAGING_KEY : null,
    technicalLookup:!!adapters[id].getTechnicalDetails,
    decision:results.find(row=>row.supplier===id)?.decision ?? "pending",
    productionOrders:false,
  }))});
});

const publicServices = publicStudioCategories.map(service => service.id);
const publicVariant = `v.service IN (${publicServices.map(() => "?").join(",")})`;

const selectedVariants = `SELECT DISTINCT v.supplier_sku AS key, v.service AS label
    FROM studio_physical_variant_revisions v
    WHERE v.supplier=? AND v.stage!='suspended'
    AND NOT EXISTS (SELECT 1 FROM studio_physical_variant_revisions n
      WHERE n.catalog_id=v.catalog_id AND n.supplier=v.supplier AND n.variant_key=v.variant_key AND n.revision>v.revision)`;

physicalRouter.post(base + "/catalog/:supplier", async (c) => {
  const id = supplier.safeParse(c.req.param("supplier"));
  if (!id.success) return c.json({ error: { code: "unknown_supplier" } }, 400);
  const rows = await c.env.DB.prepare(selectedVariants + " ORDER BY label,key").bind(id.data).all();
  return c.json({ items: rows.results });
});

physicalRouter.post(base + "/catalog/:supplier/:sku/details", async c => {
  const id = supplier.safeParse(c.req.param("supplier"));
  if (!id.success) return c.json({error:{code:"unknown_supplier"}},400);
  const inspect = adapters[id.data].getTechnicalDetails;
  if (!inspect) return c.json({error:{code:"unsupported_capability"}},409);
  const sku = c.req.param("sku") ?? "";
  const mapped = await c.env.DB.prepare(selectedVariants + " AND v.supplier_sku=? AND " + publicVariant + " LIMIT 1").bind(id.data,sku,...publicServices).first();
  if (!mapped) return c.json({error:{code:"unmapped_sku"}},409);
  if (!(id.data === "gelato" ? c.env.STUDIO_GELATO_CATALOG_KEY : c.env.STUDIO_PRINTCOM_STAGING_KEY))
    return c.json({error:{code:"credential_missing"}},503);
  try {
    return c.json(await inspect(c.env,sku,fetch));
  } catch {
    return c.json({error:{code:"specifications_unverified"}},502);
  }
});

physicalRouter.post(base + "/gelato/specifications/:sku", async (c) => {
  if (!c.env.STUDIO_GELATO_CATALOG_KEY)
    return c.json({ error: { code: "credential_missing" } }, 503);
  const sku = c.req.param("sku") ?? "";
  const selected = await c.env.DB.prepare(selectedVariants + " AND v.supplier_sku=? LIMIT 1").bind("gelato", sku).first();
  if (!selected) return c.json({ error: { code: "unmapped_sku" } }, 409);
  const pageCount = c.req.query("pages");
  try {
    const spec = await adapters.gelato.inspectProduct!(c.env, sku, fetch);
    const tiers =
      spec.printable && spec.supportsRomania
        ? await adapters.gelato.pricesRO!(
            c.env,
            sku,
            pageCount === undefined ? undefined : Number(pageCount),
            fetch,
          )
        : [];
    return c.json({ ...spec, tiers });
  } catch {
    return c.json({ error: { code: "specifications_unverified" } }, 422);
  }
});

physicalRouter.post(base + "/printcom/destination-ro", async (c) => {
  if (!c.env.STUDIO_PRINTCOM_STAGING_KEY)
    return c.json({ error: { code: "credential_missing" } }, 503);
  try {
    return c.json({
      staging: true,
      listed: await adapters.printcom.destinationRO!(c.env, fetch),
    });
  } catch {
    return c.json({ error: { code: "destination_unverified" } }, 502);
  }
});

const draft = z
  .object({
    id: z.string().uuid(),
    service: z.string().max(80),
    supplier,
    quantity: z.number().int().min(1).max(100000),
    routing: z
      .object({
        specification: z.string().regex(/^[A-Za-z0-9._-]{1,80}$/),
        days: z.number().int().min(1).max(365),
        quality: z.number().int().min(0).max(100),
        incidentBps: z.number().int().min(0).max(10000),
        available: z.boolean(),
        compatible: z.boolean(),
        whiteLabel: z.boolean(),
        destinationConfirmed: z.boolean(),
      })
      .strict(),
    costs: z.record(z.string(), z.number().int().nonnegative()),
  })
  .strict();

physicalRouter.post(base + "/rehearsals", async (c) => {
  const body = await readJsonBodyUpTo(c.req.raw, 4096);
  const parsed = draft.safeParse(body.ok ? body.value : null);
  if (!parsed.success)
    return c.json({ error: { code: "invalid_estimate" } }, 400);
  const {
    id,
    service,
    supplier: provider,
    quantity,
    costs,
    routing,
  } = parsed.data;
  if (
    !Object.hasOwn(physicalUses, service) ||
    !physicalUses[service as keyof typeof physicalUses] ||
    quantity < (minimumPrintRun(service) ?? 1) ||
    Object.keys(costs).some((key) => !Object.hasOwn(quoteFields, key))
  )
    return c.json({ error: { code: "invalid_estimate" } }, 400);
  const input = Object.fromEntries(
    Object.keys(quoteFields).map((key) => [key, costs[key]]),
  ) as QuoteInputs;
  let result;
  try {
    result = pricePhysicalQuote(input);
  } catch {
    return c.json({ error: { code: "invalid_estimate" } }, 400);
  }
  const now = Date.now(),
    actor = c.get("userId"),
    inputJson = JSON.stringify(input);
  await c.env.DB.prepare(
    `INSERT INTO studio_physical_rehearsals(id,actor_id,service,supplier,quantity,input_json,result_json,created_at,expires_at,routing_json)
    VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
  )
    .bind(
      id,
      actor,
      service,
      provider,
      quantity,
      inputJson,
      JSON.stringify(result),
      now,
      now + 86400000,
      JSON.stringify(routing),
    )
    .run();
  const match = await c.env.DB.prepare(
    "SELECT id FROM studio_physical_rehearsals WHERE id=? AND actor_id=? AND service=? AND supplier=? AND quantity=? AND input_json=? AND routing_json=? AND expires_at>?",
  )
    .bind(
      id,
      actor,
      service,
      provider,
      quantity,
      inputJson,
      JSON.stringify(routing),
      now,
    )
    .first();
  return match
    ? c.json({ id, result })
    : c.json({ error: { code: "estimate_conflict" } }, 409);
});

physicalRouter.get(base + "/rehearsals", async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT (collaborator_id IS NOT NULL) AS assigned,id,service,supplier,quantity,routing_json,result_json,state,revision,expires_at FROM studio_physical_rehearsals WHERE actor_id=? AND expires_at>? ORDER BY created_at DESC,id LIMIT 25",
  )
    .bind(c.get("userId"), Date.now())
    .all<{ result_json: string; routing_json: string }>();
  return c.json({
    items: rows.results.map(({ result_json, routing_json, ...row }) => ({
      ...row,
      routing: JSON.parse(routing_json),
      result: JSON.parse(result_json),
    })),
  });
});

physicalRouter.get(base + "/rehearsals/:id/history", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT r.revision AS current_revision, json_extract(r.result_json,'$.landed') AS estimated,
            a.landed_ron_minor AS actual, e.revision, e.state
       FROM studio_physical_rehearsals r
       LEFT JOIN studio_physical_rehearsal_actuals a ON a.rehearsal_id=r.id
       LEFT JOIN studio_physical_rehearsal_events e ON e.rehearsal_id=r.id
      WHERE r.id=? AND r.actor_id=? AND r.expires_at>?
      ORDER BY e.revision DESC LIMIT 50`,
  ).bind(c.req.param("id"), c.get("userId"), Date.now())
    .all<{ current_revision: number; estimated: number; actual: number | null; revision: number | null; state: RehearsalStep | null }>();
  const row = results[0];
  if (!row) return c.json({ error: { code: "rehearsal_unavailable" } }, 404);
  return c.json({
    revision: row.current_revision,
    estimated: row.estimated,
    actual: row.actual,
    events: results.reverse().flatMap(event => event.state === null ? [] : [{ revision: event.revision, state: event.state }]),
  });
});

physicalRouter.post(base + "/rehearsals/:id/step", async (c) => {
  const body = await readJsonBodyUpTo(c.req.raw, 1024);
  const update = z
    .object({
      from: z.string().max(30),
      to: z.string().max(30),
      revision: z.number().int().nonnegative(),
    })
    .strict()
    .safeParse(body.ok ? body.value : null);
  if (!update.success)
    return c.json({ error: { code: "invalid_transition" } }, 400);
  const { from, to, revision } = update.data;
  if (
    !Object.hasOwn(rehearsalSteps, from) ||
    !(rehearsalSteps[from as RehearsalStep] as readonly string[]).includes(to)
  )
    return c.json({ error: { code: "invalid_transition" } }, 409);
  const changed = await c.env.DB.prepare(
    `UPDATE studio_physical_rehearsals SET state=?,revision=revision+1 WHERE id=? AND actor_id=? AND expires_at>? AND state=? AND revision=?
    AND (json_extract(result_json,'$.marginPassed')=1 OR ?='cancelled')`,
  )
    .bind(
      to,
      c.req.param("id"),
      c.get("userId"),
      Date.now(),
      from,
      revision,
      to,
    )
    .run();
  return changed.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "stale_or_blocked" } }, 409);
});

physicalRouter.post(base + "/rehearsals/:id/assign", async (c) => {
  const body = await readJsonBodyUpTo(c.req.raw, 1024);
  const parsed = z
    .object({
      code: z.string().trim().min(1).max(100),
      confirmed: z.literal(true),
    })
    .strict()
    .safeParse(body.ok ? body.value : null);
  if (!parsed.success)
    return c.json({ error: { code: "confirmation_required" } }, 400);
  const row = await c.env.DB.prepare(
    `UPDATE studio_physical_rehearsals SET (collaborator_id,assigned_account_id)=
    (SELECT a.id,a.account_user_id FROM agency_collaborators a JOIN users u ON a.account_user_id=u.id
    WHERE a.code=? AND a.status='active' AND a.archived_at IS NULL AND u.disabled_at IS NULL AND u.email_verified=1)
    WHERE id=? AND actor_id=? AND expires_at>? AND state='submitted' AND collaborator_id IS NULL
    AND EXISTS(SELECT 1 FROM agency_collaborators a JOIN users u ON a.account_user_id=u.id
    WHERE a.code=? AND a.status='active' AND a.archived_at IS NULL AND u.disabled_at IS NULL AND u.email_verified=1)`,
  )
    .bind(
      parsed.data.code,
      c.req.param("id"),
      c.get("userId"),
      Date.now(),
      parsed.data.code,
    )
    .run();
  return row.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "allocation_unavailable" } }, 409);
});

physicalRouter.post(base + "/rehearsals/:id/reconcile", async (c) => {
  const body = await readJsonBodyUpTo(c.req.raw, 2048);
  const data = z
    .object({
      currency: z.enum(["RON", "EUR"]),
      actualMinor: z.number().int().min(0).max(100000000),
      ronPerUnitMicros: z.number().int().min(1).max(20000000),
    })
    .strict()
    .safeParse(body.ok ? body.value : null);
  if (!data.success) return c.json({ error: { code: "invalid_actuals" } }, 400);
  const { currency, actualMinor, ronPerUnitMicros } = data.data;
  if (currency === "RON" && ronPerUnitMicros !== 1000000)
    return c.json({ error: { code: "invalid_rate" } }, 400);
  const actualRon = Math.round((actualMinor * ronPerUnitMicros) / 1000000);
  const id = c.req.param("id"),
    now = Date.now(),
    actor = c.get("userId");
  await c.env.DB.prepare(
    `INSERT INTO studio_physical_rehearsal_actuals(rehearsal_id,currency,actual_minor,ron_per_unit_micros,landed_ron_minor,created_at)
    SELECT id,?,?,?,?,? FROM studio_physical_rehearsals WHERE id=? AND actor_id=? AND expires_at>? AND state IN ('delivered','refunded')
    ON CONFLICT(rehearsal_id) DO NOTHING`,
  )
    .bind(
      currency,
      actualMinor,
      ronPerUnitMicros,
      actualRon,
      now,
      id,
      actor,
      now,
    )
    .run();
  const result = await c.env.DB.prepare(
    `SELECT a.landed_ron_minor-json_extract(r.result_json,'$.landed') deltaMinor
    FROM studio_physical_rehearsal_actuals a JOIN studio_physical_rehearsals r ON r.id=a.rehearsal_id
    WHERE r.id=? AND r.actor_id=? AND r.expires_at>? AND a.currency=? AND a.actual_minor=? AND a.ron_per_unit_micros=?`,
  )
    .bind(id, actor, now, currency, actualMinor, ronPerUnitMicros)
    .first<{ deltaMinor: number }>();
  return result
    ? c.json(result)
    : c.json({ error: { code: "reconciliation_conflict" } }, 409);
});

const mapping = z
  .object({
    sku: z.string().trim().min(1).max(100),
    supplier,
    service: z.string().max(80),
    key: z.string().regex(/^[A-Za-z0-9._-]{1,80}$/),
    version: z.number().int().min(0).max(100000),
    supplierSku: z.string().trim().min(1).max(250),
    material: z.string().trim().min(1).max(180),
    finish: z.string().trim().min(1).max(120),
    dimensions: z.string().trim().min(1).max(100),
    preset: z.string().regex(/^[A-Za-z0-9._-]{1,120}$/),
    evidence: z.string().trim().min(3).max(180),
    stage: z.enum([
      "documented",
      "sandbox_verified",
      "sample_verified",
      "suspended",
    ]),
  })
  .strict();
const variantSelect = `SELECT cc.sku,cc.accounting_code,v.supplier,v.variant_key,v.service,v.revision,
  v.material,v.finish,v.dimensions,v.supplier_sku,v.preset,v.evidence,v.stage,v.created_at
  FROM studio_physical_variant_revisions v JOIN commercial_catalog_codes cc ON cc.id=v.catalog_id`;

physicalRouter.get(base + "/variants", async (c) => {
  const cursor = c.req.query("before");
  if (cursor && (!/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor)) || Number(cursor) < 1))
    return c.json({error:{code:"invalid_cursor"}},400);
  const statement = c.env.DB.prepare(variantSelect.replace("SELECT cc.sku","SELECT v.rowid AS cursor,cc.sku") +
    ` WHERE NOT EXISTS(SELECT 1 FROM studio_physical_variant_revisions n WHERE n.catalog_id=v.catalog_id AND n.supplier=v.supplier AND n.variant_key=v.variant_key AND n.revision>v.revision)
      ${cursor ? "AND v.rowid < ?" : ""} ORDER BY v.rowid DESC LIMIT 101`);
  const {results} = await (cursor ? statement.bind(Number(cursor)) : statement).all<{cursor:number}>();
  const items = results.slice(0,100);
  return c.json({items, next:results.length > items.length ? items[items.length - 1].cursor : null});
});

physicalRouter.get(base + "/variants/history", async c => {
  const params = z.object({
    sku:mapping.shape.sku, supplier, key:mapping.shape.key, before:z.coerce.number().int().positive().max(100002).default(100002),
  }).safeParse(c.req.query());
  if (!params.success) return c.json({error:{code:"invalid_variant"}},400);
  const {sku, supplier:id, key, before} = params.data;
  const {results} = await c.env.DB.prepare(variantSelect +
    " WHERE cc.sku=? AND v.supplier=? AND v.variant_key=? AND v.revision<? AND " + publicVariant + " ORDER BY v.revision DESC LIMIT 26")
    .bind(sku,id,key,before,...publicServices).all<{revision:number}>();
  const items = results.slice(0,25);
  return c.json({items,next:results.length > items.length ? items[items.length - 1].revision : null});
});

physicalRouter.post(base + "/variants", async (c) => {
  const body = await readJsonBodyUpTo(c.req.raw, 4096);
  const parsed = mapping.safeParse(body.ok ? body.value : null);
  if (!parsed.success)
    return c.json({ error: { code: "invalid_mapping" } }, 400);
  const v = parsed.data;
  if (
    !Object.hasOwn(physicalUses, v.service) ||
    !physicalUses[v.service as keyof typeof physicalUses]
  )
    return c.json({ error: { code: "invalid_service" } }, 400);
  const changed = await c.env.DB.prepare(
    `INSERT INTO studio_physical_variant_revisions
    (catalog_id,supplier,variant_key,revision,service,supplier_sku,material,finish,dimensions,preset,evidence,stage,actor_id,created_at)
    SELECT cc.id,?,?,?,?,?,?,?,?,?,?,?,?,? FROM commercial_catalog_codes cc WHERE cc.sku=? AND cc.entity_type='product' AND length(trim(cc.accounting_code))>0
    AND COALESCE((SELECT MAX(revision) FROM studio_physical_variant_revisions WHERE catalog_id=cc.id AND supplier=? AND variant_key=?),0)=?
    ON CONFLICT(catalog_id,supplier,variant_key,revision) DO NOTHING`,
  )
    .bind(
      v.supplier,
      v.key,
      v.version + 1,
      v.service,
      v.supplierSku,
      v.material,
      v.finish,
      v.dimensions,
      v.preset,
      v.evidence,
      v.stage,
      c.get("userId"),
      Date.now(),
      v.sku,
      v.supplier,
      v.key,
      v.version,
    )
    .run();
  return changed.meta.changes
    ? c.json({ revision: v.version + 1 })
    : c.json({ error: { code: "catalog_code_or_revision_unavailable" } }, 409);
});
