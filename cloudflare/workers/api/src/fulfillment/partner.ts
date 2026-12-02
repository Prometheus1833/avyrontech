import { Hono } from "hono";
import { z } from "zod";
import type { AppBindings } from "../types";
import { collaboratorAccountSql } from "../collaboratorPolicy";
import { readJsonBodyUpTo } from "../requestBody";
import { checkRateLimit } from "../antispam";

export const productionPartner = new Hono<AppBindings>();
const base = "/api/collaborations/production/rehearsals";
const assigned = `assigned_account_id=? AND expires_at>? AND EXISTS(SELECT 1 FROM agency_collaborators c JOIN users u ON u.id=c.account_user_id
 WHERE c.id=studio_physical_rehearsals.collaborator_id AND u.disabled_at IS NULL AND u.email_verified=1 AND c.status='active' AND ${collaboratorAccountSql()})`;
const scope = (user: string) => [user, Date.now(), user, user, user];
productionPartner.get(base, async (c) => {
  c.header("Cache-Control", "private, no-store");
  const rows = await c.env.DB.prepare(
    `SELECT id,service,quantity,state,revision FROM studio_physical_rehearsals WHERE ${assigned} ORDER BY created_at DESC LIMIT 25`,
  )
    .bind(...scope(c.get("userId")))
    .all();
  return c.json({ items: rows.results });
});
const steps = {
  submitted: "accepted",
  accepted: "in_production",
  in_production: "quality_control",
  quality_control: "shipped",
  shipped: "delivered",
} as const;
productionPartner.post(base + "/:id", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const user = c.get("userId");
  const rate = await checkRateLimit(c.env.DB, [
    { key: "physical-partner:" + user, limit: 30, windowSec: 600 },
  ]);
  if (!rate.ok) return c.json({ error: { code: "rate_limited" } }, 429);
  const body = await readJsonBodyUpTo(c.req.raw, 1024);
  const parsed = z
    .object({
      from: z.enum([
        "submitted",
        "accepted",
        "in_production",
        "quality_control",
        "shipped",
      ]),
      revision: z.number().int().nonnegative(),
    })
    .strict()
    .safeParse(body.ok ? body.value : null);
  if (!parsed.success)
    return c.json({ error: { code: "invalid_transition" } }, 400);
  const { from, revision } = parsed.data;
  const update = await c.env.DB.prepare(
    `UPDATE studio_physical_rehearsals SET state=?,revision=revision+1 WHERE id=? AND state=? AND revision=? AND ${assigned}`,
  )
    .bind(steps[from], c.req.param("id"), from, revision, ...scope(user))
    .run();
  return update.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "allocation_unavailable" } }, 409);
});

productionPartner.get(base + "/:id/worksheet", async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT id,service,quantity,json_extract(routing_json,'$.specification') specification,state FROM studio_physical_rehearsals WHERE id=? AND ${assigned}`,
  )
    .bind(c.req.param("id"), ...scope(c.get("userId")))
    .first<{
      id: string;
      service: string;
      quantity: number;
      specification: string;
      state: string;
    }>();
  c.header("Cache-Control", "private, no-store");
  if (!row) return c.json({ error: { code: "allocation_unavailable" } }, 404);
  const fields = [
    "AVYRON-TEST",
    row.id,
    row.service,
    String(row.quantity),
    row.specification,
    row.state,
  ];
  const cells = fields.map(
    (v) => '"' + (/^[=+@-]/.test(v) ? "'" : "") + v.replace(/"/g, '""') + '"',
  );
  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header(
    "Content-Disposition",
    'attachment; filename="avy-production-rehearsal.csv"',
  );
  return c.body(
    "\uFEFFmode,id,service,quantity,specification,state\r\n" +
      cells.join(",") +
      "\r\n",
  );
});
