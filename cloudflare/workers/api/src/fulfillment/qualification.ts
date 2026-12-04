import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings } from "../types";
import { readJsonBodyUpTo } from "../requestBody";
import { publicStudioCategories } from "../../../../../src/features/avyStudio/registry";

const base = "/api/produse/admin/physical/qualification";
const scopes = ["supplier", "division", "service", "variant"] as const;
const target = z.object({
  sku: z.string().min(1).max(100),
  supplier: z.enum(["gelato", "printcom", "printoteca", "printurionline"]),
  key: z.string().min(1).max(100),
  revision: z.coerce.number().int().positive(),
});
const proposal = target
  .extend({
    scope: z.enum(scopes),
    expected: z.number().int().nonnegative(),
    decision: z.enum(["approved", "suspended"]),
    evidence: z.string().trim().min(4).max(240),
    confirmed: z.literal(true),
  })
  .strict();
const latest = `SELECT v.catalog_id,v.revision,v.stage,v.service FROM studio_physical_variant_revisions v
  JOIN commercial_catalog_codes cc ON cc.id=v.catalog_id
  WHERE cc.sku=? AND v.supplier=? AND v.variant_key=? ORDER BY v.revision DESC LIMIT 1`;

async function context(db: D1Database, t: z.infer<typeof target>) {
  const v = await db
    .prepare(latest)
    .bind(t.sku, t.supplier, t.key)
    .first<{
      catalog_id: string;
      revision: number;
      stage: string;
      service: string;
    }>();
  if (!v || v.revision !== t.revision) return;
  const product = publicStudioCategories.find((s) => s.id === v.service);
  if (!product) return;
  const keys = {
    supplier: t.supplier,
    division: product.division,
    service: product.id,
    variant: JSON.stringify([v.catalog_id, t.key, t.revision]),
  };
  return { keys, v };
}
export const qualificationRouter = new Hono<AppBindings>();
qualificationRouter.get(base, async (c) => {
  const parsed = target.safeParse(c.req.query());
  if (!parsed.success)
    return c.json({ error: { code: "invalid_mapping" } }, 400);
  const t = parsed.data;
  const x = await context(c.env.DB, t);
  if (!x) return c.json({ error: { code: "stale_mapping" } }, 409);
  const checks = await Promise.all(
    scopes.map(async (scope) => {
      const row = await c.env.DB.prepare(
        `SELECT revision,decision,evidence,created_at FROM studio_physical_qualifications
      WHERE supplier=? AND scope=? AND scope_key=? ORDER BY revision DESC LIMIT 1`,
      )
        .bind(t.supplier, scope, x.keys[scope])
        .first<{
          revision: number;
          decision: string;
          evidence: string;
          created_at: number;
        }>();
      return {
        scope,
        ...(row ?? {
          revision: 0,
          decision: "pending",
          evidence: "",
          created_at: null,
        }),
      };
    }),
  );
  return c.json({
    checks,
    qualified:
      x.v.stage === "sample_verified" &&
      checks.every((r) => r.decision === "approved"),
  });
});

qualificationRouter.post(base, async (c) => {
  const body = await readJsonBodyUpTo(c.req.raw, 2048);
  const parsed = proposal.safeParse(body.ok ? body.value : null);
  if (!parsed.success)
    return c.json({ error: { code: "invalid_qualification" } }, 400);
  const t = parsed.data,
    x = await context(c.env.DB, t);
  if (!x) return c.json({ error: { code: "stale_mapping" } }, 409);
  if (
    t.scope === "variant" &&
    t.decision === "approved" &&
    x.v.stage !== "sample_verified"
  )
    return c.json({ error: { code: "sample_required" } }, 409);
  const k = x.keys[t.scope];
  const result = await c.env.DB.prepare(
    `INSERT INTO studio_physical_qualifications
    (supplier,scope,scope_key,revision,decision,evidence,actor_id,created_at)
    SELECT ?,?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(revision) FROM studio_physical_qualifications
      WHERE supplier=? AND scope=? AND scope_key=?),0)=?
    AND (SELECT MAX(revision) FROM studio_physical_variant_revisions WHERE catalog_id=? AND supplier=? AND variant_key=?)=?
    ON CONFLICT(supplier,scope,scope_key,revision) DO NOTHING`,
  )
    .bind(
      t.supplier,
      t.scope,
      k,
      t.expected + 1,
      t.decision,
      t.evidence,
      c.get("userId"),
      Date.now(),
      t.supplier,
      t.scope,
      k,
      t.expected,
      x.v.catalog_id,
      t.supplier,
      t.key,
      t.revision,
    )
    .run();
  return result.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "stale_qualification" } }, 409);
});
