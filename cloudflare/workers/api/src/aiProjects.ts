import {beginThreadsConnection,completeThreadsConnection,disconnectThreadsConnection,threadsConnectionSummary,threadsSourceId,verifyThreadsConnection} from "./threadsSocialConnection";
import {ThreadsError} from "./threadsSocialDelivery";
import { platformCreativeBrief } from "../../../../src/shared/socialCreativeBrief";
import {beginMetaConnection, completeMetaConnection, disconnectMetaConnection, isMetaDirectSource, metaConnectionSummary, MetaConnectionError, metaProject, verifyMetaConnection} from "./metaSocialConnection";
import { metricoolHandoff } from "./socialPublishingRoutes";
import { cancelMetaDelivery, listMetaDeliveries, metaDeliveryRequest, scheduleMetaDelivery } from "./metaSocialDelivery";
import { readJsonBodyUpTo } from "./requestBody";
import {managedStaff,managedPermission} from "./staffAccessPolicy";
import { editorialStates, socialManagerSnapshot, socialContentColumns } from "./socialManager";
import { socialDraftSchema, socialViews, type SocialView } from "../../../../src/shared/socialEditorial";
import { archivePastSocialJobs, createSocialDraft, SOCIAL_DAY } from "./socialEditorial";
import { privilegedMfaSatisfied } from "./mfaPolicy";
import { Hono, type Context } from "hono";
import type { AppBindings } from "./types";
import { hasCapability, platformRoleForUser } from "./authorization";
import { reserveAiCost } from "./aiCostGuard";
import {siteAgentKnowledge} from "./siteAgentKnowledge";
import { runAiCore } from "./aiCore";
import { resolveSocialModelRoute } from "./socialModelRouting";
import { now, sha256 } from "./security";
import { enqueueDueJobs } from "./socialStudioScheduler";
import { proposeAudienceCandidates, type AudienceProfile } from "./socialAudienceOptimizer";
import { createSocialStudioBackup, verifiedSocialBackupObject, type SocialBackupScope } from "./socialStudioBackup";
import {
  AI_CHANNEL_PROVIDERS,
  canTransitionContent,
  editorialExpiry,
  parseGeneratedContent,
  validateAiProjectPatch,
  validateContentGeneration,
} from "./aiProjectPolicy";

const identifier = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;

type ProjectRecord = {
  id: string; organization_id: string | null; slug: string; name: string;
  primary_objective: string; automation_mode: string; content_retention_days: number;
  daily_generation_limit: number; brand_tone: string; target_audience: string;
  core_offer: string; agent_instructions: string; allow_outbound_messages: number;
};

type ProjectAccess = {
  project: ProjectRecord;
  role: "platform_owner" | "superadmin" | "owner" | "manager" | "editor" | "viewer";
  canManage: boolean;
  canCreateContent: boolean;
  canConnect: boolean;
  canHandoff: boolean;
  canProposeSource: boolean;
};

async function projectAccess(c: Context<AppBindings>, key: string, bySlug = false): Promise<ProjectAccess | null> {
  const project = await c.env.DB.prepare(
    `SELECT id, organization_id, slug, name, primary_objective, automation_mode,
            content_retention_days, daily_generation_limit, brand_tone,
            target_audience, core_offer, agent_instructions, allow_outbound_messages
       FROM ai_projects WHERE ${bySlug ? "slug" : "id"} = ?`,
  ).bind(key).first<ProjectRecord>();
  if (!project) return null;
  const platformRole = await platformRoleForUser(c.env.DB, c.get("userId"));
  if (platformRole) return {
    project,
    role: platformRole,
    canManage: !!platformRole,
    canCreateContent: !!platformRole,
    canConnect: !!platformRole,
    canHandoff: !!platformRole,
    canProposeSource: !!platformRole,
  };
  const member = await c.env.DB.prepare(
    "SELECT role FROM ai_project_members WHERE project_id = ? AND user_id = ? AND status = 'active'",
  ).bind(project.id, c.get("userId")).first<{ role: "owner" | "manager" | "editor" | "viewer" }>();
  if (!member) return null;
  const ranked=await managedStaff(c.env.DB,c.get("userId"));
  if(ranked&&!managedPermission(ranked,"ai_projects.read"))return null;
  const [canCreateContent, canHandoff, canProposeSource] = await Promise.all([
    hasCapability(c.env.DB, c.get("userId"), "ai_content.create", project.organization_id || undefined),
    hasCapability(c.env.DB, c.get("userId"), "social.lead_handoff", project.organization_id || undefined),
    hasCapability(c.env.DB, c.get("userId"), "social.source.propose", project.organization_id || undefined),
  ]);
  return {
    project,
    role: member.role,
    canManage: (member.role === "owner" || member.role === "manager")&&(!ranked||managedPermission(ranked,"social.approve")),
    canCreateContent: (member.role !== "viewer" || canCreateContent)&&(!ranked||managedPermission(ranked,"ai_content.create")),
    canConnect: false,
    canHandoff,
    canProposeSource,
  };
}

async function event(c: Context<AppBindings>, projectId: string, action: string, targetType?: string, targetId?: string, metadata: unknown = {}) {
  await c.env.DB.prepare(
    `INSERT INTO ai_project_events
       (id, project_id, actor_user_id, action, target_type, target_id, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    identifier("aipe"), projectId, c.get("userId"), action,
    targetType || null, targetId || null, JSON.stringify(metadata), now(),
  ).run();
}

export const aiProjectsRouter = new Hono<AppBindings>();

// Every mutation in this high-impact workspace requires a current MFA session,
// including changes made by explicitly invited client collaborators.
const requireAiProjectMfa = async (c: Context<AppBindings>, next: () => Promise<void>) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && !(await privilegedMfaSatisfied(c))) {
    return c.json({ error: { code: "mfa_required" } }, 403);
  }
  await next();
};
aiProjectsRouter.use("/api/ai-projects", requireAiProjectMfa);
aiProjectsRouter.use("/api/ai-projects/*", requireAiProjectMfa);

aiProjectsRouter.post("/api/ai-projects", async c => {
  if (!(await platformRoleForUser(c.env.DB, c.get("userId")))) return c.json({error:{code:"forbidden"}},403);
  const input = await readJsonBodyUpTo(c.req.raw, 8192);
  if (!input.ok) return c.json({error:{code:input.error}},input.error === "payload_too_large" ? 413 : 400);
  const b = input.value as {name?: unknown; summary?: unknown; objective?: unknown} | null;
  if (!b || typeof b.name !== "string" || !b.name.trim() || b.name.length>180 || typeof b.summary !== "string" || b.summary.length>2000 || !["sales","promotion","visibility","monetization","community"].includes(String(b.objective))) return c.json({error:{code:"invalid_project"}},400);
  const key = c.req.header("Idempotency-Key") || "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) return c.json({error:{code:"idempotency_key_required"}},400);
  const hash = await sha256(JSON.stringify({name:b.name.trim(),summary:b.summary.trim(),objective:b.objective}));
  const scope = `ai-project-create:${c.get("userId")}`;
  const previous = () => c.env.DB.prepare("SELECT request_hash,response_json FROM idempotency_keys WHERE scope=? AND idempotency_key=? AND expires_at>?").bind(scope,key,now()).first<{request_hash:string;response_json:string}>();
  const cached = await previous();
  if (cached) return cached.request_hash===hash ? c.json(JSON.parse(cached.response_json),201) : c.json({error:{code:"idempotency_key_reused"}},409);
  const id = identifier("aip"), timestamp = now();
  const slug = `${b.name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60)||"proiect-ai"}-${crypto.randomUUID().slice(0,8)}`;
  const result = {id,slug};
  try {
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO idempotency_keys(scope,idempotency_key,request_hash,response_status,response_json,created_at,expires_at) VALUES(?,?,?,201,?,?,?)").bind(scope,key,hash,JSON.stringify(result),timestamp,timestamp+86400000),
      c.env.DB.prepare("INSERT INTO ai_projects(id,slug,name,product_key,summary,primary_objective,ownership_scope,status,automation_mode,allow_outbound_messages,created_by,created_at,updated_at) VALUES(?,?,?,'other',?,?,'agency','setup','approval',0,?,?,?)").bind(id,slug,b.name.trim(),b.summary.trim(),b.objective,c.get("userId"),timestamp,timestamp),
      c.env.DB.prepare("INSERT INTO ai_project_events(id,project_id,actor_user_id,action,metadata_json,created_at) VALUES(?,?,?,'ai_project.create','{}',?)").bind(identifier("aipe"),id,c.get("userId"),timestamp),
    ]);
    return c.json(result,201);
  } catch {
    const raced = await previous();
    if (raced) return raced.request_hash===hash ? c.json(JSON.parse(raced.response_json),201) : c.json({error:{code:"idempotency_key_reused"}},409);
    return c.json({error:{code:"project_create_failed"}},409);
  }
});

aiProjectsRouter.get("/api/ai-projects", async (c) => {
  const platformRole = await platformRoleForUser(c.env.DB, c.get("userId"));
  const membershipFilter = platformRole
    ? ""
    : "WHERE EXISTS (SELECT 1 FROM ai_project_members member WHERE member.project_id = project.id AND member.user_id = ? AND member.status = 'active')";
  const query = c.env.DB.prepare(
    `SELECT project.id, project.organization_id, project.slug, project.name,
            project.product_key, project.ownership_scope, project.summary,
            project.status, project.primary_objective, project.automation_mode,
            project.memory_status, project.updated_at,
            (SELECT COUNT(*) FROM ai_project_channels channel WHERE channel.project_id = project.id) AS channels_total,
            (SELECT COUNT(*) FROM ai_project_channels channel WHERE channel.project_id = project.id AND channel.connection_status = 'connected') AS channels_connected,
            (SELECT COUNT(*) FROM ai_project_agents agent WHERE agent.project_id = project.id) AS agents_total,
            (SELECT COUNT(*) FROM ai_project_agents agent WHERE agent.project_id = project.id AND agent.status = 'ready') AS agents_ready,
            (SELECT COUNT(*) FROM ai_content_items content WHERE content.project_id = project.id AND content.status IN ('draft','pending_approval') AND content.created_at > CASE WHEN project.slug = 'avyron-web' THEN ? ELSE 0 END) AS content_pending
       FROM ai_projects project ${membershipFilter}
      ORDER BY CASE project.status WHEN 'active' THEN 0 WHEN 'setup' THEN 1 WHEN 'paused' THEN 2 ELSE 3 END,
               project.updated_at DESC`,
  );
  const rows = platformRole ? await query.bind(now() - 3 * 86_400_000).all() : await query.bind(now() - 3 * 86_400_000, c.get("userId")).all();
  return c.json({ data: rows.results, platformRole });
});

const metaConnectionPath = "/api/ai-projects/:projectId/social-manager/meta-connection";
aiProjectsRouter.get(metaConnectionPath, async c => {
  const access = await projectAccess(c,c.req.param("projectId"));
  if (access?.project.id !== metaProject) return c.json({error:{code:"not_found"}},404);
  c.header("Cache-Control","private, no-store");
  return c.json(await metaConnectionSummary(c.env,access.canConnect));
});
aiProjectsRouter.post(`${metaConnectionPath}/:action`, async c => {
  const access = await projectAccess(c,c.req.param("projectId"));
  if (access?.project.id !== metaProject) return c.json({error:{code:"not_found"}},404);
  if (!access.canConnect) return c.json({error:{code:"platform_owner_required"}},403);
  c.header("Cache-Control","private, no-store");
  const actor = c.get("userId"), session = c.get("sessionId"), action = c.req.param("action");
  try {
    if (action === "connect") return c.json(await beginMetaConnection(c.env,actor,session));
    if (action === "complete") {
      const body = await readJsonBodyUpTo(c.req.raw,8192);
      if (!body.ok) return c.json({error:{code:body.error}},400);
      const input = body.value as {state?:string;code?:string} | null;
      await completeMetaConnection(c.env,actor,session,input?.state || "",input?.code || "");
    } else if (action === "verify") await verifyMetaConnection(c.env);
    else if (action === "disconnect") await disconnectMetaConnection(c.env);
    else return c.json({error:{code:"not_found"}},404);
    await event(c,metaProject,"social.meta." + action,"channel","meta");
    return c.json(await metaConnectionSummary(c.env,true));
  } catch (err) {
    if (!(err instanceof MetaConnectionError)) throw err;
    return c.json({error:{code:err.code}},err.code === "meta_provider_unavailable" ? 502 : 409);
  }
});

const threadsConnectionPath = "/api/ai-projects/:projectId/social-manager/threads-connection";
aiProjectsRouter.get(threadsConnectionPath, async c => {
  const access = await projectAccess(c,c.req.param("projectId"));
  if (access?.project.id !== metaProject) return c.json({error:{code:"not_found"}},404);
  c.header("Cache-Control","private, no-store");
  return c.json(await threadsConnectionSummary(c.env,access.canConnect));
});
aiProjectsRouter.post(`${threadsConnectionPath}/:action`, async c => {
  const access = await projectAccess(c,c.req.param("projectId"));
  if (access?.project.id !== metaProject) return c.json({error:{code:"not_found"}},404);
  if (!access.canConnect) return c.json({error:{code:"platform_owner_required"}},403);
  c.header("Cache-Control","private, no-store");
  const actor = c.get("userId"), session = c.get("sessionId"), action = c.req.param("action");
  try {
    if (action === "connect") return c.json(await beginThreadsConnection(c.env,actor,session));
    if (action === "complete") {
      const body = await readJsonBodyUpTo(c.req.raw,8192);
      if (!body.ok) return c.json({error:{code:body.error}},400);
      const input = body.value as {state?:string;code?:string} | null;
      await completeThreadsConnection(c.env,actor,session,input?.state || "",input?.code || "");
    } else if (action === "verify") await verifyThreadsConnection(c.env);
    else if (action === "disconnect") await disconnectThreadsConnection(c.env);
    else return c.json({error:{code:"not_found"}},404);
    await event(c,metaProject,"social.threads." + action,"channel","threads");
    return c.json(await threadsConnectionSummary(c.env,true));
  } catch (err) {
    if (!(err instanceof ThreadsError)) throw err;
    return c.json({error:{code:err.code}},err.code === "threads_provider_unavailable" ? 502 : 409);
  }
});

aiProjectsRouter.get("/api/ai-projects/:slug/social-manager", async c => {
  c.header("Cache-Control", "private, no-store");
  const access=await projectAccess(c,c.req.param("slug"),true);
  if(!access)return c.json({error:{code:"not_found"}},404);
  const status=c.req.query("status"),raw=c.req.query("offset")||"0",view=c.req.query("view")||"focus",query=c.req.query("q")?.trim();
  if((status&&!editorialStates.includes(status as typeof editorialStates[number]))||!/^\d{1,6}$/.test(raw)||!socialViews.includes(view as SocialView)||(query?.length||0)>120)return c.json({error:{code:"invalid_filter"}},400);
  return c.json(await socialManagerSnapshot(c.env,access.project,{status,offset:Number(raw),view:view as SocialView,query},access.canManage,access.canCreateContent,access.canConnect));
});

// Manual/Codex handoffs use the same material, membership, MFA and approval path.
aiProjectsRouter.post("/api/ai-projects/:projectId/social-manager/drafts", async c => {
  const access=await projectAccess(c,c.req.param("projectId"));
  if(!access)return c.json({error:{code:"not_found"}},404);
  if(!access.canCreateContent)return c.json({error:{code:"content_edit_required"}},403);
  const input=await readJsonBodyUpTo(c.req.raw,196608);
  if(!input.ok)return c.json({error:{code:input.error}},input.error==='payload_too_large'?413:400);
  const parsed=socialDraftSchema.safeParse(input.value);
  if(!parsed.success)return c.json({error:{code:"invalid_editorial_material",message:"Completează titlul, textul și cel puțin un canal. Verifică datele pachetului."}},400);
  const intent=c.req.header('Idempotency-Key');
  if(!intent||!/^[A-Za-z0-9_-]{16,128}$/.test(intent))return c.json({error:{code:"idempotency_key_required"}},400);
  try {
    const result=await createSocialDraft(c.env,access.project,c.get('userId'),parsed.data,null,intent);
    if('error' in result)return c.json({error:{code:result.error}},409);
    return c.json(result,result.replayed?200:201);
  } catch(error) {
    // A racing retry may have committed the same source. Resolve through the same intent.
    if(!/UNIQUE constraint/i.test(String(error)))throw error;
    const result=await createSocialDraft(c.env,access.project,c.get('userId'),parsed.data,null,intent);
    return 'error' in result?c.json({error:{code:result.error}},409):c.json(result);
  }
});

aiProjectsRouter.put('/api/ai-projects/:projectId/social-manager/drafts/:contentId',async c=>{
  const access=await projectAccess(c,c.req.param('projectId'));
  if(!access)return c.json({error:{code:'not_found'}},404);
  if(!access.canCreateContent)return c.json({error:{code:'content_edit_required'}},403);
  const input=await readJsonBodyUpTo(c.req.raw,196608);if(!input.ok)return c.json({error:{code:input.error}},400);
  const body=input.value as Record<string,unknown>|null;
  const parsed=socialDraftSchema.safeParse(body?.draft);
  if(!parsed.success||!Number.isSafeInteger(body?.expectedUpdatedAt))return c.json({error:{code:'invalid_editorial_material'}},400);
  const draft=parsed.data,stamp=Math.max(now(),Number(body!.expectedUpdatedAt)+1);
  const replaceVariants = Object.prototype.hasOwnProperty.call(body!.draft, "variants");
  const [updated]=await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE ai_content_items SET title=?,caption=?,format=?,objective=?,channels_json=?,visual_direction=?,cta=?,hashtags_json=?,scheduled_at=?,reusable=?,status=?,source_metadata_json=CASE WHEN ? THEN json_set(source_metadata_json,'$.variants',json(?)) ELSE source_metadata_json END,approved_by=NULL,approved_at=NULL,updated_at=?
      WHERE id=? AND project_id=? AND updated_at=? AND archived_at IS NULL AND status IN('draft','pending_approval','rejected') AND expires_at>?`)
      .bind(draft.title,draft.caption,draft.format,draft.objective,JSON.stringify(draft.channels),draft.visualDirection,draft.cta,JSON.stringify(draft.hashtags),draft.scheduledAt,draft.reusable?1:0,draft.requestApproval?'pending_approval':'draft',replaceVariants?1:0,JSON.stringify(draft.variants),stamp,c.req.param('contentId'),access.project.id,body!.expectedUpdatedAt,now()),
    c.env.DB.prepare(`INSERT INTO ai_project_events(id,project_id,actor_user_id,action,target_type,target_id,metadata_json,created_at) SELECT ?,?,?,'social_studio.draft.revised','ai_content',?,'{}',? WHERE changes()=1`)
      .bind(identifier('aipe'),access.project.id,c.get('userId'),c.req.param('contentId'),stamp),
    c.env.DB.prepare(`UPDATE ai_social_jobs SET status=?,updated_at=? WHERE project_id=? AND content_id=? AND archived_at IS NULL AND plan_review_state<>'rejected' AND status NOT IN('generating','completed') AND EXISTS(SELECT 1 FROM ai_content_items WHERE id=content_id AND updated_at=?)`)
      .bind(draft.requestApproval?'awaiting_approval':'draft_ready',stamp,access.project.id,c.req.param('contentId'),stamp),
  ]);
  return updated.meta.changes?c.json({ok:true,updatedAt:stamp}):c.json({error:{code:'material_changed',message:'Materialul a fost modificat, finalizat sau arhivat. Reîncarcă înainte de editare.'}},409);
});

aiProjectsRouter.post('/api/ai-projects/:projectId/social-manager/drafts/:contentId/reuse',async c=>{
  const access=await projectAccess(c,c.req.param('projectId'));
  if(!access)return c.json({error:{code:'not_found'}},404);
  if(!access.canCreateContent)return c.json({error:{code:'content_edit_required'}},403);
  const input=await readJsonBodyUpTo(c.req.raw,4096);if(!input.ok)return c.json({error:{code:input.error}},400);
  const body=input.value as {expectedUpdatedAt?:number;scheduledAt?:number|null}|null,intent=c.req.header('Idempotency-Key');
  if(!body||!Number.isSafeInteger(body.expectedUpdatedAt)||!intent||!/^[A-Za-z0-9_-]{16,128}$/.test(intent))return c.json({error:{code:'invalid_reuse'}},400);
  const item=await c.env.DB.prepare(`SELECT ${socialContentColumns} FROM ai_content_items WHERE id=? AND project_id=? AND status NOT IN('published','scheduled')`)
    .bind(c.req.param('contentId'),access.project.id).first<Record<string,unknown>>();
  if(!item)return c.json({error:{code:'not_found'}},404);
  if(item.updated_at!==body.expectedUpdatedAt)return c.json({error:{code:'material_changed'}},409);
  const metadata=JSON.parse(String(item.source_metadata_json)),draft=socialDraftSchema.safeParse({title:item.title,caption:item.caption,format:item.format,objective:item.objective,channels:JSON.parse(String(item.channels_json)),visualDirection:item.visual_direction,cta:item.cta,hashtags:JSON.parse(String(item.hashtags_json)),scheduledAt:body.scheduledAt??now(),reusable:false,variants:metadata.variants||[],provenance:{assetIds:metadata.assetIds||[],assetState:metadata.assetState,pendingAssets:metadata.pendingAssets,placements:[]}});
  if(!draft.success)return c.json({error:{code:'invalid_reuse'}},400);
  const result=await createSocialDraft(c.env,access.project,c.get('userId'),draft.data,String(item.id),intent);
  return 'error' in result?c.json({error:{code:result.error}},409):c.json(result,result.replayed?200:201);
});

aiProjectsRouter.get("/api/ai-projects/:projectId/social-manager/meta-deliveries", async c => {
  c.header("Cache-Control", "private, no-store");
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({error:{code:"not_found"}},404);
  const contentId = c.req.query("contentId");
  if (contentId !== undefined && (!contentId || contentId.length > 160)) return c.json({error:{code:"invalid_filter"}},400);
  return c.json(await listMetaDeliveries(c.env, access.project.id, contentId));
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-manager/drafts/:contentId/meta-deliveries", async c => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({error:{code:"not_found"}},404);
  if (!access.canManage) return c.json({error:{code:"approval_required"}},403);
  const input = await readJsonBodyUpTo(c.req.raw,32768);
  if (!input.ok) return c.json({error:{code:input.error}},input.error==="payload_too_large"?413:400);
  const body = metaDeliveryRequest.safeParse(input.value);
  if (!body.success) return c.json({error:{code:"invalid_meta_delivery"}},400);
  const result = await scheduleMetaDelivery(c.env, access.project.id, c.req.param("contentId"), c.get("userId"), body.data);
  return "error" in result ? c.json({error:{code:result.error}},409) : c.json(result);
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-manager/meta-deliveries/:deliveryId/cancel", async c => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({error:{code:"not_found"}},404);
  if (!access.canManage) return c.json({error:{code:"approval_required"}},403);
  const cancelled = await cancelMetaDelivery(c.env, access.project.id, c.req.param("deliveryId"), c.get("userId"));
  return cancelled ? c.json({ok:true}) : c.json({error:{code:"placement_changed"}},409);
});

aiProjectsRouter.post('/api/ai-projects/:projectId/social-manager/archive',async c=>{
  const access=await projectAccess(c,c.req.param('projectId'));
  if(!access)return c.json({error:{code:'not_found'}},404);
  if(!access.canManage)return c.json({error:{code:'forbidden'}},403);
  const input=await readJsonBodyUpTo(c.req.raw,4096);if(!input.ok)return c.json({error:{code:input.error}},input.error==='payload_too_large'?413:400);
  const body=input.value as {confirmed?:boolean}|null;
  if(body?.confirmed!==true)return c.json({error:{code:'confirmation_required'}},400);
  const archived=await archivePastSocialJobs(c.env,now(),access.project.id);
  await event(c,access.project.id,'social_studio.queue.archived','ai_project',access.project.id,{archived});
  return c.json({ok:true,archived});
});

aiProjectsRouter.get("/api/ai-projects/:projectId/social-manager/metricool-handoff/:contentId", async c => {
  c.header("Cache-Control", "private, no-store");
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access || access.project.id !== "aip_avyron_web") return c.json({error:{code:"not_found"}},404);
  if (!access.canManage) return c.json({error:{code:"forbidden"}},403);
  const {revision,channel,account,placement} = c.req.query();
  if (!/^[1-9]\d{0,14}$/.test(revision || "") || !channel || !account?.trim() || account.length>160 || !placement?.trim() || placement.length>60)
    return c.json({error:{code:"exact_placement_required"}},400);
  const result = await metricoolHandoff(c.env,access.project.id,c.req.param("contentId"),Number(revision),channel,account,placement);
  return "error" in result ? c.json({error:{code:result.error}},409) : c.json(result);
});

aiProjectsRouter.get('/api/ai-projects/:projectId/social-assets/:assetId',async c=>{
  const access=await projectAccess(c,c.req.param('projectId'));
  if(!access)return c.json({error:{code:'not_found'}},404);
  const asset=await c.env.DB.prepare("SELECT object_key,r2_bucket,mime_type,sha256,provenance_json FROM ai_social_assets WHERE id=? AND project_id=? AND status='active'")
    .bind(c.req.param('assetId'),access.project.id).first<{object_key:string;r2_bucket:string;mime_type:string;sha256:string;provenance_json:string}>();
  if(!asset)return c.json({error:{code:'not_found'}},404);
  // Only trusted, internally generated assets use this route. External uploads keep native scan gates.
  if(JSON.parse(asset.provenance_json).origin!=='internal_generated')return c.json({error:{code:'external_asset_requires_scan'}},403);
  const object=await (asset.r2_bucket==='media'?c.env.MEDIA:c.env.FILES).get(asset.object_key);
  if(!object)return c.json({error:{code:'asset_missing'}},404);
  const inline=['image/png','image/webp','image/jpeg'].includes(asset.mime_type);
  return new Response(object.body,{headers:{'Content-Type':asset.mime_type,'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':`${inline?'inline':'attachment'}; filename="avyron-${c.req.param('assetId').replace(/[^a-zA-Z0-9_-]/g,'')}.${asset.mime_type==='image/png'?'png':'bin'}"`}});
});

aiProjectsRouter.get("/api/ai-projects/:slug", async (c) => {
  const access = await projectAccess(c, c.req.param("slug"), true);
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  const project = await c.env.DB.prepare("SELECT * FROM ai_projects WHERE id = ?")
    .bind(access.project.id).first();
  const [channels, agents, content, memories, competitors, members, events, socialPolicy, socialJobs, socialSources, socialOpportunities, socialTools, socialModelRoutes, socialAccounts, audienceRuns, audienceCandidates, socialDesignProfiles, socialBackups, socialAssets, operatorBindings, executionRoutes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT channel.*, connection.provider AS verified_provider,
              connection.status AS verified_connection_status, connection.last_validated_at
         FROM ai_project_channels channel
         LEFT JOIN source_connections connection ON connection.id = channel.connection_id
        WHERE channel.project_id = ? ORDER BY channel.provider`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT assigned.agent_slug, assigned.role, assigned.status, assigned.autonomy,
              assigned.capabilities_json, assigned.instructions, assigned.quality_score,
              assigned.last_trained_at, assigned.last_run_at, registry.name,
              registry.mission, registry.accent, registry.current_version
         FROM ai_project_agents assigned
         JOIN ai_agents registry ON registry.slug = assigned.agent_slug
        WHERE assigned.project_id = ?
        ORDER BY CASE assigned.status WHEN 'ready' THEN 0 WHEN 'training' THEN 1 ELSE 2 END, assigned.role`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id, generated_by_agent, format, objective, channels_json, title, caption,
              visual_direction, cta, hashtags_json, status, scheduled_at,
              published_at, expires_at, created_at, updated_at
         FROM ai_content_items WHERE project_id = ? AND status <> 'expired'
           AND (status IN ('published','scheduled') OR created_at > CASE WHEN ? = 'avyron-web' THEN ? ELSE 0 END)
        ORDER BY CASE status WHEN 'pending_approval' THEN 0 ELSE 1 END, created_at DESC LIMIT 60`,
    ).bind(access.project.id, access.project.slug, now() - 3 * 86_400_000).all(),
    c.env.DB.prepare(
      `SELECT id, kind, summary, source_url, confidence, status, observed_at, expires_at
         FROM ai_project_memories WHERE project_id = ? AND expires_at > ?
        ORDER BY status = 'approved' DESC, observed_at DESC LIMIT 40`,
    ).bind(access.project.id, now()).all(),
    c.env.DB.prepare(
      "SELECT * FROM ai_project_competitors WHERE project_id = ? ORDER BY scope, name LIMIT 60",
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT member.user_id, member.role, member.status, member.granted_at,
              account.email, account.display_name
         FROM ai_project_members member JOIN users account ON account.id = member.user_id
        WHERE member.project_id = ? ORDER BY member.role, account.display_name`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      "SELECT action, target_type, target_id, created_at FROM ai_project_events WHERE project_id = ? ORDER BY created_at DESC LIMIT 30",
    ).bind(access.project.id).all(),
    c.env.DB.prepare("SELECT * FROM ai_social_policies WHERE project_id=?")
      .bind(access.project.id).first(),
    c.env.DB.prepare(
      `SELECT id,schedule_key,kind,format,primary_channel,topic,brief_json,status,due_at,
              content_id,blog_post_id,attempt_count,last_error_code,created_at,updated_at,completed_at
         FROM ai_social_jobs WHERE project_id=? ORDER BY due_at DESC LIMIT 80`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id,kind,title,canonical_url,source_label,scope,evidence_json,insight,status,
              observed_at,expires_at,created_at,updated_at
         FROM ai_social_sources WHERE project_id=? ORDER BY observed_at DESC LIMIT 80`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id,channel,external_object_id,provenance_url,business_name,business_signal,
              intent_score,recommended_action,proposed_message,status,lead_candidate_id,
              reviewed_at,created_at,updated_at
         FROM ai_social_opportunities WHERE project_id=?
        ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,intent_score DESC,created_at DESC LIMIT 80`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT provider,capability,billing_mode,status,requires_approval,max_calls_per_day,notes,last_checked_at
         FROM ai_social_tool_policies WHERE project_id=? ORDER BY provider,capability`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT route_key,provider,model_id,modality,execution_mode,billing_mode,status,priority,
              max_output_tokens,daily_unit_limit,source_url,license_spdx,storage_policy,notes,last_verified_at
         FROM ai_social_model_routes WHERE project_id=? ORDER BY route_key,priority`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id,provider,surface,label,external_account_id,connection_status,review_status,timezone,
              daily_review_hour,daily_review_minute,cleanup_limit,growth_limit,require_approval,
              last_snapshot_at,last_review_at,last_error_code,created_at,updated_at
         FROM ai_social_accounts WHERE project_id=? ORDER BY provider,label`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT run.id,run.account_id,account.provider,account.surface,account.label,run.review_date,run.status,
              run.cleanup_limit,run.growth_limit,run.cleanup_count,run.growth_count,run.due_at,
              run.approved_at,run.completed_at,run.last_error_code,run.created_at,run.updated_at
         FROM ai_social_audience_runs run JOIN ai_social_accounts account ON account.id=run.account_id
        WHERE account.project_id=? ORDER BY run.due_at DESC LIMIT 80`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT candidate.id,candidate.run_id,candidate.relationship_id,candidate.action,candidate.score,
              candidate.reasons_json,candidate.protection_json,candidate.status,candidate.approved_at,
              candidate.executed_at,candidate.last_error_code,relationship.profile_url,relationship.handle,
              relationship.display_name,relationship.relationship,relationship.profile_kind,
              relationship.business_category,relationship.website_url,relationship.website_state,
              relationship.activity_state,relationship.follows_back,relationship.relevance_score,
              relationship.intent_score
         FROM ai_social_audience_candidates candidate
         JOIN ai_social_audience_runs run ON run.id=candidate.run_id
         JOIN ai_social_accounts account ON account.id=run.account_id
         JOIN ai_social_relationships relationship ON relationship.id=candidate.relationship_id
        WHERE account.project_id=? ORDER BY run.due_at DESC,candidate.action,candidate.score DESC LIMIT 200`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id,version,status,profile_json,source_sha256,source_object_key,created_at,approved_at,updated_at
         FROM ai_social_design_profiles WHERE project_id=? ORDER BY version DESC LIMIT 12`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id,scope,status,schema_version,manifest_sha256,byte_size,row_counts_json,
              started_at,completed_at,verified_at,last_error_code
         FROM ai_social_backup_runs WHERE project_id=? ORDER BY started_at DESC LIMIT 30`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT id,content_id,asset_group_id,channel,role,r2_bucket,object_key,mime_type,
              width,height,duration_ms,byte_size,sha256,provenance_json,status,created_at,updated_at
         FROM ai_social_assets WHERE project_id=? AND status<>'deleted' ORDER BY created_at DESC LIMIT 120`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT binding.agent_slug,binding.operator_role,binding.status,binding.permissions_json,binding.synced_at,
              account.display_name,account.email
         FROM agent_operator_bindings binding
         JOIN users account ON account.id=binding.user_id
        WHERE binding.project_id=? AND account.disabled_at IS NULL
        ORDER BY binding.agent_slug`,
    ).bind(access.project.id).all(),
    c.env.DB.prepare(
      `SELECT route.agent_slug,route.task_key,route.action_class,route.executor,
              route.requires_approval,route.max_daily_runs,route.limit_mode,route.status,route.notes
         FROM agent_execution_routes route
        WHERE route.agent_slug IN (SELECT agent_slug FROM ai_project_agents WHERE project_id=?)
           OR route.agent_slug='leads'
        ORDER BY route.agent_slug,route.executor,route.task_key`,
    ).bind(access.project.id).all(),
  ]);
  return c.json({
    project: project && access.project.slug === "avyron-web" ? { ...project, content_retention_days: 3 } : project,
    channels: channels.results,
    agents: agents.results,
    content: content.results,
    memories: memories.results,
    competitors: competitors.results,
    members: members.results,
    events: events.results,
    socialPolicy,
    socialJobs: socialJobs.results,
    socialSources: socialSources.results,
    socialOpportunities: socialOpportunities.results,
    socialTools: socialTools.results,
    socialModelRoutes: socialModelRoutes.results,
    socialAccounts: socialAccounts.results,
    audienceRuns: audienceRuns.results,
    audienceCandidates: audienceCandidates.results,
    socialDesignProfiles: socialDesignProfiles.results,
    socialBackups: socialBackups.results,
    socialAssets: socialAssets.results,
    operatorBindings: operatorBindings.results,
    executionRoutes: executionRoutes.results,
    permission: {
      role: access.role, canManage: access.canManage,
      canCreateContent: access.canCreateContent, canConnect: access.canConnect,
      canHandoff: access.canHandoff, canProposeSource: access.canProposeSource,
    },
  });
});

const PROJECT_FIELD_MAP = {
  status: "status", primaryObjective: "primary_objective", automationMode: "automation_mode",
  brandTone: "brand_tone", targetAudience: "target_audience", coreOffer: "core_offer",
  agentInstructions: "agent_instructions", dailyGenerationLimit: "daily_generation_limit",
  contentRetentionDays: "content_retention_days", rawDataRetentionDays: "raw_data_retention_days",
  maxAssetBytes: "max_asset_bytes", allowOutboundMessages: "allow_outbound_messages",
} as const;

aiProjectsRouter.patch("/api/ai-projects/:projectId", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const parsed = validateAiProjectPatch(await c.req.json<unknown>().catch(() => null));
  if (!parsed.ok) return c.json({ error: { code: parsed.code, field: parsed.field } }, 400);
  const patch = parsed.value;
  if (access.project.slug === "avyron-web" && patch.contentRetentionDays !== undefined) {
    return c.json({ error: { code: "fixed_editorial_retention" } }, 400);
  }
  if ((patch.automationMode === "automatic" || patch.allowOutboundMessages === true) && !access.canConnect) {
    return c.json({ error: { code: "platform_owner_approval_required" } }, 403);
  }
  if (patch.automationMode === "automatic" || patch.allowOutboundMessages === true) {
    const verified = await c.env.DB.prepare(
      `SELECT COUNT(*) AS count FROM ai_project_channels channel
        JOIN source_connections connection ON connection.id = channel.connection_id
       WHERE channel.project_id = ? AND channel.connection_status = 'connected'
         AND connection.status = 'active'`,
    ).bind(access.project.id).first<{ count: number }>();
    if (!verified?.count) return c.json({ error: { code: "verified_connection_required" } }, 409);
  }
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [wire, column] of Object.entries(PROJECT_FIELD_MAP)) {
    const value = patch[wire as keyof typeof patch];
    if (value === undefined) continue;
    sets.push(`${column} = ?`);
    values.push(typeof value === "boolean" ? Number(value) : value);
  }
  const timestamp = now();
  sets.push("updated_at = ?"); values.push(timestamp, access.project.id);
  await c.env.DB.prepare(`UPDATE ai_projects SET ${sets.join(", ")} WHERE id = ?`).bind(...values).run();
  await event(c, access.project.id, "ai_project.strategy.update", "ai_project", access.project.id, { fields: Object.keys(patch) });
  return c.json({ ok: true });
});

aiProjectsRouter.patch("/api/ai-projects/:projectId/channels/:provider", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canConnect) return c.json({ error: { code: "platform_owner_required" } }, 403);
  const provider = c.req.param("provider");
  if (!(AI_CHANNEL_PROVIDERS as readonly string[]).includes(provider)) {
    return c.json({ error: { code: "invalid_provider" } }, 400);
  }
  const body = await c.req.json<{ status?: string; connectionId?: string | null; accountLabel?: string | null }>().catch(() => null);
  const status = String(body?.status || "");
  if (!body || !["disconnected", "verifying", "connected", "error", "paused"].includes(status)) {
    return c.json({ error: { code: "invalid_connection_state" } }, 400);
  }
  const connectionId = body.connectionId || null;
  const directSource = (id: string | null | undefined) => id === threadsSourceId || isMetaDirectSource(id);
  const existing = access.project.id === metaProject && ["facebook","instagram","threads"].includes(provider)
    ? await c.env.DB.prepare("SELECT connection_id FROM ai_project_channels WHERE project_id=? AND provider=?")
        .bind(metaProject,provider).first<{connection_id:string|null}>()
    : null;
  if (directSource(connectionId) || directSource(existing?.connection_id)) {
    return c.json({error:{code:provider === "threads" ? "use_threads_connection_settings" : "use_meta_connection_settings"}},409);
  }
  if (status === "connected") {
    const connection = connectionId ? await c.env.DB.prepare(
      `SELECT id FROM source_connections
        WHERE id = ? AND provider = ? AND purpose IN ('publishing','analytics')
          AND status = 'active'
          AND ((organization_id = ?) OR (organization_id IS NULL AND ? IS NULL))`,
    ).bind(connectionId, provider, access.project.organization_id, access.project.organization_id).first() : null;
    if (!connection) return c.json({ error: { code: "verified_connection_required" } }, 409);
  }
  const timestamp = now();
  await c.env.DB.prepare(
    `UPDATE ai_project_channels
        SET connection_id = ?, account_label = ?, connection_status = ?,
            allowed_actions_json = ?, updated_by = ?, updated_at = ?
      WHERE project_id = ? AND provider = ?`,
  ).bind(
    connectionId, String(body.accountLabel || "").trim().slice(0, 160) || null, status,
    status === "connected" ? '["read","draft"]' : '["read"]',
    c.get("userId"), timestamp, access.project.id, provider,
  ).run();
  if (["facebook", "instagram", "tiktok"].includes(provider)) {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE ai_social_accounts SET connection_id=?,connection_status=?,updated_at=?
          WHERE project_id=? AND provider=?`,
      ).bind(connectionId, status, timestamp, access.project.id, provider),
      c.env.DB.prepare(
        `UPDATE ai_social_audience_runs SET status='awaiting_data',updated_at=?
          WHERE account_id IN (SELECT id FROM ai_social_accounts WHERE project_id=? AND provider=? AND connection_status='connected')
            AND status='awaiting_connection'`,
      ).bind(timestamp, access.project.id, provider),
    ]);
  }
  await event(c, access.project.id, "ai_project.channel.update", "channel", provider, { status });
  return c.json({ ok: true });
});

const SOCIAL_SOURCE_KINDS = new Set(["current_post", "competitor_post", "trend", "industry_news", "pdf_book", "website", "analytics"]);
const SOCIAL_SOURCE_SCOPES = new Set(["owned", "local", "national", "international", "internal"]);
const AUDIENCE_PROVIDERS = new Set(["facebook", "instagram", "tiktok"]);
const AUDIENCE_SURFACES = new Set(["profile", "page", "professional", "business", "creator"]);
const AUDIENCE_RELATIONSHIPS = new Set(["friend", "following", "follower", "mutual", "requested", "suggested"]);
const AUDIENCE_PROFILE_KINDS = new Set(["business", "organization", "creator", "personal", "unknown"]);
const AUDIENCE_WEBSITE_STATES = new Set(["none", "weak", "adequate", "unknown"]);
const AUDIENCE_ACTIVITY_STATES = new Set(["active", "inactive", "unknown"]);
const AUDIENCE_PROTECTIONS = new Set(["conversation", "engagement", "contacted", "lead", "client", "partner", "manual", "do_not_contact"]);

aiProjectsRouter.post("/api/ai-projects/:projectId/audience/accounts", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canConnect) return c.json({ error: { code: "platform_owner_required" } }, 403);
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const provider = String(body?.provider || "");
  const surface = String(body?.surface || "");
  const label = String(body?.label || "").trim().slice(0, 120);
  if (!AUDIENCE_PROVIDERS.has(provider) || !AUDIENCE_SURFACES.has(surface) || label.length < 2) {
    return c.json({ error: { code: "invalid_audience_account" } }, 400);
  }
  const id = identifier("asa");
  const timestamp = now();
  const channel = await c.env.DB.prepare(
    `SELECT connection_id,connection_status FROM ai_project_channels
      WHERE project_id=? AND provider=?`,
  ).bind(access.project.id, provider).first<{ connection_id: string | null; connection_status: string }>();
  // A manually entered label does not prove that this is the Page or professional
  // account bound to the native Meta grant.
  const inheritConnection = channel?.connection_status === "connected" && !isMetaDirectSource(channel.connection_id);
  try {
    await c.env.DB.prepare(
      `INSERT INTO ai_social_accounts
        (id,project_id,provider,surface,label,connection_id,connection_status,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    ).bind(
      id, access.project.id, provider, surface, label,
      inheritConnection ? channel.connection_id : null,
      inheritConnection ? "connected" : "disconnected",
      timestamp, timestamp,
    ).run();
  } catch (error) {
    if (String(error).toLowerCase().includes("unique")) return c.json({ error: { code: "audience_account_exists" } }, 409);
    throw error;
  }
  await event(c, access.project.id, "social_audience.account.create", "social_account", id, { provider, surface, label });
  return c.json({ id }, 201);
});

aiProjectsRouter.post("/api/ai-projects/:projectId/audience/accounts/:accountId/snapshot", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canConnect) return c.json({ error: { code: "platform_owner_required" } }, 403);
  const account = await c.env.DB.prepare(
    "SELECT id,cleanup_limit,growth_limit FROM ai_social_accounts WHERE id=? AND project_id=?",
  ).bind(c.req.param("accountId"), access.project.id).first<{ id: string; cleanup_limit: number; growth_limit: number }>();
  if (!account) return c.json({ error: { code: "audience_account_not_found" } }, 404);
  const body = await c.req.json<{ profiles?: Array<Record<string, unknown>> }>().catch(() => null);
  if (!body?.profiles || !Array.isArray(body.profiles) || body.profiles.length > 1_000) {
    return c.json({ error: { code: "invalid_audience_snapshot" } }, 400);
  }
  const timestamp = now();
  for (const item of body.profiles) {
    const externalProfileId = String(item.externalProfileId || "").trim().slice(0, 240);
    const profileUrl = String(item.profileUrl || "").trim().slice(0, 1_000);
    const relationship = String(item.relationship || "");
    const profileKind = String(item.profileKind || "unknown");
    const websiteState = String(item.websiteState || "unknown");
    const activityState = String(item.activityState || "unknown");
    if (!externalProfileId || !AUDIENCE_RELATIONSHIPS.has(relationship) || !AUDIENCE_PROFILE_KINDS.has(profileKind)
      || !AUDIENCE_WEBSITE_STATES.has(websiteState) || !AUDIENCE_ACTIVITY_STATES.has(activityState)) continue;
    try { if (!/^https?:$/.test(new URL(profileUrl).protocol)) continue; } catch { continue; }
    const relationshipId = identifier("asr");
    const followsBack = typeof item.followsBack === "boolean" ? Number(item.followsBack) : null;
    const relevanceScore = Math.max(0, Math.min(100, Math.round(Number(item.relevanceScore) || 0)));
    const intentScore = Math.max(0, Math.min(100, Math.round(Number(item.intentScore) || 0)));
    await c.env.DB.prepare(
      `INSERT INTO ai_social_relationships
        (id,account_id,external_profile_id,profile_url,handle,display_name,relationship,profile_kind,
         business_category,website_url,website_state,activity_state,last_activity_at,follows_back,
         relevance_score,intent_score,evidence_json,first_observed_at,last_observed_at,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(account_id,external_profile_id) DO UPDATE SET
         profile_url=excluded.profile_url,handle=excluded.handle,display_name=excluded.display_name,
         relationship=excluded.relationship,profile_kind=excluded.profile_kind,
         business_category=excluded.business_category,website_url=excluded.website_url,
         website_state=excluded.website_state,activity_state=excluded.activity_state,
         last_activity_at=excluded.last_activity_at,follows_back=excluded.follows_back,
         relevance_score=excluded.relevance_score,intent_score=excluded.intent_score,
         evidence_json=excluded.evidence_json,last_observed_at=excluded.last_observed_at,updated_at=excluded.updated_at`,
    ).bind(
      relationshipId, account.id, externalProfileId, profileUrl,
      String(item.handle || "").slice(0, 160) || null, String(item.displayName || "").slice(0, 200) || null,
      relationship, profileKind, String(item.businessCategory || "").slice(0, 200) || null,
      String(item.websiteUrl || "").slice(0, 1_000) || null, websiteState, activityState,
      Number.isSafeInteger(item.lastActivityAt) ? item.lastActivityAt : null, followsBack,
      relevanceScore, intentScore,
      JSON.stringify(item.evidence && typeof item.evidence === "object" ? item.evidence : {}),
      timestamp, timestamp, timestamp, timestamp,
    ).run();
    const stored = await c.env.DB.prepare(
      "SELECT id FROM ai_social_relationships WHERE account_id=? AND external_profile_id=?",
    ).bind(account.id, externalProfileId).first<{ id: string }>();
    const protections = Array.isArray(item.protections)
      ? [...new Set(item.protections.map(String).filter((value) => AUDIENCE_PROTECTIONS.has(value)))]
      : [];
    for (const protection of protections) {
      await c.env.DB.prepare(
        `INSERT INTO ai_social_profile_protections
          (account_id,external_profile_id,protection_type,source_ref,reason,observed_at,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?)
         ON CONFLICT(account_id,external_profile_id,protection_type) DO UPDATE SET
           source_ref=excluded.source_ref,reason=excluded.reason,observed_at=excluded.observed_at,updated_at=excluded.updated_at`,
      ).bind(
        account.id, externalProfileId, protection, String(item.sourceRef || "").slice(0, 1_000) || null,
        `Protejat automat: ${protection}`, timestamp, timestamp, timestamp,
      ).run();
    }
    if (!stored) continue;
  }
  await c.env.DB.prepare("UPDATE ai_social_accounts SET last_snapshot_at=?,updated_at=? WHERE id=?")
    .bind(timestamp, timestamp, account.id).run();
  const run = await c.env.DB.prepare(
    `SELECT id FROM ai_social_audience_runs
      WHERE account_id=? AND status IN ('awaiting_data','analyzing') AND due_at<=?
      ORDER BY due_at DESC LIMIT 1`,
  ).bind(account.id, timestamp).first<{ id: string }>();
  if (!run) return c.json({ ok: true, proposed: 0, runId: null });
  await c.env.DB.prepare("UPDATE ai_social_audience_runs SET status='analyzing',updated_at=? WHERE id=?")
    .bind(timestamp, run.id).run();
  const rows = await c.env.DB.prepare(
    `SELECT relationship.id,relationship.relationship,relationship.profile_kind,relationship.website_state,
            relationship.activity_state,relationship.follows_back,relationship.relevance_score,relationship.intent_score,
            COALESCE(group_concat(protection.protection_type), '') protections
       FROM ai_social_relationships relationship
       LEFT JOIN ai_social_profile_protections protection
         ON protection.account_id=relationship.account_id
        AND protection.external_profile_id=relationship.external_profile_id
        AND (protection.expires_at IS NULL OR protection.expires_at>?)
      WHERE relationship.account_id=? GROUP BY relationship.id`,
  ).bind(timestamp, account.id).all<{
    id: string; relationship: AudienceProfile["relationship"]; profile_kind: AudienceProfile["profileKind"];
    website_state: AudienceProfile["websiteState"]; activity_state: AudienceProfile["activityState"];
    follows_back: number | null; relevance_score: number; intent_score: number; protections: string;
  }>();
  const proposals = proposeAudienceCandidates(rows.results.map((row) => ({
    id: row.id, relationship: row.relationship, profileKind: row.profile_kind,
    websiteState: row.website_state, activityState: row.activity_state,
    followsBack: row.follows_back === null ? null : Boolean(row.follows_back),
    relevanceScore: row.relevance_score, intentScore: row.intent_score,
    protections: row.protections ? row.protections.split(",") : [],
  })), { cleanup: account.cleanup_limit, growth: account.growth_limit });
  for (const proposal of proposals) {
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO ai_social_audience_candidates
        (id,run_id,relationship_id,action,score,reasons_json,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    ).bind(identifier("aac"), run.id, proposal.relationshipId, proposal.action, proposal.score, JSON.stringify(proposal.reasons), timestamp, timestamp).run();
  }
  const cleanupCount = proposals.filter((proposal) => proposal.action === "unfollow" || proposal.action === "unfriend").length;
  const growthCount = proposals.length - cleanupCount;
  await c.env.DB.prepare(
    `UPDATE ai_social_audience_runs SET status='review_ready',cleanup_count=?,growth_count=?,updated_at=? WHERE id=?`,
  ).bind(cleanupCount, growthCount, timestamp, run.id).run();
  return c.json({ ok: true, proposed: proposals.length, runId: run.id });
});

aiProjectsRouter.patch("/api/ai-projects/:projectId/audience/runs/:runId/review", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const body = await c.req.json<{ group?: string; decision?: string }>().catch(() => null);
  const group = String(body?.group || "");
  const decision = String(body?.decision || "");
  if (!['cleanup','growth'].includes(group) || !['approved','rejected'].includes(decision)) {
    return c.json({ error: { code: "invalid_audience_review" } }, 400);
  }
  const actions = group === "cleanup" ? ["unfollow", "unfriend"] : ["follow", "friend_request"];
  const timestamp = now();
  const nextStatus = decision === "approved" ? "queued" : "rejected";
  const result = await c.env.DB.prepare(
    `UPDATE ai_social_audience_candidates AS candidate
        SET status=?,approved_by=?,approved_at=?,updated_at=?
      WHERE candidate.run_id=? AND candidate.action IN (?,?) AND candidate.status='proposed'
        AND EXISTS (
          SELECT 1 FROM ai_social_audience_runs run
          JOIN ai_social_accounts account ON account.id=run.account_id
          WHERE run.id=candidate.run_id AND account.project_id=? AND run.status IN ('review_ready','approved')
        )
        AND NOT EXISTS (
          SELECT 1 FROM ai_social_relationships relationship
          JOIN ai_social_profile_protections protection
            ON protection.account_id=relationship.account_id
           AND protection.external_profile_id=relationship.external_profile_id
          WHERE relationship.id=candidate.relationship_id
            AND (protection.expires_at IS NULL OR protection.expires_at>?)
        )`,
  ).bind(nextStatus, c.get("userId"), timestamp, timestamp, c.req.param("runId"), actions[0], actions[1], access.project.id, timestamp).run();
  if (!result.meta.changes) return c.json({ error: { code: "audience_list_not_reviewable" } }, 409);
  const remaining = await c.env.DB.prepare(
    "SELECT COUNT(*) count FROM ai_social_audience_candidates WHERE run_id=? AND status='proposed'",
  ).bind(c.req.param("runId")).first<{ count: number }>();
  await c.env.DB.prepare(
    `UPDATE ai_social_audience_runs SET status=?,approved_by=?,approved_at=?,updated_at=? WHERE id=?`,
  ).bind(remaining?.count ? "review_ready" : "approved", c.get("userId"), timestamp, timestamp, c.req.param("runId")).run();
  await event(c, access.project.id, `social_audience.${group}.${decision}`, "audience_run", c.req.param("runId"), { count: result.meta.changes });
  return c.json({ ok: true, queued: decision === "approved" ? result.meta.changes : 0 });
});

aiProjectsRouter.patch("/api/ai-projects/:projectId/social-policy", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  if (!body) return c.json({ error: { code: "bad_request" } }, 400);
  const integer = (field: string, min: number, max: number) => {
    if (body[field] === undefined) return undefined;
    const value = Number(body[field]);
    return Number.isSafeInteger(value) && value >= min && value <= max ? value : false;
  };
  const fields: Array<[string, string, number, number]> = [
    ["dailyPostCount", "daily_post_count", 0, 8],
    ["dailyImageCount", "daily_image_count", 0, 8],
    ["reelIntervalDays", "reel_interval_days", 1, 30],
    ["tagMin", "tag_min", 0, 20],
    ["tagMax", "tag_max", 0, 30],
    ["weeklyArticleWeekday", "weekly_article_weekday", 1, 7],
    ["weeklyArticleHour", "weekly_article_hour", 0, 23],
    ["weeklyArticleMinute", "weekly_article_minute", 0, 59],
    ["engagementIntervalMinutes", "engagement_interval_minutes", 60, 1_440],
    ["storyLikeTarget", "story_like_target", 0, 20],
    ["feedLikeTarget", "feed_like_target", 0, 20],
  ];
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [wire, column, min, max] of fields) {
    const value = integer(wire, min, max);
    if (value === false) return c.json({ error: { code: "invalid_social_policy", field: wire } }, 400);
    if (value !== undefined) { sets.push(`${column}=?`); values.push(value); }
  }
  if (body.status !== undefined) {
    if (body.status !== "active" && body.status !== "paused") return c.json({ error: { code: "invalid_social_policy", field: "status" } }, 400);
    sets.push("status=?"); values.push(body.status);
  }
  if (body.timeSlots !== undefined) {
    if (!body.timeSlots || typeof body.timeSlots !== "object" || Array.isArray(body.timeSlots)) {
      return c.json({ error: { code: "invalid_social_policy", field: "timeSlots" } }, 400);
    }
    const slots = body.timeSlots as Record<string, unknown>;
    for (const key of ["post", "image", "reel", "story"]) {
      if (slots[key] !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(slots[key]))) {
        return c.json({ error: { code: "invalid_social_policy", field: `timeSlots.${key}` } }, 400);
      }
    }
    sets.push("time_slots_json=?"); values.push(JSON.stringify(slots));
  }
  if (body.industryRotation !== undefined) {
    if (!Array.isArray(body.industryRotation) || body.industryRotation.length < 1 || body.industryRotation.length > 30
      || body.industryRotation.some((item) => typeof item !== "string" || item.trim().length < 2 || item.length > 80)) {
      return c.json({ error: { code: "invalid_social_policy", field: "industryRotation" } }, 400);
    }
    sets.push("industry_rotation_json=?");
    values.push(JSON.stringify([...new Set(body.industryRotation.map((item) => String(item).trim()))]));
  }
  if (!sets.length) return c.json({ error: { code: "nothing_to_update" } }, 400);
  const timestamp = now();
  sets.push("require_human_approval=1", "updated_at=?"); values.push(timestamp, access.project.id);
  await c.env.DB.prepare(`UPDATE ai_social_policies SET ${sets.join(",")} WHERE project_id=?`).bind(...values).run();
  await event(c, access.project.id, "social_studio.policy.update", "ai_project", access.project.id, { fields: Object.keys(body) });
  return c.json({ ok: true });
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-studio/plan", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canConnect) return c.json({ error: { code: "platform_owner_required" } }, 403);
  const result = { created: await enqueueDueJobs(c.env, now(), access.project.id) };
  await event(c, access.project.id, "social_studio.plan.run", "ai_project", access.project.id, result);
  return c.json({ ok: true, ...result });
});

// Refresh relationships only. No generation, provider calls or publication.
aiProjectsRouter.post("/api/ai-projects/:projectId/social-manager/sync", async c => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const timestamp = now();
  const archived = await archivePastSocialJobs(c.env,timestamp,access.project.id);
  const created = await enqueueDueJobs(c.env,timestamp,access.project.id);
  const [updated] = await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE ai_social_jobs SET status=CASE (SELECT status FROM ai_content_items WHERE id=content_id AND project_id=ai_social_jobs.project_id)
      WHEN 'approved' THEN 'approved' WHEN 'scheduled' THEN 'approved' WHEN 'published' THEN 'completed'
      WHEN 'pending_approval' THEN 'awaiting_approval' ELSE 'draft_ready' END,updated_at=max(updated_at+1,?)
      WHERE project_id=? AND archived_at IS NULL AND content_id IS NOT NULL AND plan_review_state<>'rejected' AND status NOT IN ('generating','completed','skipped')
      AND EXISTS(SELECT 1 FROM ai_content_items c WHERE c.id=content_id AND c.project_id=ai_social_jobs.project_id AND c.status IN ('draft','pending_approval','approved','scheduled','published','rejected')
        AND ai_social_jobs.status<>CASE c.status WHEN 'approved' THEN 'approved' WHEN 'scheduled' THEN 'approved' WHEN 'published' THEN 'completed' WHEN 'pending_approval' THEN 'awaiting_approval' ELSE 'draft_ready' END)`)
      .bind(timestamp, access.project.id),
    c.env.DB.prepare(`INSERT INTO ai_project_events(id,project_id,actor_user_id,action,metadata_json,created_at) VALUES(?,?,?,'social_studio.sync','{}',?)`)
      .bind(identifier("aipe"), access.project.id, c.get("userId"), timestamp),
  ]);
  return c.json({ ok: true, updated: updated.meta.changes, archived, created });
});

aiProjectsRouter.post('/api/ai-projects/:projectId/social-jobs/:jobId/reschedule',async c=>{
  const access=await projectAccess(c,c.req.param('projectId'));
  if(!access)return c.json({error:{code:'not_found'}},404);
  if(!access.canManage)return c.json({error:{code:'forbidden'}},403);
  const input=await readJsonBodyUpTo(c.req.raw,4096);if(!input.ok)return c.json({error:{code:input.error}},input.error==='payload_too_large'?413:400);
  const body=input.value as {dueAt?:number;expectedUpdatedAt?:number}|null;
  const stamp=now();
  if(!body||!Number.isSafeInteger(body.dueAt)||Number(body.dueAt)<=stamp||Number(body.dueAt)>stamp+366*SOCIAL_DAY||!Number.isSafeInteger(body.expectedUpdatedAt))return c.json({error:{code:'invalid_schedule'}},400);
  const [updated]=await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE ai_social_jobs SET due_at=?,status='queued',archived_at=NULL,plan_review_state='pending',plan_reviewed_by=NULL,plan_reviewed_at=NULL,last_error_code=NULL,updated_at=max(updated_at+1,?)
      WHERE id=? AND project_id=? AND updated_at=? AND status<>'generating' AND content_id IS NULL AND blog_post_id IS NULL`)
      .bind(body.dueAt,stamp,c.req.param('jobId'),access.project.id,body.expectedUpdatedAt),
    c.env.DB.prepare(`INSERT INTO ai_project_events(id,project_id,actor_user_id,action,target_type,target_id,metadata_json,created_at) SELECT ?,?,?,'social_studio.plan.rescheduled','social_job',?,?,? WHERE changes()=1`)
      .bind(identifier('aipe'),access.project.id,c.get('userId'),c.req.param('jobId'),JSON.stringify({dueAt:body.dueAt}),stamp),
  ]);
  return updated.meta.changes?c.json({ok:true}):c.json({error:{code:'plan_changed',message:'Activitatea s-a modificat sau are deja un material. Reîncarcă lista.'}},409);
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-jobs/:jobId/review", async c => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const input = await readJsonBodyUpTo(c.req.raw, 4096);
  if (!input.ok) return c.json({ error: { code: input.error } }, input.error === "payload_too_large" ? 413 : 400);
  const body = input.value as { decision?: string; expectedUpdatedAt?: number; confirmed?: boolean } | null;
  if (!body || !['approved','rejected'].includes(body.decision || '') || body.confirmed !== true || !Number.isSafeInteger(body.expectedUpdatedAt) || Number(body.expectedUpdatedAt) < 0)
    return c.json({ error: { code: "invalid_plan_review" } }, 400);
  const timestamp = Math.max(now(), Number(body.expectedUpdatedAt)+1);
  const [updated] = await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE ai_social_jobs SET plan_review_state=?,plan_reviewed_by=?,plan_reviewed_at=?,updated_at=?,status=CASE WHEN ?='rejected' THEN 'skipped' ELSE status END
      WHERE id=? AND project_id=? AND updated_at=? AND archived_at IS NULL AND due_at>=? AND content_id IS NULL AND blog_post_id IS NULL AND status IN ('queued','awaiting_budget','failed') AND (plan_review_state='pending' OR (?='rejected' AND plan_review_state='approved'))`)
      .bind(body.decision, c.get("userId"), timestamp, timestamp, body.decision, c.req.param("jobId"), access.project.id, body.expectedUpdatedAt, now()-SOCIAL_DAY, body.decision),
    c.env.DB.prepare(`INSERT INTO ai_project_events(id,project_id,actor_user_id,action,target_type,target_id,metadata_json,created_at)
      SELECT ?,?,?,?,'social_job',?,'{}',? WHERE changes()=1`)
      .bind(identifier("aipe"), access.project.id, c.get("userId"), `social_studio.plan.${body.decision}`, c.req.param("jobId"), timestamp),
  ]);
  if (!updated.meta.changes) return c.json({ error: { code: "plan_changed", message: "Activitatea s-a modificat. Actualizează planul înainte de decizie." } }, 409);
  return c.json({ ok: true });
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-studio/backups", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const body = await c.req.json<{ scope?: string }>().catch(() => null);
  const scope = String(body?.scope || "configuration") as SocialBackupScope;
  if (!["configuration", "content", "full"].includes(scope)) {
    return c.json({ error: { code: "invalid_backup_scope" } }, 400);
  }
  if (access.project.slug === "avyron-web" && scope !== "configuration") {
    return c.json({ error: { code: "editorial_backup_retention" } }, 400);
  }
  try {
    const result = await createSocialStudioBackup(c.env, access.project.id, c.get("userId"), scope);
    await event(c, access.project.id, "social_studio.backup.created", "social_backup", result.id, {
      scope, sha256: result.sha256, byteSize: result.byteSize, rowCounts: result.rowCounts,
    });
    return c.json({ ok: true, ...result }, 201);
  } catch {
    return c.json({ error: { code: "social_backup_failed" } }, 500);
  }
});

aiProjectsRouter.get("/api/ai-projects/:projectId/social-studio/backups/:backupId/download", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const backup = await c.env.DB.prepare(
    `SELECT id,manifest_object_key,manifest_sha256,byte_size FROM ai_social_backup_runs
      WHERE id=? AND project_id=? AND status IN ('ready','verified')`,
  ).bind(c.req.param("backupId"), access.project.id).first<{
    id: string; manifest_object_key: string | null; manifest_sha256: string | null; byte_size: number;
  }>();
  if (!backup?.manifest_object_key) return c.json({ error: { code: "backup_not_ready" } }, 404);
  const object = await verifiedSocialBackupObject(c.env.FILES, backup.manifest_object_key, backup.manifest_sha256, backup.byte_size);
  if (!object) return c.json({ error: { code: "backup_object_missing" } }, 410);
  return new Response(object.body, {
    headers: {
      "content-type": object.httpMetadata?.contentType || "application/json; charset=UTF-8",
      "content-disposition": `attachment; filename="avyron-social-studio-${backup.id}.json"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "x-avyron-sha256": backup.manifest_sha256 || "",
    },
  });
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-jobs/:jobId/retry", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const body = await c.req.json<{ expectedUpdatedAt?: number }>().catch(() => null);
  if (body?.expectedUpdatedAt !== undefined && (!Number.isSafeInteger(body.expectedUpdatedAt) || body.expectedUpdatedAt < 0)) return c.json({error:{code:"invalid_revision"}},400);
  const timestamp = now();
  const result = await c.env.DB.prepare(
    `UPDATE ai_social_jobs SET status='queued',last_error_code=NULL,updated_at=?
      WHERE id=? AND project_id=? AND status IN ('failed','awaiting_budget') AND (? IS NULL OR updated_at=?)`,
  ).bind(timestamp, c.req.param("jobId"), access.project.id, body?.expectedUpdatedAt ?? null, body?.expectedUpdatedAt ?? null).run();
  if (!result.meta.changes) return c.json({ error: { code: "job_not_retryable" } }, 409);
  await event(c, access.project.id, "social_studio.job.retry", "social_job", c.req.param("jobId"));
  return c.json({ ok: true });
});

aiProjectsRouter.post("/api/ai-projects/:projectId/social-sources", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage && !access.canProposeSource) return c.json({ error: { code: "forbidden" } }, 403);
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const kind = String(body?.kind || "");
  const scope = String(body?.scope || "national");
  const title = String(body?.title || "").trim().slice(0, 240);
  const sourceLabel = String(body?.sourceLabel || "").trim().slice(0, 160);
  const canonicalUrl = String(body?.canonicalUrl || "").trim().slice(0, 1_000) || null;
  const insight = String(body?.insight || "").trim().slice(0, 4_000);
  if (!SOCIAL_SOURCE_KINDS.has(kind) || !SOCIAL_SOURCE_SCOPES.has(scope) || title.length < 3 || sourceLabel.length < 2) {
    return c.json({ error: { code: "invalid_social_source" } }, 400);
  }
  if (canonicalUrl) {
    try { if (!/^https?:$/.test(new URL(canonicalUrl).protocol)) throw new Error(); }
    catch { return c.json({ error: { code: "invalid_source_url" } }, 400); }
  }
  const id = identifier("ass");
  const timestamp = now();
  await c.env.DB.prepare(
    `INSERT INTO ai_social_sources
      (id,project_id,kind,title,canonical_url,source_label,scope,evidence_json,insight,status,observed_at,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,? ,?,'proposed',?,?,?)`,
  ).bind(
    id, access.project.id, kind, title, canonicalUrl, sourceLabel, scope,
    JSON.stringify(body?.evidence && typeof body.evidence === "object" ? body.evidence : {}),
    insight, timestamp, timestamp, timestamp,
  ).run();
  await event(c, access.project.id, "social_studio.source.proposed", "social_source", id, { kind, scope });
  return c.json({ id }, 201);
});

aiProjectsRouter.patch("/api/ai-projects/:projectId/social-sources/:sourceId", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const body = await c.req.json<{ status?: string }>().catch(() => null);
  if (!body || !["approved", "rejected"].includes(String(body.status))) return c.json({ error: { code: "invalid_source_state" } }, 400);
  const timestamp = now();
  const result = await c.env.DB.prepare(
    `UPDATE ai_social_sources SET status=?,approved_by=?,approved_at=?,updated_at=?
      WHERE id=? AND project_id=? AND status='proposed'`,
  ).bind(body.status, c.get("userId"), timestamp, timestamp, c.req.param("sourceId"), access.project.id).run();
  if (!result.meta.changes) return c.json({ error: { code: "source_not_reviewable" } }, 409);
  await event(c, access.project.id, `social_studio.source.${body.status}`, "social_source", c.req.param("sourceId"));
  return c.json({ ok: true });
});

aiProjectsRouter.patch("/api/ai-projects/:projectId/social-opportunities/:opportunityId", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  const body = await c.req.json<{ decision?: string }>().catch(() => null);
  const decision = String(body?.decision || "");
  if (!['approved','rejected','handed_off'].includes(decision)) return c.json({ error: { code: "invalid_opportunity_state" } }, 400);
  if (decision === "handed_off" ? !access.canHandoff && !access.canManage : !access.canManage) {
    return c.json({ error: { code: "forbidden" } }, 403);
  }
  const opportunity = await c.env.DB.prepare(
    `SELECT * FROM ai_social_opportunities WHERE id=? AND project_id=? AND status='pending'`,
  ).bind(c.req.param("opportunityId"), access.project.id).first<{
    id: string; channel: string; provenance_url: string; business_name: string | null;
    business_signal: string; intent_score: number; recommended_action: string;
  }>();
  if (!opportunity) return c.json({ error: { code: "opportunity_not_reviewable" } }, 409);
  const timestamp = now();
  let leadCandidateId: string | null = null;
  if (decision === "handed_off") {
    leadCandidateId = identifier("candidate");
    await c.env.DB.prepare(
      `INSERT INTO lead_candidates
        (id,organization_id,discovered_by,business_name,public_contact_json,provenance_url,
         rationale,confidence,status,reviewed_by,reviewed_at,created_at,updated_at)
       VALUES (?,?,'social-studio',?,?,?,? ,?,'approved',?,?,?,?)`,
    ).bind(
      leadCandidateId, access.project.organization_id, opportunity.business_name,
      JSON.stringify({ channel: opportunity.channel }), opportunity.provenance_url,
      opportunity.business_signal, opportunity.intent_score / 100,
      c.get("userId"), timestamp, timestamp, timestamp,
    ).run();
  }
  await c.env.DB.prepare(
    `UPDATE ai_social_opportunities SET status=?,lead_candidate_id=?,reviewed_by=?,reviewed_at=?,updated_at=?
      WHERE id=? AND project_id=?`,
  ).bind(decision, leadCandidateId, c.get("userId"), timestamp, timestamp, opportunity.id, access.project.id).run();
  await event(c, access.project.id, `social_studio.opportunity.${decision}`, "social_opportunity", opportunity.id, { leadCandidateId });
  return c.json({ ok: true, leadCandidateId });
});

type AgentForGeneration = {
  slug: string; name: string; model: string; temperature: number; max_tokens: number;
  system_prompt: string; guardrails: string; version_id: string;
};

aiProjectsRouter.post("/api/ai-projects/:projectId/content/generate", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canCreateContent) return c.json({ error: { code: "forbidden" } }, 403);
  const parsed = validateContentGeneration(await c.req.json<unknown>().catch(() => null));
  if (!parsed.ok) return c.json({ error: { code: parsed.code, field: parsed.field } }, 400);
  const idempotencyKey = (c.req.header("idempotency-key") || "").trim();
  if (!/^[A-Za-z0-9_.:-]{16,128}$/.test(idempotencyKey)) {
    return c.json({ error: { code: "idempotency_key_required" } }, 400);
  }
  const scope = `ai_content.generate:${access.project.id}:${c.get("userId")}`;
  const requestHash = await sha256(JSON.stringify(parsed.value));
  const previous = await c.env.DB.prepare(
    "SELECT request_hash, response_status, response_json FROM idempotency_keys WHERE scope = ? AND idempotency_key = ? AND expires_at > ?",
  ).bind(scope, idempotencyKey, now()).first<{ request_hash: string; response_status: number | null; response_json: string | null }>();
  if (previous) {
    if (previous.request_hash !== requestHash) return c.json({ error: { code: "idempotency_key_reused" } }, 409);
    if (previous.response_json) return new Response(previous.response_json, {
      status: previous.response_status || 201, headers: { "content-type": "application/json; charset=UTF-8" },
    });
    return c.json({ error: { code: "request_in_progress" } }, 409);
  }

  const rollingWindowStart = now() - 86_400_000;
  const generatedToday = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM ai_content_items WHERE project_id = ? AND created_at >= ?",
  ).bind(access.project.id, rollingWindowStart).first<{ count: number }>();
  if ((generatedToday?.count || 0) >= access.project.daily_generation_limit) {
    return c.json({ error: { code: "daily_generation_limit" } }, 429);
  }

  const blocked = await c.env.DB.prepare(
    `SELECT 1 FROM ai_kill_switches WHERE enabled = 1 AND
      ((scope_type = 'global' AND scope_id = '*')
       OR (scope_type = 'organization' AND scope_id = ?)
       OR (scope_type = 'agent' AND scope_id = 'ai-prod-content')) LIMIT 1`,
  ).bind(access.project.organization_id || "platform").first();
  if (blocked) return c.json({ error: { code: "agent_paused" } }, 503);

  const agent = await c.env.DB.prepare(
    `SELECT registry.slug, registry.name, version.model, version.temperature,
            version.max_tokens, version.system_prompt, version.guardrails,
            version.id AS version_id
       FROM ai_project_agents assigned
       JOIN ai_agents registry ON registry.slug = assigned.agent_slug
       JOIN ai_agent_versions version
         ON version.agent_slug = registry.slug AND version.version = registry.current_version
        AND version.status = 'approved'
      WHERE assigned.project_id = ? AND assigned.role = 'content'
        AND assigned.status = 'ready' AND registry.status = 'active' LIMIT 1`,
  ).bind(access.project.id).first<AgentForGeneration>();
  if (!agent) return c.json({ error: { code: "content_agent_not_ready" } }, 409);
  if (!c.env.AI) return c.json({ error: { code: "workers_ai_unavailable" } }, 503);

  const [memories, sources, socialPolicy] = await Promise.all([
    c.env.DB.prepare(
      `SELECT kind, summary FROM ai_project_memories
        WHERE project_id = ? AND status = 'approved' AND expires_at > ?
        ORDER BY confidence DESC, observed_at DESC LIMIT 8`,
    ).bind(access.project.id, now()).all<{ kind: string; summary: string }>(),
    c.env.DB.prepare(
      `SELECT kind,title,source_label,canonical_url,insight FROM ai_social_sources
        WHERE project_id=? AND status='approved' AND (expires_at IS NULL OR expires_at>?)
        ORDER BY observed_at DESC LIMIT 8`,
    ).bind(access.project.id, now()).all<{ kind: string; title: string; source_label: string; canonical_url: string | null; insight: string }>(),
    c.env.DB.prepare("SELECT tag_min,tag_max FROM ai_social_policies WHERE project_id=?")
      .bind(access.project.id).first<{ tag_min: number; tag_max: number }>(),
  ]);
  const request = parsed.value;
  const prompt = [
    agent.system_prompt,
    agent.guardrails,
    "Returnează exclusiv JSON valid cu cheile title, caption, visualDirection, cta, hashtags (array).",
    `Proiect: ${access.project.name}`,
    `Obiectiv: ${request.objective}; format: ${request.format}; canal: ${request.channel}.`,
    `Ton: ${access.project.brand_tone}`,
    `Audiență: ${access.project.target_audience || "nespecificată"}`,
    `Ofertă: ${access.project.core_offer || "nespecificată"}`,
    `Reguli proiect: ${access.project.agent_instructions || "fără reguli suplimentare"}`,
    platformCreativeBrief([request.channel], request.format),
    `Subiect: ${request.topic}`,
    access.project.slug === "avyron-web" ? await siteAgentKnowledge(c.env,request.topic) : "",
    request.context ? `Context introdus de operator: ${request.context}` : "",
    request.channel === "threads" ? "Folosește cel mult un subiect relevant. Hashtagurile sunt opționale." : request.format === "story"
      ? "Descrierea trebuie să fie scurtă, tematică și lizibilă imediat."
      : `Folosește între ${socialPolicy?.tag_min || 5} și ${socialPolicy?.tag_max || 10} hashtaguri relevante, specifice și curate.`,
    sources.results.length
      ? `Surse editoriale aprobate:\n${sources.results.map((item) => `- ${item.source_label}: ${item.title}; ${item.insight}; ${item.canonical_url || "fără URL"}`).join("\n")}`
      : "Nu există surse editoriale aprobate. Nu afirma că un subiect este în tendințe și nu atribui rezultate concurenților.",
    memories.results.length
      ? `Memorie aprobată:\n${memories.results.map((item) => `- ${item.kind}: ${item.summary}`).join("\n")}`
      : "Memorie aprobată: indisponibilă. Nu inventa fapte; formulează o ciornă generică și marchează clar direcția vizuală.",
  ].filter(Boolean).join("\n\n");
  const timestamp = now();
  const runId = identifier("run");
  await c.env.DB.prepare(
    `INSERT INTO ai_runs
       (id, organization_id, agent_slug, agent_version_id, actor_user_id, status,
        input_hash, input_tokens, output_tokens, request_id, started_at, created_at)
     VALUES (?, ?, ?, ?, ?, 'running', ?, ?, 0, ?, ?, ?)`,
  ).bind(
    runId, access.project.organization_id, agent.slug, agent.version_id, c.get("userId"),
    requestHash, Math.max(1, Math.ceil(prompt.length / 4)), c.get("requestId") || null,
    timestamp, timestamp,
  ).run();

  let raw = "";
  try {
    const route = await resolveSocialModelRoute(
      c.env.DB,
      access.project.id,
      request.format === "article" || request.format === "reel" ? "weekly_article" : "daily_post",
    );
    if (!route) {
      await c.env.DB.prepare("UPDATE ai_runs SET status='awaiting_approval',error_code='free_model_route_unavailable',completed_at=? WHERE id=?")
        .bind(now(), runId).run();
      return c.json({ error: { code: "free_model_route_unavailable" } }, 409);
    }
    const maxTokens = Math.max(128, Math.min(
      request.format === "article" ? 1_800 : 1_000,
      agent.max_tokens || 800,
      route.max_output_tokens || agent.max_tokens || 800,
    ));
    const reservation = await reserveAiCost({
      db: c.env.DB,
      agentSlug: agent.slug,
      vendorId: "fin_vendor_cloudflare_ai",
      operation: `social_model_${route.route_key}`,
      requestedUnits: Math.max(1, Math.ceil(prompt.length / 4)) + maxTokens,
      estimatedCostMinor: 0,
      idempotencyKey: `ai-run:${runId}`,
      requestId: c.get("requestId") || null,
      aiProjectId: access.project.id,
    });
    if (reservation.decision !== "allowed") {
      await c.env.DB.prepare("UPDATE ai_runs SET status = ?, error_code = ?, completed_at = ? WHERE id = ?")
        .bind(reservation.decision === "waiting_for_budget_approval" || reservation.decision === "approval_required" ? "awaiting_approval" : "denied", reservation.reason, now(), runId).run();
      return c.json({ error: { code: reservation.decision, reason: reservation.reason } }, 409);
    }
    const core = await runAiCore({
      env: c.env, agentSlug: agent.slug, operation: `social_model_${route.route_key}`,
      idempotencyKey: `ai-run:${runId}`, requestId: c.get("requestId") || null,
      aiProjectId: access.project.id, promptCharacters: prompt.length + 28,
      tier: request.format === "article" ? "special" : "normal", requestedMaxTokens: maxTokens,
      financialReserved: true,
      input: {
        temperature: Math.max(0, Math.min(0.8, agent.temperature || 0.4)),
        messages: [{ role: "system", content: prompt }, { role: "user", content: "Creează ciorna solicitată." }],
      },
    });
    const output = core.output as { response?: string };
    raw = String(output?.response || "").trim();
    if (!raw) throw new Error("empty_model_response");
  } catch (error) {
    await c.env.DB.prepare("UPDATE ai_runs SET status = 'failed', error_code = ?, completed_at = ? WHERE id = ?")
      .bind(String((error as Error).message).slice(0, 120), now(), runId).run();
    return c.json({ error: { code: "generation_failed" } }, 502);
  }

  const generated = parseGeneratedContent(raw);
  const requiresTags = request.channel !== "threads" && request.format !== "story" && request.format !== "message" && request.format !== "article";
  const tagMin = socialPolicy?.tag_min || 5;
  const tagMax = socialPolicy?.tag_max || 10;
  if (!generated.caption || (requiresTags && (generated.hashtags.length < tagMin || generated.hashtags.length > tagMax))) {
    await c.env.DB.prepare("UPDATE ai_runs SET status = 'failed', error_code = 'invalid_model_output', completed_at = ? WHERE id = ?")
      .bind(now(), runId).run();
    return c.json({ error: { code: "invalid_model_output" } }, 502);
  }
  const contentId = identifier("aic");
  const completedAt = now();
  const responseBody = {
    id: contentId, project_id: access.project.id, generated_by_agent: agent.slug,
    format: request.format, objective: request.objective, channels_json: JSON.stringify([request.channel]),
    title: generated.title, caption: generated.caption, visual_direction: generated.visualDirection,
    cta: generated.cta, hashtags_json: JSON.stringify(generated.hashtags.slice(0, tagMax)), status: "draft",
    scheduled_at: null, published_at: null,
    expires_at: editorialExpiry(completedAt, access.project.slug, access.project.content_retention_days),
    created_at: completedAt, updated_at: completedAt,
  };
  const responseJson = JSON.stringify({ data: responseBody, runId });
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO ai_content_items
        (id, project_id, created_by, generated_by_agent, format, objective,
         channels_json, title, caption, visual_direction, cta, hashtags_json,
         status, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,
    ).bind(
      contentId, access.project.id, c.get("userId"), agent.slug, request.format,
      request.objective, JSON.stringify([request.channel]), generated.title,
      generated.caption, generated.visualDirection, generated.cta,
      JSON.stringify(generated.hashtags.slice(0, tagMax)), responseBody.expires_at, completedAt, completedAt,
    ),
    c.env.DB.prepare(
      `INSERT INTO ai_run_steps
        (id, run_id, sequence, kind, name, status, output_json, started_at, completed_at, created_at)
       VALUES (?, ?, 0, 'model', 'content_draft', 'succeeded', ?, ?, ?, ?)`,
    ).bind(identifier("step"), runId, JSON.stringify({ contentId, format: request.format, channel: request.channel }), timestamp, completedAt, timestamp),
    c.env.DB.prepare("UPDATE ai_runs SET status = 'succeeded', output_tokens = ?, completed_at = ? WHERE id = ?")
      .bind(Math.max(1, Math.ceil(raw.length / 4)), completedAt, runId),
    c.env.DB.prepare(
      `INSERT INTO idempotency_keys
        (scope, idempotency_key, request_hash, response_status, response_json,
         resource_type, resource_id, created_at, expires_at)
       VALUES (?, ?, ?, 201, ?, 'ai_content', ?, ?, ?)`,
    ).bind(scope, idempotencyKey, requestHash, responseJson, contentId, completedAt, completedAt + 86_400_000),
    c.env.DB.prepare(
      `INSERT INTO ai_project_events
        (id, project_id, actor_user_id, action, target_type, target_id, metadata_json, created_at)
       VALUES (?, ?, ?, 'ai_project.content.generated', 'ai_content', ?, ?, ?)`,
    ).bind(identifier("aipe"), access.project.id, c.get("userId"), contentId, JSON.stringify({ format: request.format, channel: request.channel }), completedAt),
  ]);
  return c.json(JSON.parse(responseJson) as { data: typeof responseBody; runId: string }, 201);
});

aiProjectsRouter.patch("/api/ai-projects/:projectId/content/:contentId", async (c) => {
  const access = await projectAccess(c, c.req.param("projectId"));
  if (!access) return c.json({ error: { code: "not_found" } }, 404);
  if (!access.canCreateContent && !access.canManage) return c.json({ error: { code: "forbidden" } }, 403);
  const input=await readJsonBodyUpTo(c.req.raw,4096);if(!input.ok)return c.json({error:{code:input.error}},input.error==='payload_too_large'?413:400);
  const body = input.value as { status?: string; expectedUpdatedAt?: number; origin?: string; approvalReference?: string } | null;
  if((body?.origin&&!['dashboard','codex_chat'].includes(body.origin))||(body?.approvalReference!==undefined&&(typeof body.approvalReference!=='string'||body.approvalReference.length>500)))return c.json({error:{code:'invalid_review_reference'}},400);
  if(body?.origin==='codex_chat'&&(!Number.isSafeInteger(body.expectedUpdatedAt)||!body.approvalReference?.trim()))return c.json({error:{code:'exact_chat_review_required'}},400);
  if (body?.expectedUpdatedAt !== undefined && (!Number.isSafeInteger(body.expectedUpdatedAt) || body.expectedUpdatedAt < 0)) {
    return c.json({ error: { code: "invalid_revision" } }, 400);
  }
  const next = String(body?.status || "");
  if (!["draft", "pending_approval", "approved", "rejected"].includes(next)) {
    return c.json({ error: { code: "invalid_content_state" } }, 400);
  }
  if ((next === "approved" || next === "rejected") && !access.canManage) {
    return c.json({ error: { code: "approval_required" } }, 403);
  }
  if ((next === "draft" || next === "pending_approval") && !access.canCreateContent) {
    return c.json({ error: { code: "content_edit_required" } }, 403);
  }
  const content = await c.env.DB.prepare(
    "SELECT id, status, created_at, updated_at, expires_at FROM ai_content_items WHERE id = ? AND project_id = ? AND archived_at IS NULL AND status NOT IN ('published','scheduled','expired')",
  ).bind(c.req.param("contentId"), access.project.id).first<{ id: string; status: string; created_at: number; updated_at: number; expires_at: number | null }>();
  if (!content) return c.json({ error: { code: "not_found" } }, 404);
  if (body?.expectedUpdatedAt !== undefined && content.updated_at !== body.expectedUpdatedAt) return c.json({error:{code:"content_changed_or_expired",message:"Materialul s-a modificat. Deschide din nou solicitarea înainte de decizie."}},409);
  if ((content.expires_at !== null && content.expires_at <= now()) || (access.project.slug === "avyron-web" && content.created_at <= now() - 3 * 86_400_000)) {
    return c.json({ error: { code: "content_expired" } }, 410);
  }
  if (!canTransitionContent(content.status, next)) {
    return c.json({ error: { code: "invalid_content_transition" } }, 409);
  }
  const timestamp = Math.max(now(), content.updated_at + 1);
  const decisionUpdate = c.env.DB.prepare(
    `UPDATE ai_content_items SET status = ?, approved_by = ?, approved_at = ?, updated_at = ?
      WHERE id = ? AND project_id = ? AND status = ? AND updated_at = ?
        AND (? <> 'avyron-web' OR created_at > ?) AND (expires_at IS NULL OR expires_at > ?)`,
  ).bind(
    next, next === "approved" ? c.get("userId") : null,
    next === "approved" ? timestamp : null, timestamp,
    c.req.param("contentId"), access.project.id, content.status, content.updated_at,
    access.project.slug, timestamp - 3 * 86_400_000, timestamp,
  );
  const [updated] = await c.env.DB.batch([decisionUpdate, c.env.DB.prepare(
    `INSERT INTO ai_project_events(id,project_id,actor_user_id,action,target_type,target_id,metadata_json,created_at)
     SELECT ?,?,?,?,'ai_content',?,?,? WHERE changes()=1`,
  ).bind(identifier("aipe"),access.project.id,c.get("userId"),`ai_project.content.${next}`,c.req.param("contentId"),JSON.stringify({origin:body?.origin||'dashboard',approvalReference:body?.approvalReference||null,expectedUpdatedAt:content.updated_at}),timestamp), c.env.DB.prepare(`UPDATE ai_social_jobs SET status=?,updated_at=max(updated_at+1,?) WHERE project_id=? AND content_id=? AND plan_review_state<>'rejected' AND status NOT IN ('generating','completed','skipped') AND EXISTS(SELECT 1 FROM ai_content_items c WHERE c.id=content_id AND c.project_id=ai_social_jobs.project_id AND c.status=? AND c.updated_at=?)`).bind(next === "approved" ? "approved" : next === "pending_approval" ? "awaiting_approval" : "draft_ready", timestamp, access.project.id, c.req.param("contentId"), next, timestamp)]);
  if (!updated.meta.changes) return c.json({ error: { code: "content_changed_or_expired", message: "Materialul s-a modificat sau a expirat. Actualizează solicitarea." } }, 409);
  return c.json({ ok: true });
});
