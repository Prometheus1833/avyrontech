import type { LeadArchiveReason } from "@/shared/leadArchive";
import type { LeadDeletionReasonCode } from "@/shared/leadDeletionReasons";
import { cfAuth } from "./cfAuth";

export type LeadStage =
  | "new_lead" | "contacted" | "discussion" | "potential_client" | "offer"
  | "accepted" | "rejected" | "converted";
export type LeadChannel = "phone" | "whatsapp" | "email" | "sms" | "social";
export type { LeadDeletionReasonCode } from "@/shared/leadDeletionReasons";

export type LeadListRow = {
  id: string; organization_id: string | null; source: string | null;
  name: string | null; business: string | null; phone: string | null;
  email: string | null; product: string | null; status: string;
  lifecycle_stage: LeadStage; preferred_channel: LeadChannel | null;
  next_follow_up_at: number | null; urgent: number; converted_project_id: string | null;
  estimate_ron: number | null; delivery_status: string | null;
  created_at: number; updated_at: number | null;
  config_json?: string | null;
  can_archive?: number; archived_at?: number | null; archived_by?: string | null; archive_reason?: LeadArchiveReason | null; archive_note?: string | null;
};

export type LeadDetail = LeadListRow & {
  message: string | null; website: string | null; lost_reason: string | null;
  provenance_url: string | null; outreach_eligibility: string;
};

export type LeadActivity = {
  id: string; actor_user_id: string | null; actor_agent_slug: string | null;
  kind: string; direction: string | null; outcome: string | null;
  content: string | null; occurred_at: number; created_at: number;
};

export type LeadAssignment = {
  user_id: string; assignment_role: string; assigned_at: number;
  email: string; display_name: string | null;
};

export type LeadReminder = {
  id: string; assigned_to: string; due_at: number; note: string;
  status: "pending" | "done" | "cancelled"; completed_at: number | null;
  created_at: number;
};

export type LeadFollowUpDraft = {
  id: string; sequence: number; due_at: number;
  status: "queued" | "generating" | "ready" | "sent" | "cancelled" | "failed" | "expired";
  whatsapp_body: string | null; email_subject: string | null; email_body: string | null;
  generated_by_model: string | null; generated_at: number | null; sent_at: number | null;
  whatsapp_sent_at?: number | null; email_sent_at?: number | null;
  expires_at: number; approval_status: "pending" | "approved" | "rejected";
  approved_by: string | null; approved_at: number | null; revision: number; updated_at: number;
};

export type LeadDetailResponse = {
  data: LeadDetail;
  activities: LeadActivity[];
  assignments: LeadAssignment[];
  reminders: LeadReminder[];
  followUps: LeadFollowUpDraft[];
  canEdit: boolean;
  currentUserId: string;
};

export type LeadDeletionLog = {
  id: string; lead_id: string; actor_user_id: string | null; actor_email: string | null;
  lead_label: string; business: string | null; source: string | null; lifecycle_stage: LeadStage | null;
  reason_code: LeadDeletionReasonCode | null; reason_detail: string | null; created_at: number;
};

export type NewLeadInput = {
  name?: string; business?: string; source?: string; phone?: string; email?: string;
  website?: string; product?: string; message?: string; preferredChannel?: LeadChannel;
  nextFollowUpAt?: number | null; urgent?: boolean; estimateRon?: number | null;
  provenanceUrl?: string; outreachEligibility?: string;
};

export type StudioLeadSource = "studio-print" | "studio-quote";

export const leadsApi = {
  archive: (lead: LeadListRow, reason: LeadArchiveReason, note: string) => cfAuth.request<{ok:true}>(`/api/leads/${encodeURIComponent(lead.id)}/archive`, { method: "POST", body: JSON.stringify({restore:false,reason,note,expectedUpdatedAt:lead.updated_at ?? 0,confirmed:true}) }),
  restore: (lead: LeadListRow) => cfAuth.request<{ok:true}>(`/api/leads/${encodeURIComponent(lead.id)}/archive`, { method: "POST", body: JSON.stringify({restore:true,expectedUpdatedAt:lead.updated_at ?? 0,confirmed:true}) }),
  archived: (offset = 0) => cfAuth.request<{data:LeadListRow[];nextOffset:number|null}>(`/api/leads?archived=1&offset=${offset}`),
  list: (source?: StudioLeadSource) => cfAuth.request<{ data: LeadListRow[]; platformRole: "platform_owner" | "superadmin" | null }>(source ? "/api/leads?sourceGroup=" + source : "/api/leads"),
  detail: (id: string) => cfAuth.request<LeadDetailResponse>(`/api/leads/${id}`),
  create: (input: NewLeadInput) =>
    cfAuth.request<{ id: string }>("/api/leads", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(input),
    }),
  update: (id: string, patch: {
    lifecycleStage?: LeadStage; urgent?: boolean; nextFollowUpAt?: number | null;
    preferredChannel?: LeadChannel | null; lostReason?: string | null;
  }) => cfAuth.request<{ ok: true; updatedAt: number }>(`/api/leads/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  remove: (id: string, input: { reasonCode: LeadDeletionReasonCode; reasonDetail?: string }) => cfAuth.request<{ ok: true }>(`/api/leads/${id}`, { method: "DELETE", body: JSON.stringify(input) }),
  deletionLog: () => cfAuth.request<{ data: LeadDeletionLog[] }>("/api/leads/deletions"),
  addActivity: (id: string, input: { kind: string; direction?: string; outcome?: string; content?: string }) =>
    cfAuth.request<{ id: string }>(`/api/leads/${id}/activities`, { method: "POST", body: JSON.stringify(input) }),
  claim: (id: string) => cfAuth.request<{ ok: true }>(`/api/leads/${id}/claim`, { method: "POST" }),
  reviewFollowUp: (leadId: string, draftId: string, decision: "approved" | "rejected", revision: number) =>
    cfAuth.request<{ ok: true; revision: number }>(`/api/leads/${leadId}/follow-ups/${draftId}/review`, {
      method: "POST", body: JSON.stringify({ decision, revision }),
    }),
  reviseFollowUp: (leadId: string, draftId: string, input: {
    section: "whatsapp" | "email"; instruction: string; revision: number; idempotencyKey?:string;
  }) => cfAuth.request<{ ok: true; revision: number }>(`/api/leads/${leadId}/follow-ups/${draftId}/revise`, {
    method: "POST",
    headers: { "Idempotency-Key": input.idempotencyKey || crypto.randomUUID() },
    body: JSON.stringify({section:input.section,instruction:input.instruction,revision:input.revision}),
  }),
  markFollowUpSent: (leadId: string, draftId: string, revision: number, channels: Array<"whatsapp" | "email">) =>
    cfAuth.request<{ ok: true; revision: number }>(`/api/leads/${leadId}/follow-ups/${draftId}/sent`, {
      method: "POST", body: JSON.stringify({ revision, channels }),
    }),
  addReminder: (id: string, input: { dueAt: number; note: string; assignedTo?: string }) =>
    cfAuth.request<{ id: string }>(`/api/leads/${id}/reminders`, { method: "POST", body: JSON.stringify(input) }),
  closeReminder: (leadId: string, reminderId: string, status: "done" | "cancelled") =>
    cfAuth.request<{ ok: true }>(`/api/leads/${leadId}/reminders/${reminderId}`, {
      method: "PATCH", body: JSON.stringify({ status }),
    }),
};
