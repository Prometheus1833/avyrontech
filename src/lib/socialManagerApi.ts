import { cfAuth } from "./cfAuth";
import type { AiContentItem, AiSocialJob } from "./aiProjectsApi";
import type { SocialDraftInput, SocialView } from "@/shared/socialEditorial";
export type SocialContent = AiContentItem & {
  reusable?: number;
  source_ref?: string | null;
  source_revision?: string | null;
  source_metadata_json?: string;
  reused_from_id?: string | null;
  archived_at?: number | null;
};
export type SocialActivity = AiSocialJob & {
  plan_review_state: "pending" | "approved" | "rejected";
  archived_at?: number | null;
  brief_json?: string;
};
export type PublishingRoute =
  | "meta_api"
  | "existing_connection"
  | "metricool_free_handoff"
  | "native_editorial"
  | "manual";
export const metaChannelNames = {
  facebook: "Facebook",
  instagram: "Instagram",
} as const;
export type MetaChannel = "facebook" | "instagram";
export type MetaConnection = {
  configured: boolean;
  canConnect: boolean;
  channels: {
    channel: MetaChannel;
    accountId: string | null;
    label: string | null;
    verifiedAt: number | null;
    ready: boolean;
  }[];
};
export type MetaDelivery = {
  id: string;
  content_id: string;
  channel: MetaChannel;
  account_id: string;
  scheduled_at: number;
  status: string;
  external_id: string | null;
  error_code: string | null;
};
export type SocialSnapshot = {
  project: { id: string; slug: string; name: string; automation_mode: string };
  permission: { canReview: boolean; canCreate: boolean; canPlan: boolean };
  counts: Record<string, number>;
  content: SocialContent[];
  total: number;
  nextOffset: number | null;
  activities: SocialActivity[];
  activityContent: SocialContent[];
  scheduled: {
    id: string;
    title: string;
    channels_json: string;
    scheduled_at: number | null;
    status: string;
  }[];
  summary?: { reusable: number; archived: number };
  window?: { start: number; end: number; view: SocialView; timezone: string };
  integration?: {
    agent: {
      name: string;
      status: string;
      current_version: number;
      model: string;
    } | null;
    operators: { status: string; synced_at: number; operator_role: string }[];
    policy: {
      timezone: string;
      status: string;
      last_planned_at: number | null;
      time_slots_json: string;
      strategy: {
        startsOn?: string;
        objective?: string;
        cadence?: string;
        measurement?: string;
        nextAction?: string;
        pillars?: string[];
      };
    } | null;
    publishingRoutes?: {
      channels: {
        channel: string;
        route: PublishingRoute;
        accountLabel: string | null;
      }[];
      metricool: { monthlyLimit: number; remaining: number | null };
    };
    handoff: { lastHandoffAt: number | null };
    channels: {
      provider: string;
      account_label: string | null;
      connection_status: string;
      verified_status: string | null;
      last_validated_at: number | null;
    }[];
  };
  generatedAt: number;
};
const root = (id: string) => `/api/ai-projects/${encodeURIComponent(id)}`;
export const socialManagerApi = {
  metaConnection: (id: string) =>
    cfAuth.request<MetaConnection>(
      `${root(id)}/social-manager/meta-connection`,
    ),
  verifyMeta: (id: string) =>
    cfAuth.request<MetaConnection>(
      `${root(id)}/social-manager/meta-connection/verify`,
      { method: "POST" },
    ),
  disconnectMeta: (id: string) =>
    cfAuth.request<MetaConnection>(
      `${root(id)}/social-manager/meta-connection/disconnect`,
      { method: "POST", body: JSON.stringify({ confirmed: true }) },
    ),
  completeMeta: (id: string, code: string, state: string) =>
    cfAuth.request(`${root(id)}/social-manager/meta-connection/complete`, {
      method: "POST",
      body: JSON.stringify({ code, state }),
    }),
  connectMeta: (id: string) =>
    cfAuth.request<{ authorizationUrl: string }>(
      `${root(id)}/social-manager/meta-connection/connect`,
      { method: "POST" },
    ),
  metaDeliveries: (id: string, contentId?: string) =>
    cfAuth.request<{ deliveries: MetaDelivery[] }>(
      `${root(id)}/social-manager/meta-deliveries${contentId ? "?" + new URLSearchParams({ contentId }) : ""}`,
    ),
  metricoolHandoff: (
    id: string,
    item: SocialContent,
    channel: string,
    account: string,
    placement: string,
  ) =>
    cfAuth.request(
      `${root(id)}/social-manager/metricool-handoff/${encodeURIComponent(item.id)}?${new URLSearchParams({ channel, account, placement, revision: String(item.updated_at) })}`,
    ),
  scheduleMeta: (
    id: string,
    itemId: string,
    placement: {
      channel: MetaChannel;
      accountId: string;
      expectedUpdatedAt: number;
      scheduledAt: number;
      imageUrl?: string;
      replaceDeliveryId?: string;
      confirmed: true;
    },
  ) =>
    cfAuth.request(
      `${root(id)}/social-manager/drafts/${encodeURIComponent(itemId)}/meta-deliveries`,
      { method: "POST", body: JSON.stringify(placement) },
    ),
  cancelMeta: (id: string, deliveryId: string) =>
    cfAuth.request(
      `${root(id)}/social-manager/meta-deliveries/${encodeURIComponent(deliveryId)}/cancel`,
      { method: "POST", body: JSON.stringify({ confirmed: true }) },
    ),
  snapshot: (
    slug: string,
    status: string,
    offset = 0,
    view: SocialView = "focus",
    query = "",
  ) =>
    cfAuth
      .request<SocialSnapshot>(
        `${root(slug)}/social-manager?${new URLSearchParams({ ...(status !== "review" && status !== "all" ? { status } : {}), offset: String(offset), view, ...(query ? { q: query } : {}) })}`,
      )
      .then((value) => {
        if (
          !value?.project ||
          typeof value.project.id !== "string" ||
          !value.permission ||
          typeof value.permission.canReview !== "boolean" ||
          !value.counts ||
          Array.isArray(value.counts) ||
          !Array.isArray(value.content) ||
          !Array.isArray(value.activities) ||
          value.content.some(
            (item) =>
              !item ||
              typeof item.id !== "string" ||
              typeof item.title !== "string" ||
              typeof item.caption !== "string",
          )
        )
          throw Error("Răspunsul editorial este incomplet. Reîncarcă agenda.");
        return {
          ...value,
          activityContent: Array.isArray(value.activityContent)
            ? value.activityContent
            : [],
          scheduled: Array.isArray(value.scheduled) ? value.scheduled : [],
        };
      }),
  sync: (id: string) =>
    cfAuth.request<{
      ok: true;
      updated: number;
      archived: number;
      created: number;
    }>(`${root(id)}/social-manager/sync`, { method: "POST" }),
  archive: (id: string) =>
    cfAuth.request<{ ok: true; archived: number }>(
      `${root(id)}/social-manager/archive`,
      { method: "POST", body: JSON.stringify({ confirmed: true }) },
    ),
  reviewPlan: (
    id: string,
    jobId: string,
    decision: "approved" | "rejected",
    expectedUpdatedAt: number,
  ) =>
    cfAuth.request<{ ok: true }>(
      `${root(id)}/social-jobs/${encodeURIComponent(jobId)}/review`,
      {
        method: "POST",
        body: JSON.stringify({ decision, expectedUpdatedAt, confirmed: true }),
      },
    ),
  reschedule: (
    id: string,
    jobId: string,
    dueAt: number,
    expectedUpdatedAt: number,
  ) =>
    cfAuth.request<{ ok: true }>(
      `${root(id)}/social-jobs/${encodeURIComponent(jobId)}/reschedule`,
      { method: "POST", body: JSON.stringify({ dueAt, expectedUpdatedAt }) },
    ),
  create: (id: string, draft: SocialDraftInput, key: string) =>
    cfAuth.request<{ id: string; replayed: boolean }>(
      `${root(id)}/social-manager/drafts`,
      {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify(draft),
      },
    ),
  edit: (
    id: string,
    contentId: string,
    draft: SocialDraftInput,
    expectedUpdatedAt: number,
  ) =>
    cfAuth.request<{ ok: true; updatedAt: number }>(
      `${root(id)}/social-manager/drafts/${encodeURIComponent(contentId)}`,
      { method: "PUT", body: JSON.stringify({ draft, expectedUpdatedAt }) },
    ),
  reuse: (id: string, item: SocialContent, key: string) =>
    cfAuth.request<{ id: string }>(
      `${root(id)}/social-manager/drafts/${encodeURIComponent(item.id)}/reuse`,
      {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify({
          expectedUpdatedAt: item.updated_at,
          scheduledAt: Date.now(),
        }),
      },
    ),
  asset: (id: string, assetId: string) =>
    cfAuth.raw(`${root(id)}/social-assets/${encodeURIComponent(assetId)}`),
};
