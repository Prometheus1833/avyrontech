import { z } from "zod";
import type { Env } from "./types";
import { AVYRON_EDITORIAL_RETENTION_MS } from "./aiProjectPolicy";
import {
  metaPublishingConfigured,
  resolveMetaPublishingAccount,
} from "./metaSocialConnection";

type Channel = "facebook" | "instagram";
type Account = NonNullable<
  Awaited<ReturnType<typeof resolveMetaPublishingAccount>>
>;
const MINUTE = 60_000;
const CRON_INTERVAL = 15 * MINUTE;
// These same predicates govern the preview read, the atomic scheduling/claim writes
// and the final Instagram submission after processing the private container.
const eligibleMaterial = `i.project_id=? AND i.id=? AND i.updated_at=? AND i.status='approved'
  AND i.approved_at IS NOT NULL AND i.approved_by IS NOT NULL AND i.archived_at IS NULL
  AND i.external_post_id IS NULL AND i.expires_at>? AND i.created_at>?
  AND EXISTS(SELECT 1 FROM ai_projects p JOIN ai_social_policies s ON s.project_id=p.id
             WHERE p.id=i.project_id AND p.status NOT IN('paused','archived') AND s.status='active')
  AND EXISTS(SELECT 1 FROM json_each(i.channels_json) WHERE value=?)
  AND NOT EXISTS(SELECT 1 FROM ai_social_variants v WHERE v.content_id=i.id AND v.channel=?
                 AND (v.remote_id IS NOT NULL OR v.status IN('scheduled','published')))`;
function eligibilityArgs(
  project: string,
  content: string,
  revision: number,
  at: number,
  channel: Channel,
) {
  return [
    project,
    content,
    revision,
    at,
    at - AVYRON_EDITORIAL_RETENTION_MS,
    channel,
    channel,
  ];
}

const publicImage = z
  .string()
  .url()
  .max(2048)
  .refine((raw) => {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return false;
    }
    return (
      url.protocol === "https:" && !url.username && !url.password && !url.hash
    );
  });
export const metaDeliveryRequest = z
  .object({
    channel: z.enum(["facebook", "instagram"]),
    accountId: z.string().regex(/^[0-9]{1,32}$/),
    expectedUpdatedAt: z.number().int().safe().nonnegative(),
    scheduledAt: z.number().int().safe().nonnegative(),
    imageUrl: publicImage.optional(),
    caption: z.string().min(1).max(8000).optional(),
    replaceDeliveryId: z.string().uuid().optional(),
    approvalReference: z.string().trim().min(1).max(500).optional(),
    confirmed: z.literal(true),
  })
  .strict();

type Delivery = {
  id: string;
  project_id: string;
  content_id: string;
  channel: Channel;
  account_id: string;
  content_revision: number;
  caption: string;
  image_url: string | null;
  container_id: string | null;
  scheduled_at: number;
  updated_at: number;
  status: string;
};
const visibleColumns =
  "id,content_id,channel,account_id,content_revision,scheduled_at,status,external_id,error_code";
export async function listMetaDeliveries(
  env: Env,
  projectId: string,
  contentId?: string,
) {
  const rows = await env.DB.prepare(
    `SELECT ${visibleColumns} FROM meta_social_deliveries WHERE project_id=? ${contentId ? "AND content_id=?" : ""} ORDER BY scheduled_at DESC LIMIT 100`,
  )
    .bind(projectId, ...(contentId ? [contentId] : []))
    .all();
  return { deliveries: rows.results };
}
export async function cancelMetaDelivery(
  env: Env,
  projectId: string,
  deliveryId: string,
  actor: string,
) {
  return (
    (
      await env.DB.prepare(
        "UPDATE meta_social_deliveries SET status='cancelled',cancelled_by=?,error_code=NULL,updated_at=? WHERE project_id=? AND id=? AND status IN('queued','processing')",
      )
        .bind(actor, Date.now(), projectId, deliveryId)
        .run()
    ).meta.changes === 1
  );
}

export async function scheduleMetaDelivery(
  env: Env,
  projectId: string,
  contentId: string,
  actor: string,
  body: z.infer<typeof metaDeliveryRequest>,
) {
  const stamp = Date.now();
  const prior = await env.DB.prepare(
    "SELECT * FROM meta_social_deliveries WHERE project_id=? AND content_id=? AND channel=?",
  )
    .bind(projectId, contentId, body.channel)
    .first<Delivery>();
  if (prior && !["blocked", "cancelled"].includes(prior.status)) {
    if (
      prior.content_revision === body.expectedUpdatedAt &&
      prior.account_id === body.accountId &&
      (body.caption === undefined || prior.caption === body.caption) &&
      prior.scheduled_at === body.scheduledAt &&
      prior.image_url === (body.imageUrl ?? null)
    )
      return { id: prior.id, status: prior.status };
    return { error: "placement_already_scheduled" };
  }
  if ((prior?.id ?? undefined) !== body.replaceDeliveryId)
    return { error: "placement_changed" };
  if (body.scheduledAt < stamp - 5 * MINUTE)
    return { error: "schedule_in_past" };
  const firstCron =
    Math.ceil(Math.max(stamp, body.scheduledAt) / CRON_INTERVAL) *
    CRON_INTERVAL;
  const args = eligibilityArgs(
    projectId,
    contentId,
    body.expectedUpdatedAt,
    firstCron,
    body.channel,
  );
  const item = await env.DB.prepare(
    `SELECT i.caption,i.format,i.source_metadata_json FROM ai_content_items i WHERE ${eligibleMaterial}`,
  )
    .bind(...args)
    .first<{ caption: string; format: string; source_metadata_json: string }>();
  if (!item) return { error: "material_changed_or_ineligible" };
  if (item.format !== "post") return { error: "feed_post_required" };
  const meta = JSON.parse(item.source_metadata_json) as {
    placements?: { channel: string; status: string; placement: string }[];
    variants?: { channel: string; caption: string; placement: string }[];
  };
  if (
    meta.placements?.some(
      (p) =>
        p.channel === body.channel &&
        !["pending_approval", "not_approved"].includes(p.status),
    )
  )
    return { error: "placement_requires_reconciliation" };
  const caption = body.caption ?? item.caption;
  if (
    caption !== item.caption &&
    !meta.variants?.some(
      (v) =>
        v.channel === body.channel &&
        v.placement === "feed" &&
        v.caption === caption,
    )
  )
    return { error: "variant_requires_review" };
  if (body.channel === "instagram" && !body.imageUrl)
    return { error: "instagram_image_required" };
  if (body.channel === "instagram" && [...caption].length > 2200)
    return { error: "instagram_caption_too_long" };
  const account = await resolveMetaPublishingAccount(
    env,
    projectId,
    body.channel,
  );
  if (!account || account.accountId !== body.accountId)
    return { error: "meta_account_unavailable" };
  const id = crypto.randomUUID();
  const result = await env.DB.prepare(
    `INSERT INTO meta_social_deliveries(id,project_id,content_id,content_revision,channel,account_id,caption,image_url,scheduled_at,next_check_at,status,approved_by,approval_reference,updated_at)
    SELECT ?,project_id,id,updated_at,?,?,?,?,?,?,'queued',?,?,? FROM ai_content_items i WHERE ${eligibleMaterial}
    ON CONFLICT(project_id,content_id,channel) DO UPDATE SET id=excluded.id,content_revision=excluded.content_revision,account_id=excluded.account_id,caption=excluded.caption,image_url=excluded.image_url,
    scheduled_at=excluded.scheduled_at,next_check_at=excluded.next_check_at,status='queued',approved_by=excluded.approved_by,approval_reference=excluded.approval_reference,cancelled_by=NULL,updated_at=excluded.updated_at,container_id=NULL,error_code=NULL
    WHERE meta_social_deliveries.status IN ('blocked','cancelled') AND meta_social_deliveries.id=?`,
  )
    .bind(
      id,
      body.channel,
      body.accountId,
      caption,
      body.imageUrl ?? null,
      body.scheduledAt,
      body.scheduledAt,
      actor,
      body.approvalReference ?? null,
      stamp,
      ...args,
      body.replaceDeliveryId ?? null,
    )
    .run();
  return result.meta.changes === 1
    ? { id, status: "queued" }
    : { error: "placement_changed" };
}

type GraphResult = {
  id?: string;
  post_id?: string;
  status_code?: string;
  error?: { code?: number };
  httpStatus?: number;
};
async function graph(
  account: Account,
  path: string,
  params: Record<string, string>,
  read = false,
): Promise<GraphResult> {
  const url = new URL(
    `https://graph.facebook.com/${account.graphVersion}/${path}`,
  );
  const body = new URLSearchParams(params);
  if (read) url.search = body.toString();
  const response = await fetch(url, {
    method: read ? "GET" : "POST",
    headers: { Authorization: `Bearer ${account.accessToken}` },
    body: read ? undefined : body,
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json()) as GraphResult;
  if (response.status >= 500 || !data || typeof data !== "object")
    throw new Error("graph_response_uncertain");
  if (!response.ok && !data.error) throw new Error("graph_response_uncertain");
  return { ...data, httpStatus: response.status };
}

async function deliver(env: Env, row: Delivery) {
  let account: Account | null;
  try {
    account = await resolveMetaPublishingAccount(
      env,
      row.project_id,
      row.channel,
    );
  } catch {
    // No submission was attempted. Let other due placements pass this one during an outage.
    const stamp = Date.now();
    await env.DB.prepare(
      "UPDATE meta_social_deliveries SET next_check_at=?,error_code='meta_connection_check_deferred',updated_at=? WHERE id=? AND updated_at=? AND status=?",
    )
      .bind(stamp + 15 * MINUTE, stamp, row.id, row.updated_at, row.status)
      .run();
    return;
  }
  const stamp = Date.now();
  const args = eligibilityArgs(
    row.project_id,
    row.content_id,
    row.content_revision,
    stamp,
    row.channel,
  );
  if (!account || account.accountId !== row.account_id) {
    await env.DB.prepare(
      "UPDATE meta_social_deliveries SET status='blocked',error_code=?,updated_at=? WHERE id=? AND updated_at=? AND status=?",
    )
      .bind(
        "meta_account_unavailable",
        stamp,
        row.id,
        row.updated_at,
        row.status,
      )
      .run();
    return;
  }
  const claim = await env.DB.prepare(
    `UPDATE meta_social_deliveries SET status='sending',updated_at=? WHERE id=? AND updated_at=? AND status=? AND next_check_at<=?
    AND EXISTS(SELECT 1 FROM ai_content_items i WHERE ${eligibleMaterial})`,
  )
    .bind(stamp, row.id, row.updated_at, row.status, stamp, ...args)
    .run();
  if (!claim.meta.changes) {
    await env.DB.prepare(
      `UPDATE meta_social_deliveries SET status='blocked',error_code='material_changed_or_ineligible',updated_at=?
      WHERE id=? AND updated_at=? AND status=? AND NOT EXISTS(SELECT 1 FROM ai_content_items i WHERE ${eligibleMaterial})`,
    )
      .bind(stamp, row.id, row.updated_at, row.status, ...args)
      .run();
    return;
  }
  const finish = (
    status: string,
    error: string | null = null,
    external: string | null = null,
    container: string | null = row.container_id,
  ) =>
    env.DB.prepare(
      `UPDATE meta_social_deliveries SET status=?,error_code=?,external_id=?,container_id=?,next_check_at=?,updated_at=? WHERE id=? AND status='sending' AND updated_at=?`,
    )
      .bind(
        status,
        error,
        external,
        container,
        Date.now() + MINUTE,
        Date.now(),
        row.id,
        stamp,
      )
      .run();
  let publishing = false;
  try {
    let path: string, params: Record<string, string>;
    if (row.channel === "instagram") {
      let container = row.container_id;
      if (!container) {
        const created = await graph(account, `${row.account_id}/media`, {
          caption: row.caption,
          image_url: row.image_url!,
        });
        if (!created.id || created.error) {
          await finish("blocked", "instagram_container_rejected");
          return;
        }
        container = created.id;
        // Persist the private container before the first public write.
        const saved = await env.DB.prepare(
          "UPDATE meta_social_deliveries SET container_id=? WHERE id=? AND status='sending' AND updated_at=?",
        )
          .bind(container, row.id, stamp)
          .run();
        if (!saved.meta.changes) return;
        row.container_id = container;
      }
      const state = await graph(
        account,
        container,
        { fields: "status_code" },
        true,
      );
      if (state.status_code === "IN_PROGRESS") {
        await finish("processing");
        return;
      }
      if (state.status_code === "PUBLISHED") {
        await finish("reconcile", "instagram_already_published");
        return;
      }
      if (state.status_code !== "FINISHED") {
        await finish("blocked", "instagram_container_unavailable");
        return;
      }
      const valid = await env.DB.prepare(
        `SELECT 1 FROM ai_content_items i WHERE ${eligibleMaterial}`,
      )
        .bind(
          ...eligibilityArgs(
            row.project_id,
            row.content_id,
            row.content_revision,
            Date.now(),
            row.channel,
          ),
        )
        .first();
      if (!valid) {
        await finish("blocked", "material_changed_or_ineligible");
        return;
      }
      path = `${row.account_id}/media_publish`;
      params = { creation_id: container };
    } else {
      path = `${row.account_id}/${row.image_url ? "photos" : "feed"}`;
      params = row.image_url
        ? { url: row.image_url, caption: row.caption, published: "true" }
        : { message: row.caption };
    }
    publishing = true;
    const remote = await graph(account, path, params);
    if (remote.error) {
      const code = Number(remote.error.code) || 0;
      const rejected =
        remote.httpStatus !== undefined &&
        remote.httpStatus >= 400 &&
        remote.httpStatus < 500 &&
        [10, 100, 190, 200].includes(code);
      await finish(
        rejected ? "blocked" : "reconcile",
        `meta_publish_error_${code}`,
      );
      return;
    }
    const external = remote.post_id || remote.id;
    if (!external) {
      await finish("reconcile", "meta_missing_receipt");
      return;
    }
    await finish("published", null, external);
  } catch {
    // A public write can succeed even if its response or the local receipt was lost.
    await finish(
      publishing ? "reconcile" : "blocked",
      publishing ? "meta_outcome_unknown" : "meta_container_request_failed",
    );
  }
}

export async function drainMetaDeliveries(env: Env) {
  if (!metaPublishingConfigured(env)) return;
  const now = Date.now();
  await env.DB.prepare(
    "UPDATE meta_social_deliveries SET status='reconcile',error_code='interrupted_delivery',updated_at=? WHERE status='sending' AND updated_at<?",
  )
    .bind(now, now - 10 * MINUTE)
    .run();
  const rows = await env.DB.prepare(
    "SELECT * FROM meta_social_deliveries WHERE status IN('queued','processing') AND next_check_at<=? ORDER BY next_check_at LIMIT 4",
  )
    .bind(now)
    .all<Delivery>();
  await Promise.all(rows.results.map((row) => deliver(env, row)));
}
