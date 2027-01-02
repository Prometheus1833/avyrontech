import type { Env } from "../types";
import type { Lang } from "../../../../../src/shared/webmetry";
import { readiness } from "./activation";
import { notifyReport } from "./delivery";
import type { deliverMail } from "../mailer";

export async function scheduleReport(
  env: Env,
  run: string,
  owner: string,
  lang: Lang,
  order?: string,
) {
  if (!readiness(env).email) return;
  // A notice is bound to the exact purchase or credit. Do not backfill old sales on enablement.
  await env.DB.prepare(
    `INSERT INTO webmetry_notice_jobs(run,owner,lang,source_order,created)
 SELECT id,owner,?,coalesce(?,(SELECT source_order FROM webmetry_usage WHERE run=r.id AND owner=r.owner)),?
 FROM webmetry_runs r WHERE r.id=? AND r.owner=? AND
 (EXISTS(SELECT 1 FROM webmetry_orders WHERE order_id=? AND run=r.id AND owner=r.owner AND sku='webmetry-report-v1')
 OR (? IS NULL AND EXISTS(SELECT 1 FROM webmetry_usage WHERE run=r.id AND owner=r.owner AND units=1)))
 ON CONFLICT(run) DO NOTHING`,
  )
    .bind(
      lang,
      order || null,
      Date.now(),
      run,
      owner,
      order || null,
      order || null,
    )
    .run();
}
export async function drainNotices(
  env: Env,
  send: typeof deliverMail,
  order?: string,
) {
  if (!readiness(env).email) return;
  const rows = await env.DB.prepare(
    `SELECT j.run,j.owner,j.lang FROM webmetry_notice_jobs j
 JOIN checkout_receipts cr ON cr.order_id=j.source_order AND cr.refunded_at IS NULL
 JOIN commerce_orders o ON o.id=cr.order_id AND o.status='paid' AND o.user_id=j.owner
 LEFT JOIN webmetry_deliveries d ON d.run=j.run
 WHERE d.run IS NULL AND j.created>? AND (? IS NULL OR j.source_order=?) ORDER BY j.created LIMIT 5`,
  )
    .bind(Date.now() - 86400000, order || null, order || null)
    .all<{ run: string; owner: string; lang: Lang }>();
  for (const r of rows.results) {
    await notifyReport(env.DB, r.run, r.owner, r.lang, async (message) => {
      if (message.to !== env.WEBMETRY_TEST_RECIPIENT) return false;
      const html = message.text
        .split("\n\n")
        .map(
          (p) =>
            "<p>" +
            p
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;") +
            "</p>",
        )
        .join("");
      const result = await send(env, {
        ...message,
        html,
        subject: "[TEST] " + message.subject,
      });
      return result.delivered;
    });
  }
}
