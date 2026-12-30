import { socialChannels } from "../../../../src/shared/socialEditorial";
import type { Env } from "./types";

export type PublishingChannel = {
  provider: string;
  account_label: string | null;
  connection_status: string;
  purpose: string | null;
};

export function publishingRoutes(channels: PublishingChannel[]) {
  return {
    channels: socialChannels.map((channel) => {
      const row = channels.find((entry) => entry.provider === channel);
      let route:
        | "meta_api"
        | "threads_api"
        | "existing_connection"
        | "native_editorial"
        | "metricool_free_handoff"
        | "manual" = "manual";
      if (channel === "facebook" || channel === "instagram") route = "meta_api";
      else if (channel === "threads") route = "threads_api";
      else if (channel === "blog") route = "native_editorial";
      else if (
        row?.purpose === "publishing" ||
        ["paused", "verifying", "error"].includes(row?.connection_status || "")
      ) {
        route = "existing_connection";
      } else if (channel === "tiktok")
        route = "metricool_free_handoff";
      return { channel, route, accountLabel: row?.account_label ?? null };
    }),
    metricool: { monthlyLimit: 20, remaining: null },
  };
}

export async function metricoolHandoff(
  env: Pick<Env, "DB">,
  projectId: string,
  contentId: string,
  revision: number,
  channel: string,
  account: string,
  placement: string,
) {
  const row = await env.DB.prepare(
    `SELECT ch.provider,ch.account_label,ch.connection_status,cn.purpose
     FROM ai_project_channels ch LEFT JOIN source_connections cn ON ch.connection_id=cn.id
     WHERE ch.project_id=? AND ch.provider=?`,
  )
    .bind(projectId, channel)
    .first<PublishingChannel>();
  const policy = publishingRoutes(row ? [row] : []);
  if (
    !policy.channels.some(
      (entry) =>
        entry.channel === channel && entry.route === "metricool_free_handoff",
    )
  )
    return { error: "metricool_channel_ineligible" } as const;

  const now = Date.now();
  const item = await env.DB.prepare(
    `SELECT c.source_metadata_json,c.title,c.format,c.scheduled_at FROM ai_content_items c
     JOIN ai_social_policies p ON p.project_id=c.project_id AND p.status='active'
     JOIN ai_social_tool_policies t ON t.project_id=c.project_id AND t.provider='metricool'
       AND t.capability='scheduling' AND t.billing_mode='free_only' AND t.status IN ('available','pending_connection')
     WHERE c.project_id=? AND c.id=? AND c.updated_at=? AND c.status='approved'
       AND c.approved_by IS NOT NULL AND c.approved_at IS NOT NULL AND c.archived_at IS NULL
       AND c.created_at>? AND (c.expires_at IS NULL OR c.expires_at>?)
       AND EXISTS (SELECT 1 FROM json_each(c.channels_json) WHERE value=?)
       AND NOT EXISTS (SELECT 1 FROM ai_social_variants v WHERE v.content_id=c.id AND v.channel=?
         AND (v.remote_id IS NOT NULL OR v.status IN ('scheduled','published','failed','rejected')))`,
  )
    .bind(
      projectId,
      contentId,
      revision,
      now - 3 * 86400000,
      now,
      channel,
      channel,
    )
    .first<{
      source_metadata_json: string;
      title: string;
      format: string;
      scheduled_at: number | null;
    }>();
  if (!item) return { error: "approved_revision_required" } as const;
  const metadata = JSON.parse(item.source_metadata_json);
  const samePlacement = (entry: {
    channel: string;
    account: string;
    placement: string;
  }) =>
    entry?.channel === channel &&
    entry.account === account &&
    entry.placement === placement;
  const variants = (
    Array.isArray(metadata.variants) ? metadata.variants : []
  ).filter(samePlacement);
  if (
    variants.length !== 1 ||
    typeof variants[0].caption !== "string" ||
    !variants[0].caption.trim()
  )
    return { error: "exact_platform_variant_required" } as const;
  if (
    metadata.assetState === "awaiting_r2_authorization" ||
    (Array.isArray(metadata.placements) &&
      metadata.placements.some(
        (entry: {
          channel: string;
          account: string;
          placement: string;
          status: string;
        }) =>
          samePlacement(entry) &&
          !["pending_approval", "not_approved"].includes(entry.status),
      ))
  )
    return { error: "placement_requires_reconciliation" } as const;
  return {
    projectId,
    contentId,
    revision,
    channel,
    account,
    placement,
    state: "awaiting_provider_preflight",
    title: item.title,
    format: item.format,
    caption: variants[0].caption,
    assetIds: metadata.assetIds || [],
    scheduledAt: item.scheduled_at,
    metricool: policy.metricool,
    requiredChecks: [
      "exact_human_placement_approval",
      "verified_brand_and_profile",
      "supported_format",
      "calendar_month_capacity_including_pending",
      "reconcile_existing_provider_post",
    ],
  } as const;
}
