import { z } from "zod";
import {
  type PlanInput,
  type Policy,
  type DocumentView,
  compare,
  type Page,
  type Check,
} from "../../../../../src/shared/webmetry";
import { rules, interpret } from "../../../../../src/shared/webmetryRules";
import { allowed, property, pro, unlocked, month } from "./commerce";
import { discover, measure } from "./engine";
import { type Probe, resolve } from "./probe";
import { sha256, randomHex } from "../security";
import { guarded } from "./gateway";

const phrase = z.string().trim().min(5).max(250);
const copy = z.object({ ro: phrase, en: phrase }).strict();
export const schema = z
  .object({
    engine: z.boolean(),
    anonymous: z.boolean(),
    sales: z.boolean(),
    pro: z.boolean(),
    sharing: z.boolean(),
    monitoring: z.boolean(),
    integrations: z.boolean(),
    extended: z.boolean(),
    monthly: z.number().int().min(1).max(4),
    sample: z.number().int().min(3).max(25),
    parallel: z.number().int().min(1).max(3),
    stopped: z
      .array(
        z.enum(["lab", "field", "render", "inspection", "analytics", "bing"]),
      )
      .max(6)
      .optional(),
    unavailablePlans: z
      .array(z.enum(["report", "annual", "lifetime"]))
      .max(3)
      .optional(),
    disabled: z
      .array(
        z
          .string()
          .refine(
            (k) =>
              Object.hasOwn(rules, k) &&
              !["http", "route", "lcp", "keyboard"].includes(k),
          ),
      )
      .max(15),
    rules: z.record(
      z.string().refine((k) => Object.hasOwn(rules, k)),
      copy.extend({ severity: z.number().int().min(1).max(4) }),
    ),
    copy: z.partialRecord(z.enum(["subtitle", "example"]), copy),
  })
  .strict();
export async function policy(
  db: D1Database,
  version?: number,
): Promise<Policy> {
  const row = await db
    .prepare(
      "SELECT config,revision FROM webmetry_policy WHERE revision<=? ORDER BY revision DESC LIMIT 1",
    )
    .bind(version ?? 2147483647)
    .first<{ config: string; revision: number }>();
  if (!row || (version && row.revision !== version)) throw Error("policy");
  return { ...schema.parse(JSON.parse(row.config)), revision: row.revision };
}
export type Run = {
  lease: string | null;
  id: string;
  owner: string | null;
  project: string | null;
  previous: string | null;
  revision: number;
  stage: number;
  plan: string;
  data: string;
  state: string;
  scope: string | null;
  scheduled: number;
  attempts: number;
  reason: string | null;
  created: number;
  updated: number;
  brand: string | null;
  monitor_at: number | null;
  monitor_rule: string | null;
  alert: string | null;
};
export type Snapshot = {
  pages?: Page[];
  checks?: Check[];
  report?: DocumentView;
};
export async function reserve(
  db: D1Database,
  cfg: Policy,
  plan: PlanInput,
  hash: string,
  owner: string | null,
  project: string | null,
  parent?: Run,
  scope?: string,
  scheduled = false,
) {
  const now = Date.now(),
    id = crypto.randomUUID(),
    originHash = await sha256(new URL(plan.urls[0]).hostname);
  const prior = await db
    .prepare(
      "SELECT id,owner,plan,created FROM webmetry_runs WHERE receipt_hash=?",
    )
    .bind(hash)
    .first<Run>();
  if (prior)
    return prior.owner === owner &&
      prior.plan === JSON.stringify(plan) &&
      now - prior.created < 86400000
      ? prior.id
      : null;
  const inserted = await db
    .prepare(
      `INSERT INTO webmetry_runs(id,receipt_hash,owner,project,previous,revision,plan,stage,due,created,updated,origin_hash,scope,scheduled)
 SELECT ?,?,?,?,?,?,?,1,?,?,?,?,?,? FROM compliance_settings WHERE id=1 AND max_pages>=?
 AND ?=(SELECT max(revision) FROM webmetry_policy)
 AND (SELECT count(*) FROM webmetry_runs WHERE state IN ('running','queued'))<?
 AND (SELECT count(*) FROM webmetry_runs WHERE origin_hash=? AND created>?)<8
 AND (SELECT count(*) FROM webmetry_runs WHERE created>?)<daily_limit
 ON CONFLICT DO NOTHING RETURNING id`,
    )
    .bind(
      id,
      hash,
      owner,
      project,
      parent?.id ?? null,
      cfg.revision,
      JSON.stringify(plan),
      now,
      now,
      now,
      originHash,
      scope ?? null,
      Number(scheduled),
      plan.urls.length,
      cfg.revision,
      cfg.parallel,
      originHash,
      now - 3600000,
      now - 86400000,
    )
    .first();
  if (!inserted) return null;
  await db
    .prepare(
      "INSERT INTO webmetry_log(id,run,stage,attempt,started,ended,state,provider) VALUES(?,?,0,1,?,?,'done','D1')",
    )
    .bind(crypto.randomUUID(), id, now, now)
    .run();
  return id;
}
export async function retry(
  db: D1Database,
  cfg: Policy,
  run: Run,
  rule: string,
  probe: Probe,
  scheduled = false,
) {
  const plan = JSON.parse(run.plan) as PlanInput;
  if (
    !cfg.engine ||
    !run.owner ||
    !(await allowed(db, run.owner, run.project)) ||
    !(await unlocked(db, run.owner, run.id)) ||
    !Object.hasOwn(rules, rule) ||
    (plan.extended &&
      (!cfg.extended ||
        !cfg.pro ||
        !(await property(db, run.owner, run.project, plan.urls[0]))))
  )
    return null;
  await resolve(probe, plan.urls[0], AbortSignal.timeout(3000));
  return reserve(
    db,
    cfg,
    plan,
    await sha256(randomHex()),
    run.owner,
    run.project,
    run,
    rule,
    scheduled,
  );
}
export async function step(db: D1Database, probe: Probe, id: string) {
  const cfg = await policy(db),
    now = Date.now(),
    lease = crypto.randomUUID();
  if (!cfg.engine) return false;
  const row = await db
    .prepare(
      `UPDATE webmetry_runs SET lease=?,state='running',updated=?,due=?,attempts=attempts+1
 WHERE id=? AND state IN ('queued','running') AND due<=? AND attempts<3 RETURNING *`,
    )
    .bind(lease, now, now + 60000, id, now)
    .first<Run>();
  if (!row) return false;
  const plan = JSON.parse(row.plan) as PlanInput,
    version = await policy(db, row.revision);
  const data = JSON.parse(row.data) as Snapshot;
  const provider = ["D1", "HTML", "PSI / CrUX", "rules", "D1"][row.stage];
  await db
    .prepare(
      "INSERT INTO webmetry_log(id,run,stage,attempt,started,state,provider) VALUES(?,?,?,?,?,'running',?)",
    )
    .bind(lease, id, row.stage, row.attempts, now, provider)
    .run();
  let state = "queued",
    stage = row.stage,
    calls = 0,
    reason: string | null = null,
    alert: string | null = null;
  const signal = AbortSignal.timeout(20000);
  try {
    if (
      row.owner
        ? !(await allowed(db, row.owner, row.project))
        : !cfg.anonymous || now - row.created >= 86400000
    )
      throw Error("access");
    if (
      row.previous &&
      row.scope &&
      row.owner &&
      !(await db
        .prepare(
          "SELECT 1 FROM webmetry_runs WHERE id=? AND owner=? AND project IS ?",
        )
        .bind(row.previous, row.owner, row.project)
        .first())
    )
      throw Error("access");
    if (
      row.previous &&
      (!row.owner || !(await unlocked(db, row.owner, row.previous)))
    )
      throw Error("access");
    if (
      plan.extended &&
      (!cfg.extended ||
        !cfg.pro ||
        !row.owner ||
        !(await pro(db, row.owner)) ||
        !(await property(db, row.owner, row.project, plan.urls[0])))
    )
      throw Error("access");
    if (
      row.scheduled &&
      (!cfg.monitoring ||
        !cfg.pro ||
        !row.owner ||
        !(await pro(db, row.owner)) ||
        !(await property(db, row.owner, row.project, plan.urls[0])) ||
        !(await db
          .prepare(
            "SELECT 1 FROM webmetry_runs WHERE id=? AND monitor_rule=? AND monitor_at IS NOT NULL",
          )
          .bind(row.previous, row.scope)
          .first()))
    )
      throw Error("access");
    const metered = guarded(db, row, probe, [
      ...(cfg.stopped || []),
      ...(version.stopped || []),
      // A focused retest only invokes providers that can supply this rule.
      ...(row.scope
        ? ["lab", "render", "field", "analytics", "inspection", "bing"].filter(
            (key) =>
              key !==
              (row.scope === "vitals"
                ? "field"
                : row.scope === "rendering"
                  ? "render"
                  : ["lcp", "contrast"].includes(row.scope!)
                    ? "lab"
                    : null),
          )
        : []),
    ]);
    if (stage === 1) {
      const res = await discover(
        plan,
        {
          ...version,
          integrations: cfg.integrations && version.integrations,
          sample: Math.min(version.sample, cfg.sample),
        },
        metered.probe,
        signal,
      );
      data.pages = res.pages;
      data.checks = res.checks;
      calls = res.calls + metered.calls();
    } else if (stage === 2) {
      if (cfg.integrations && version.integrations)
        await measure(
          { pages: data.pages!, checks: data.checks! },
          plan,
          metered.probe,
          signal,
        );
      calls = metered.calls();
    } else if (stage === 3) {
      data.report = interpret(
        data.pages!,
        data.checks!,
        plan.goal,
        version,
        now,
      );
      delete data.pages;
      delete data.checks;
    } else if (stage === 4) {
      const report = data.report!;
      state = report.pages.some(
        (p) =>
          p.reason ||
          (p.deep &&
            (!row.scope || ["contrast", "lcp"].includes(row.scope)) &&
            !p.lab?.mobile) ||
          (p.deep && row.scope === "vitals" && !p.field?.mobile) ||
          (p.deep && row.scope === "rendering" && !p.rendered),
      )
        ? "partial"
        : "ready";
      if (state === "partial") reason = "coverage";
      if (row.previous && row.owner) {
        const prev = await db
          .prepare("SELECT data FROM webmetry_runs WHERE owner=? AND id=?")
          .bind(row.owner, row.previous)
          .first<{ data: string }>();
        if (!prev) throw Error("access");
        const changes = compare(
          JSON.parse(prev.data).report,
          report,
          row.scope ?? undefined,
        );
        alert =
          changes.find((x) => ["fixed", "new"].includes(x.change))?.change ??
          null;
      }
    } else throw Error("stage");
    if (stage < 4) stage++;
  } catch (error) {
    reason =
      error instanceof Error && error.message === "access"
        ? "access"
        : "provider";
    state = row.attempts >= 3 || reason === "access" ? "review" : "queued";
  }
  const end = Date.now(),
    delay = reason && state === "queued" ? 30000 * 2 ** (row.attempts - 1) : 0;
  const writes = [
    db
      .prepare(
        "UPDATE webmetry_log SET ended=?,state=?,calls=?,reason=? WHERE id=? AND EXISTS(SELECT 1 FROM webmetry_runs WHERE id=? AND lease=?)",
      )
      .bind(end, reason ? state : "done", calls, reason, lease, id, lease),
    db
      .prepare(
        "UPDATE webmetry_runs SET stage=?,state=?,updated=?,due=?,data=?,lease=NULL,reason=?,attempts=?,alert=? WHERE id=? AND lease=? AND state='running'",
      )
      .bind(
        stage,
        state,
        end,
        end + delay,
        JSON.stringify(data),
        reason,
        reason ? row.attempts : 0,
        alert,
        id,
        lease,
      ),
  ];
  if (row.previous && row.owner && ["partial", "ready"].includes(state))
    writes.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO webmetry_usage SELECT n.id,n.owner,u.source_order,?,0,? FROM webmetry_runs n JOIN webmetry_usage u ON u.run=n.previous AND u.owner=n.owner WHERE n.id=? AND n.state IN ('partial','ready')`,
        )
        .bind(month().period, end, id),
    );
  await db.batch(writes);
  return state === "queued" && !delay;
}
export async function drain(db: D1Database, probe: Probe) {
  const now = Date.now();
  await db
    .prepare(
      "UPDATE webmetry_runs SET state='review',reason='interrupted',lease=NULL WHERE state='running' AND due<=? AND attempts>=3",
    )
    .bind(now)
    .run();
  await db.batch([
    db
      .prepare(
        "UPDATE webmetry_measurements SET state='review' WHERE state='reserved' AND created<?",
      )
      .bind(now - 60000),
    db
      .prepare(
        "UPDATE webmetry_measurements SET result=NULL WHERE result IS NOT NULL AND expires<=?",
      )
      .bind(now),
  ]);
  const due = await db
    .prepare(
      "SELECT id FROM webmetry_runs WHERE state IN ('queued','running') AND due<=? ORDER BY due LIMIT 2",
    )
    .bind(now)
    .all<{ id: string }>();
  for (const { id } of due.results)
    for (let i = 0; i < 4; i++) {
      if (!(await step(db, probe, id))) break;
    }
  const cfg = await policy(db);
  if (cfg.engine && cfg.monitoring && cfg.pro) {
    const r = await db
      .prepare(
        "SELECT * FROM webmetry_runs WHERE monitor_at<=? ORDER BY monitor_at LIMIT 1",
      )
      .bind(now)
      .first<Run>();
    if (
      r?.owner &&
      r.monitor_rule &&
      (await pro(db, r.owner)) &&
      (await property(db, r.owner, r.project, JSON.parse(r.plan).urls[0]))
    ) {
      const claim = await db
        .prepare(
          "UPDATE webmetry_runs SET monitor_at=? WHERE id=? AND monitor_at=? AND monitor_rule=? RETURNING id",
        )
        .bind(now + 7 * 86400000, r.id, r.monitor_at, r.monitor_rule)
        .first();
      if (claim) await retry(db, cfg, r, r.monitor_rule, probe, true);
    } else if (r) {
      // An expired authorization must not starve other projects in the scheduled batch.
      await db
        .prepare(
          "UPDATE webmetry_runs SET monitor_at=NULL,monitor_rule=NULL WHERE id=? AND monitor_at=?",
        )
        .bind(r.id, r.monitor_at)
        .run();
    }
  }
}
export { isolatedTransport } from "./gateway";
