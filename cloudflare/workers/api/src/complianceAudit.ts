import { Hono } from "hono";
import { z } from "zod";
import {
  areaNames,
  previewReport,
  publicPage,
  type AuditReport,
} from "../../../../src/shared/complianceAudit";
import { runAiCore } from "./aiCore";
import { freeTextOutput } from "./freeTextModel";
import { checkRateLimit, clientIp, hashKey, verifyTurnstile } from "./antispam";
import { readJsonBodyUpTo } from "./requestBody";
import { randomHex, sha256 } from "./security";
import { scanPage } from "./complianceEvidence";
import type { AppBindings, Env } from "./types";

export const complianceRouter = new Hono<AppBindings>();
const config = z.object({
  daily_limit: z.number().int().min(1).max(100),
  max_pages: z.number().int().min(1).max(3),
  ai: z.union([z.literal(0), z.literal(1)]),
  price: z.number().int().min(0).max(1000000),
  revision: z.number().int().nonnegative(),
});
const settings = (db: D1Database) =>
  db
    .prepare(
      "SELECT daily_limit,max_pages,ai,price,revision FROM compliance_settings WHERE id=1",
    )
    .first<z.infer<typeof config>>();
const scanInput = z
  .object({
    url: z.string().max(1024),
    pages: z.array(z.string().max(1024)).max(2),
    lang: z.enum(["ro", "en"]),
    token: z.string().min(1).max(2048),
    company_url: z.literal(""),
  })
  .strict();
const day = 86400_000;
async function input(req: Request) {
  const result = await readJsonBodyUpTo(req, 8192);
  return result.ok ? result.value : null;
}
function fail(code: string) {
  return { error: { code } };
}

async function summary(report: AuditReport, env: Env, ai: boolean) {
  const view = previewReport(report),
    ro = report.lang === "ro";
  const host = new URL(view.url).hostname,
    count = report.pages.filter((p) => p.lab || p.html || p.structure).length;
  const name = report.pages[0].title;
  const intro =
    (name ? name + " · " : "") +
    (ro
      ? `Pentru ${host} avem măsurători pe ${count} din ${report.pages.length} pagini selectate. Am identificat ${view.counts.urgent} constatări urgente și ${view.counts.moderate} moderate.`
      : `For ${host}, measurements cover ${count} of ${report.pages.length} selected pages. We identified ${view.counts.urgent} urgent and ${view.counts.moderate} moderate findings.`);
  const areas = view.sections
    .filter((s) => s.findings.length)
    .sort((a, b) => (a.score ?? 100) - (b.score ?? 100));
  if (!areas.length) return intro;
  const priorityAreas = areas.filter((s) =>
    s.findings.some((f) => f.severity === "urgent"),
  );
  const choices = priorityAreas.length ? priorityAreas : areas;
  let focus = choices[0];
  if (ai && env.AI && choices.length > 1) {
    // AVY sees aggregate signals only. Its response can select an observed focus, never invent a finding.
    const prompt =
      "Select the most useful first remediation area. Reply with the area ID only. " +
      JSON.stringify(
        choices.map((s) => ({
          id: s.area,
          score: s.score,
          priorities: s.findings.map((f) => f.severity),
        })),
      );
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        runAiCore({
          env,
          agentSlug: "avy",
          operation: "compliance_audit_priority",
          priority: "user",
          freeOnly: true,
          requestedMaxTokens: 64,
          promptCharacters: prompt.length,
          idempotencyKey: crypto.randomUUID(),
          input: { messages: [{ role: "user", content: prompt }] },
        }),
        new Promise<null>((r) => {
          timer = setTimeout(() => r(null), 3500);
        }),
      ]);
      if (result)
        focus =
          choices.find(
            (s) => s.area === freeTextOutput(result.output).trim(),
          ) || focus;
    } catch {
      /* The same evidence remains available when the free model is busy. */
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    intro +
    (ro ? " Prima direcție de lucru este " : " Start with ") +
    areaNames[focus.area][report.lang].toLocaleLowerCase() +
    "."
  );
}
complianceRouter.get("/api/public/compliance/offer", async (c) => {
  const cfg = await settings(c.env.DB);
  return cfg
    ? c.json({ maxPages: cfg.max_pages, price: cfg.price })
    : c.json(fail("unavailable"), 503);
});
complianceRouter.post("/api/public/compliance/scan", async (c) => {
  const deadline = Date.now() + 54_000;
  const parsed = scanInput.safeParse(await input(c.req.raw));
  if (!parsed.success) return c.json(fail("invalid_scan"), 400);
  const data = parsed.data;
  let urls: string[];
  try {
    const first = publicPage(data.url);
    urls = [
      ...new Set([first, ...data.pages.map((page) => publicPage(page, first))]),
    ];
  } catch {
    return c.json(fail("invalid_url"), 400);
  }
  const cfg = await settings(c.env.DB);
  if (!cfg) return c.json(fail("unavailable"), 503);
  if (urls.length > cfg.max_pages)
    return c.json({ ...fail("page_limit"), limit: cfg.max_pages }, 400);
  const ip = clientIp(c.req.raw);
  const throttle = await checkRateLimit(c.env.DB, [
    { key: "audit-ip:" + (await hashKey(ip)), limit: 8, windowSec: 3600 },
  ]);
  if (!throttle.ok) return c.json(fail("rate_limited"), 429);
  if (
    !c.env.TURNSTILE_SECRET ||
    !(
      await verifyTurnstile(c.env.TURNSTILE_SECRET, data.token, ip, {
        expectedAction: "compliance-scan",
        signal: AbortSignal.timeout(6000),
        allowedHostnames: c.env.TURNSTILE_ALLOWED_HOSTNAMES,
      })
    ).ok
  )
    return c.json(fail("challenge"), 403);
  const quota = await checkRateLimit(c.env.DB, [
    {
      key: "audit-host:" + (await hashKey(new URL(urls[0]).hostname)),
      limit: 8,
      windowSec: 3600,
    },
    { key: "audit-day", limit: cfg.daily_limit, windowSec: 86400 },
  ]);
  if (!quota.ok) return c.json(fail("rate_limited"), 429);
  const signal = AbortSignal.timeout(Math.max(1, deadline - Date.now()));
  const pages = await Promise.all(
    urls.map(async (url) => {
      const free = await checkRateLimit(c.env.DB, [
        { key: "audit-metadata-day", limit: 45, windowSec: 86400 },
      ]);
      return scanPage(url, data.lang, c.env.PAGESPEED_API_KEY, signal, free.ok);
    }),
  );
  if (!pages.some((p) => p.lab || p.html || p.structure))
    return c.json(fail("no_measurements"), 503);
  const report: AuditReport = {
    pages,
    summary: "",
    at: Date.now(),
    lang: data.lang,
  };
  report.summary = await summary(report, c.env, false);
  const id = crypto.randomUUID(),
    receipt = randomHex(32);
  const sellable = pages.every(
    (p) =>
      p.lab &&
      p.scores.lab !== null &&
      p.scores.access !== null &&
      p.scores.standards !== null,
  );
  await c.env.DB.prepare(
    "INSERT INTO compliance_reports(id,receipt_hash,report,created_at,sellable) VALUES(?,?,?,?,?)",
  )
    .bind(
      id,
      await sha256(receipt),
      JSON.stringify(report),
      report.at,
      Number(sellable),
    )
    .run();
  return c.json(
    {
      id,
      receipt,
      preview: previewReport(report),
      price: sellable ? cfg.price : 0,
    },
    201,
  );
});
complianceRouter.post("/api/public/compliance/:id/prepare", async (c) => {
  const parsed = z
    .object({ receipt: z.string().regex(/^[a-f0-9]{64}$/) })
    .safeParse(await input(c.req.raw));
  if (!parsed.success) return c.json(fail("invalid_receipt"), 400);
  const id = c.req.param("id"),
    hash = await sha256(parsed.data.receipt);
  const row = await c.env.DB.prepare(
    "UPDATE compliance_reports SET prepared=1 WHERE id=? AND receipt_hash=? AND prepared=0 AND created_at>? RETURNING report",
  )
    .bind(id, hash, Date.now() - day)
    .first<{ report: string }>();
  if (!row) return c.json(fail("already_prepared_or_expired"), 409);
  const report = JSON.parse(row.report) as AuditReport;
  report.summary = await summary(
    report,
    c.env,
    (await settings(c.env.DB))?.ai === 1,
  );
  await c.env.DB.prepare(
    "UPDATE compliance_reports SET report=json_set(report,'$.summary',?) WHERE id=?",
  )
    .bind(report.summary, id)
    .run();
  return c.json({ summary: report.summary });
});
complianceRouter.post("/api/compliance/account/:id/claim", async (c) => {
  const body = z
    .object({ receipt: z.string().regex(/^[a-f0-9]{64}$/) })
    .safeParse(await input(c.req.raw));
  if (!body.success) return c.json(fail("invalid_receipt"), 400);
  const owner = c.get("userId");
  const changed = await c.env.DB.prepare(
    "UPDATE compliance_reports SET owner=? WHERE id=? AND receipt_hash=? AND ((owner IS NULL AND created_at>?) OR owner=?) RETURNING id",
  )
    .bind(
      owner,
      c.req.param("id"),
      await sha256(body.data.receipt),
      Date.now() - day,
      owner,
    )
    .first();
  return changed ? c.json({ ok: true }) : c.json(fail("not_found"), 404);
});
complianceRouter.get("/api/compliance/account/reports", async (c) => {
  const rows = await c.env.DB.prepare(
    "SELECT id,created_at,json_extract(report,'$.pages[0].url') AS url FROM compliance_reports WHERE owner=? ORDER BY created_at DESC LIMIT 100",
  )
    .bind(c.get("userId"))
    .all();
  return c.json({ reports: rows.results });
});
complianceRouter.get("/api/compliance/account/:id", async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT r.report,r.sellable,r.order_id,o.status,o.total_cents, EXISTS(SELECT 1 FROM checkout_receipts cr WHERE cr.order_id=o.id AND cr.refunded_at IS NULL) AS settled FROM compliance_reports r LEFT JOIN commerce_orders o ON o.id=r.order_id AND o.user_id=r.owner WHERE r.id=? AND r.owner=?`,
  )
    .bind(c.req.param("id"), c.get("userId"))
    .first<{
      report: string;
      sellable: number;
      order_id: string | null;
      status: string | null;
      settled: number;
      total_cents: number | null;
    }>();
  if (!row) return c.json(fail("not_found"), 404);
  const report = JSON.parse(row.report) as AuditReport;
  return c.json({
    ...(c.env.WEBMETRY_UI==="true"&&c.env.APP_ENV==="production"?{webmetry:true}:{}),
    preview: previewReport(report),
    report: row.status === "paid" && row.settled ? report : null,
    orderId: row.order_id,
    price:
      row.total_cents ??
      (row.sellable ? (await settings(c.env.DB))?.price || 0 : 0),
  });
});
complianceRouter.post("/api/compliance/account/:id/order", async (c) => {
  const parsed = z
    .object({ price: z.number().int().positive() })
    .safeParse(await input(c.req.raw));
  if (!parsed.success) return c.json(fail("invalid_price"), 400);
  const owner = c.get("userId"),
    id = c.req.param("id"),
    price = parsed.data.price,
    at = Date.now();
  const line = {
    id,
    sku: "avy-compliance-report",
    name: "Raport audit conformitate AVYRON",
    type: "service",
    quantity: 1,
    unitPriceCents: price,
    lineTotalCents: price,
  };
  // One stable order per report, with the displayed amount checked inside the write transaction.
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,created_at,updated_at)
      SELECT r.id,r.owner,?,?,?,?,? FROM compliance_reports r, compliance_settings s WHERE r.id=? AND r.owner=? AND r.sellable=1 AND r.order_id IS NULL AND s.id=1 AND s.price=? ON CONFLICT(id) DO NOTHING`,
    ).bind(JSON.stringify([line]), price, price, at, at, id, owner, price),
    c.env.DB.prepare(
      "UPDATE compliance_reports SET order_id=id WHERE id=? AND owner=? AND order_id IS NULL AND EXISTS(SELECT 1 FROM commerce_orders WHERE id=? AND user_id=? AND total_cents=? AND json_extract(items_json,'$[0].sku')='avy-compliance-report')",
    ).bind(id, owner, id, owner, price),
  ]);
  const row = await c.env.DB.prepare(
    "SELECT order_id FROM compliance_reports WHERE id=? AND owner=? AND order_id IS NOT NULL",
  )
    .bind(id, owner)
    .first<{ order_id: string }>();
  return row
    ? c.json({ orderId: row.order_id })
    : c.json(fail("offer_unavailable"), 409);
});
complianceRouter.get("/api/admin/compliance/settings", async (c) =>
  c.json(await settings(c.env.DB)),
);
complianceRouter.put("/api/admin/compliance/settings", async (c) => {
  const parsed = config.safeParse(await input(c.req.raw));
  if (!parsed.success) return c.json(fail("invalid_settings"), 400);
  const v = parsed.data;
  const row = await c.env.DB.prepare(
    "UPDATE compliance_settings SET daily_limit=?,max_pages=?,ai=?,price=?,revision=revision+1 WHERE id=1 AND revision=? RETURNING daily_limit,max_pages,ai,price,revision",
  )
    .bind(v.daily_limit, v.max_pages, v.ai, v.price, v.revision)
    .first();
  return row ? c.json(row) : c.json(fail("settings_changed"), 409);
});
