import { z } from "zod";
import type { Env } from "./types";
import { AVYRON_EDITORIAL_RETENTION_MS } from "./aiProjectPolicy";
import {
  metaPublishingConfigured,
  resolveMetaPublishingAccount,
} from "./metaSocialConnection";

import {
  resolveThreadsPublishingAccount,
  threadsPublishingConfigured,
} from "./threadsSocialConnection";
import {
  createThreadsContainer,
  readThreadsContainer,
  publishThreadsContainer,
} from "./threadsSocialDelivery";
type Channel = "facebook" | "instagram" | "threads";
const replyModes = [
  "everyone",
  "accounts_you_follow",
  "mentioned_only",
  "followers_only",
] as const;
type Placement = "feed" | "reel" | "story";
type Account = {
  accountId: string;
  accessToken: string;
  graphVersion?: string;
};
const resolveAccount = (
  env: Env,
  projectId: string,
  channel: Channel,
): Promise<Account | null> =>
  channel === "threads"
    ? resolveThreadsPublishingAccount(env, projectId)
    : resolveMetaPublishingAccount(env, projectId, channel);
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

const publicMedia = z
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
    channel: z.enum(["facebook", "instagram", "threads"]),
    accountId: z.string().regex(/^[0-9]{1,32}$/),
    expectedUpdatedAt: z.number().int().safe().nonnegative(),
    scheduledAt: z.number().int().safe().nonnegative(),
    replyControl: z.enum(replyModes).optional(),
    altText: z
      .string()
      .refine(
        (v) =>
          v.trim().length > 0 && [...v].length <= 1000 && !v.includes("\0"),
      )
      .optional(),
    placement: z.enum(["feed", "reel", "story"]).optional(),
    imageUrl: publicMedia.optional(),
    videoUrl: publicMedia.optional(),
    caption: z.string().max(8000).optional(),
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
  video_url: string | null;
  placement: Placement;
  reply_control: (typeof replyModes)[number] | null;
  alt_text: string | null;
  external_id: string | null;
  submitted_at: number | null;
  container_id: string | null;
  scheduled_at: number;
  updated_at: number;
  status: string;
};
const visibleColumns =
  "id,content_id,channel,placement,reply_control,alt_text,account_id,content_revision,scheduled_at,status,external_id,error_code";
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
  const placement = body.placement ?? "feed";
  const prior = await env.DB.prepare(
    "SELECT d.*,i.caption AS base_caption FROM meta_social_deliveries d JOIN ai_content_items i ON i.id=d.content_id AND i.project_id=d.project_id WHERE d.project_id=? AND d.content_id=? AND d.channel=?",
  )
    .bind(projectId, contentId, body.channel)
    .first<Delivery & { base_caption: string }>();
  if (prior && !["blocked", "cancelled"].includes(prior.status)) {
    if (
      prior.content_revision === body.expectedUpdatedAt &&
      prior.placement === placement &&
      prior.alt_text === (body.altText ?? null) &&
      prior.reply_control === (body.replyControl ?? null) &&
      prior.video_url === (body.videoUrl ?? null) &&
      prior.account_id === body.accountId &&
      prior.caption ===
        (body.caption ?? (placement === "story" ? "" : prior.base_caption)) &&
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
  if (
    item.format !== { feed: "post", reel: "reel", story: "story" }[placement] ||
    (body.channel === "threads" && placement !== "feed")
  )
    return { error: "unsupported_placement" };
  if (body.replyControl && body.channel !== "threads")
    return { error: "reply_control_not_supported" };
  if (
    body.altText &&
    !(
      placement === "feed" &&
      ((body.channel === "threads" && (body.imageUrl || body.videoUrl)) ||
        (body.channel === "instagram" && body.imageUrl))
    )
  )
    return { error: "alt_text_not_supported" };
  if (body.imageUrl && body.videoUrl) return { error: "select_one_media" };
  if (placement === "reel" && !body.videoUrl)
    return { error: "reel_video_required" };
  if (
    placement === "story" &&
    ((!body.imageUrl && !body.videoUrl) || body.caption)
  )
    return { error: "story_media_only" };
  if (body.channel === "instagram" && placement === "feed" && !body.imageUrl)
    return { error: "instagram_image_required" };
  const meta = JSON.parse(item.source_metadata_json) as {
    placements?: { channel: string; status: string; placement: string }[];
    variants?: {
      channel: string;
      account?: string;
      caption: string;
      placement: string;
    }[];
  };
  if (
    meta.placements?.some(
      (p) =>
        p.channel === body.channel &&
        !["pending_approval", "not_approved"].includes(p.status),
    )
  )
    return { error: "placement_requires_reconciliation" };
  const caption = placement === "story" ? "" : (body.caption ?? item.caption);
  const binding =
    caption && caption !== item.caption
      ? await env.DB.prepare(
          "SELECT account_label FROM ai_project_channels WHERE project_id=? AND provider=? AND external_account_id=? AND connection_status='connected'",
        )
          .bind(projectId, body.channel, body.accountId)
          .first<{ account_label: string }>()
      : null;
  if (
    placement !== "story" &&
    caption !== item.caption &&
    !meta.variants?.some(
      (v) =>
        v.channel === body.channel &&
        v.placement === placement &&
        (!v.account ||
          v.account === body.accountId ||
          v.account === binding?.account_label) &&
        v.caption === caption,
    )
  )
    return { error: "variant_requires_review" };
  if (body.channel === "threads" && [...caption].length > 500)
    return { error: "threads_caption_too_long" };
  if (body.channel === "instagram" && [...caption].length > 2200)
    return { error: "instagram_caption_too_long" };
  const account = await resolveAccount(env, projectId, body.channel);
  if (!account || account.accountId !== body.accountId)
    return { error: "meta_account_unavailable" };
  const id = crypto.randomUUID();
  const result = await env.DB.prepare(
    `INSERT INTO meta_social_deliveries(id,project_id,content_id,content_revision,channel,account_id,caption,image_url,video_url,placement,reply_control,alt_text,scheduled_at,next_check_at,status,approved_by,approval_reference,updated_at)
    SELECT ?,project_id,id,updated_at,?,?,?,?,?,?,?,?,?,?,'queued',?,?,? FROM ai_content_items i WHERE ${eligibleMaterial}
    ON CONFLICT(project_id,content_id,channel) DO UPDATE SET id=excluded.id,content_revision=excluded.content_revision,account_id=excluded.account_id,caption=excluded.caption,image_url=excluded.image_url,video_url=excluded.video_url,placement=excluded.placement,reply_control=excluded.reply_control,alt_text=excluded.alt_text,
    scheduled_at=excluded.scheduled_at,next_check_at=excluded.next_check_at,status='queued',approved_by=excluded.approved_by,approval_reference=excluded.approval_reference,cancelled_by=NULL,updated_at=excluded.updated_at,container_id=NULL,external_id=NULL,submitted_at=NULL,error_code=NULL
    WHERE meta_social_deliveries.status IN ('blocked','cancelled') AND meta_social_deliveries.id=?`,
  )
    .bind(
      id,
      body.channel,
      body.accountId,
      caption,
      body.imageUrl ?? null,
      body.videoUrl ?? null,
      placement,
      body.replyControl ?? null,
      body.altText ?? null,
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
  video_id?: string;
  upload_url?: string;
  success?: boolean;
  published?: boolean;
  data?: Array<{ media_id?: string; post_id?: string; status?: string }>;
  account_type?: string;
  status?: {
    video_status?: string;
    publishing_phase?: { status?: string; publish_status?: string };
  };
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
  host = "graph.facebook.com",
): Promise<GraphResult> {
  const url = new URL(`https://${host}/${account.graphVersion}/${path}`);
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

async function uploadFacebookVideo(
  account: Account,
  row: Delivery,
  edge: string,
) {
  const init = await graph(account, `${row.account_id}/${edge}`, {
    upload_phase: "start",
  });
  if (!init.video_id || !/^\d+$/.test(init.video_id) || !init.upload_url)
    throw new Error("upload_session_failed");
  const target = new URL(init.upload_url);
  if (
    target.origin !== "https://rupload.facebook.com" ||
    target.username ||
    target.password ||
    target.pathname !== `/video-upload/${account.graphVersion}/${init.video_id}`
  )
    throw new Error("invalid_upload_url");
  const response = await fetch(target, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${account.accessToken}`,
      file_url: row.video_url!,
    },
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (
    !response.ok ||
    ((await response.json()) as { success?: boolean }).success !== true
  )
    throw new Error("upload_rejected");
  return init.video_id;
}

// A finish acknowledgement starts asynchronous encoding on Facebook. Verification
// only reads the video node or Page Stories list after submission.
async function verifyFacebookPublication(
  env: Env,
  row: Delivery,
  account: Account | null,
) {
  let external = row.external_id;
  let status = "verifying",
    error: string | null = null;
  try {
    if (!account || account.accountId !== row.account_id || !row.container_id)
      throw new Error("account_unavailable");
    if (row.placement === "story") {
      const stories = await graph(
        account,
        `${row.account_id}/stories`,
        { fields: "media_id,post_id,status", limit: "100" },
        true,
      );
      const match = stories.data?.find(
        (s) =>
          (String(s.media_id) === row.container_id ||
            String(s.post_id) === row.external_id) &&
          s.status?.toLowerCase() === "published",
      );
      if (match) {
        status = "published";
        external = match.post_id ? String(match.post_id) : external;
      } else if (stories.error) error = "meta_story_verification_deferred";
    } else {
      const result = await graph(
        account,
        row.container_id,
        { fields: "status,published" },
        true,
      );
      const phase = result.status?.publishing_phase;
      if (
        (phase?.publish_status === "published" &&
          ["complete", "completed"].includes(phase.status || "")) ||
        (result.published === true && result.status?.video_status === "ready")
      )
        status = "published";
      else if (
        ["error", "expired", "upload_failed"].includes(
          result.status?.video_status || "",
        ) ||
        phase?.status === "error"
      ) {
        status = "reconcile";
        error = "meta_video_verification_failed";
      } else if (result.error) error = "meta_video_verification_deferred";
    }
  } catch {
    error = "meta_video_verification_deferred";
  }
  const now = Date.now();
  if (
    status === "verifying" &&
    (!row.submitted_at || now - row.submitted_at >= 86400000)
  ) {
    status = "reconcile";
    error = "meta_video_verification_timeout";
  }
  await env.DB.prepare(
    "UPDATE meta_social_deliveries SET status=?,external_id=?,error_code=?,next_check_at=?,updated_at=? WHERE id=? AND status='verifying' AND updated_at=?",
  )
    .bind(
      status,
      external,
      error,
      now + CRON_INTERVAL,
      now,
      row.id,
      row.updated_at,
    )
    .run();
}

async function deliver(env: Env, row: Delivery) {
  let account: Account | null;
  try {
    account = await resolveAccount(env, row.project_id, row.channel);
  } catch {
    if (row.status === "verifying") {
      await verifyFacebookPublication(env, row, null);
      return;
    }
    // No submission was attempted. Let other due placements pass this one during an outage.
    const stamp = Date.now();
    await env.DB.prepare(
      "UPDATE meta_social_deliveries SET next_check_at=?,error_code='meta_connection_check_deferred',updated_at=? WHERE id=? AND updated_at=? AND status=?",
    )
      .bind(stamp + 15 * MINUTE, stamp, row.id, row.updated_at, row.status)
      .run();
    return;
  }
  if (row.status === "verifying") {
    await verifyFacebookPublication(env, row, account);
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
      `UPDATE meta_social_deliveries SET status=?,error_code=?,external_id=?,container_id=?,submitted_at=CASE WHEN ?='verifying' THEN ? ELSE submitted_at END,next_check_at=?,updated_at=? WHERE id=? AND status='sending' AND updated_at=?`,
    )
      .bind(
        status,
        error,
        external,
        container,
        status,
        Date.now(),
        Date.now() + MINUTE,
        Date.now(),
        row.id,
        stamp,
      )
      .run();
  const saveContainer = async (id: string) => {
    const saved = await env.DB.prepare(
      "UPDATE meta_social_deliveries SET container_id=? WHERE id=? AND status='sending' AND updated_at=?",
    )
      .bind(id, row.id, stamp)
      .run();
    if (!saved.meta.changes) throw new Error("delivery_changed");
    row.container_id = id;
  };
  let publishing = false;
  try {
    let path: string,
      params: Record<string, string>,
      host = "graph.facebook.com";
    if (row.channel === "instagram" || row.channel === "threads") {
      const threads = row.channel === "threads";
      if (!row.container_id) {
        let container: string;
        if (threads)
          container = await createThreadsContainer(account, {
            caption: row.caption,
            imageUrl: row.image_url,
            videoUrl: row.video_url,
            replyControl: row.reply_control ?? undefined,
            altText: row.alt_text ?? undefined,
          });
        else {
          const media: Record<string, string> = row.video_url
            ? { video_url: row.video_url }
            : { image_url: row.image_url! };
          if (row.placement === "story") {
            const profile = await graph(
              account,
              row.account_id,
              { fields: "account_type" },
              true,
            );
            if (profile.account_type !== "BUSINESS") {
              await finish("blocked", "instagram_story_business_required");
              return;
            }
            media.media_type = "STORIES";
          } else {
            media.caption = row.caption;
            if (row.alt_text) media.alt_text = row.alt_text;
            if (row.placement === "reel") {
              media.media_type = "REELS";
              media.share_to_feed = "false";
            }
          }
          const created = await graph(
            account,
            `${row.account_id}/media`,
            media,
          );
          if (!created.id || created.error) {
            await finish("blocked", "instagram_container_rejected");
            return;
          }
          container = created.id;
        }
        await saveContainer(container);
      }
      const container = row.container_id!;
      const state = threads
        ? await readThreadsContainer(account, container)
        : (await graph(account, container, { fields: "status_code" }, true))
            .status_code;
      if (state === "IN_PROGRESS") {
        await finish("processing");
        return;
      }
      if (state === "PUBLISHED") {
        await finish("reconcile", "container_already_published");
        return;
      }
      if (state !== "FINISHED") {
        await finish("blocked", "container_unavailable");
        return;
      }
      path = `${row.account_id}/media_publish`;
      params = { creation_id: container };
    } else if (
      row.placement === "reel" ||
      (row.placement === "story" && row.video_url)
    ) {
      const edge = row.placement === "reel" ? "video_reels" : "video_stories";
      const video = await uploadFacebookVideo(account, row, edge);
      await saveContainer(video);
      path = `${row.account_id}/${edge}`;
      params = { upload_phase: "finish", video_id: video };
      if (row.placement === "reel") {
        params.video_state = "PUBLISHED";
        params.description = row.caption;
      }
    } else if (row.placement === "story") {
      const photo = await graph(account, `${row.account_id}/photos`, {
        url: row.image_url!,
        published: "false",
      });
      if (!photo.id || photo.error) {
        await finish("blocked", "story_photo_rejected");
        return;
      }
      await saveContainer(photo.id);
      path = `${row.account_id}/photo_stories`;
      params = { photo_id: photo.id };
    } else if (row.video_url) {
      host = "graph-video.facebook.com";
      path = `${row.account_id}/videos`;
      params = {
        file_url: row.video_url,
        description: row.caption,
        published: "true",
      };
    } else {
      path = `${row.account_id}/${row.image_url ? "photos" : "feed"}`;
      params = row.image_url
        ? { url: row.image_url, caption: row.caption, published: "true" }
        : { message: row.caption };
    }
    if (row.container_id) {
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
    }
    publishing = true;
    const remote: GraphResult =
      row.channel === "threads"
        ? { id: await publishThreadsContainer(account, row.container_id!) }
        : await graph(account, path, params, false, host);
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
    if (
      row.channel === "facebook" &&
      (row.video_url || row.placement === "story")
    ) {
      const video = row.container_id || remote.id;
      const accepted =
        row.placement === "feed" ? !!remote.id : remote.success === true;
      if (!accepted || !video) {
        await finish("reconcile", "meta_missing_receipt");
        return;
      }
      await finish("verifying", null, remote.post_id || video, video);
      return;
    }
    const external = remote.post_id || remote.id;
    if (!external) {
      await finish("reconcile", "meta_missing_receipt");
      return;
    }
    await finish("published", null, external);
  } catch {
    // A finish HTTP response can disappear after Meta accepts it. The known
    // private video/photo ID lets us check the exact publication without a retry.
    if (publishing && row.channel === "facebook" && row.container_id) {
      await finish("verifying", "meta_outcome_unknown", row.container_id);
      return;
    }
    // A public write can succeed even if its response or the local receipt was lost.
    await finish(
      publishing ? "reconcile" : "blocked",
      publishing ? "meta_outcome_unknown" : "meta_container_request_failed",
    );
  }
}

export async function drainMetaDeliveries(env: Env) {
  const meta = metaPublishingConfigured(env),
    threads = threadsPublishingConfigured(env);
  if (!meta && !threads) return;
  const now = Date.now();
  await env.DB.prepare(
    "UPDATE meta_social_deliveries SET status='reconcile',error_code='interrupted_delivery',updated_at=? WHERE status='sending' AND updated_at<?",
  )
    .bind(now, now - 10 * MINUTE)
    .run();
  const rows = await env.DB.prepare(
    "SELECT * FROM meta_social_deliveries WHERE status IN('queued','processing','verifying') AND next_check_at<=? AND ((channel='threads' AND ?=1) OR (channel<>'threads' AND ?=1)) ORDER BY next_check_at LIMIT 4",
  )
    .bind(now, threads ? 1 : 0, meta ? 1 : 0)
    .all<Delivery>();
  await Promise.all(rows.results.map((row) => deliver(env, row)));
}
