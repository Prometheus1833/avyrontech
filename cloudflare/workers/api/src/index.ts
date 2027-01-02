import { socialPlanRates } from "./maintenance";
import { readiness as webmetryReadiness } from "./webmetry/activation";
import { drainNotices } from "./webmetry/outbox";
import { createWebmetryCheckout } from "./billing";
import {router as webmetryRouter} from "./webmetry/router";
import {isolatedTransport,drain} from "./webmetry/jobs";
import {productResponse,productMutation,webmetryAuth,legacyTarget} from "../../../../src/worker/webmetry";
import { complianceRouter } from "./complianceAudit";
import {nativeBillingDue} from "./billingRecurring";
import { securityReportsRouter } from "./securityReports";
import { studioDiscovery, issueStudioToken } from "./studioIdentity";
import { signSessionJwt, verifySessionJwt } from "./sessionJwt";
import { websiteSubscriptionsRouter } from "./websiteSubscriptions";
import { notificationsRouter } from "./notifications";
import { linkClientsByEmail } from "./clientAccountSync";
import {collaboratorsRouter} from "./collaborators";
import {collaborationIdentity} from "./collaboratorPolicy";
import { antivirusRouter } from "./antivirus";
import { maintainMalwareScans } from "./malware";
import { matchesRasterSignature } from "./imageSignature";
import { scanUpload, antivirusFailure, putScannedObject, getScannedObject } from "./malware";
import { exampleCarouselsRouter, publishedCarousel } from "./exampleCarousels";
import { rewriteExampleCarousels } from "../../../../src/worker/exampleCarousels";
import { applicationHostResponse } from "../../../../src/worker/applicationHost";
import {visualAssetsRouter} from "./visualAssets";
import {provisionAccountPlan} from "./accountProvisioning";
import { staffAccessRouter, planStaffAssignment, staffAssignmentSchema, type StaffAssignmentInput } from "./staffAccess";
import { STAFF_OPERATIONAL_EMAIL, staffRequestAllowed, canManageStaffTarget, managedStaff } from "./staffAccessPolicy";
import { subscriptionOperationsRouter } from "./subscriptionOperations";
import { privilegedMfaSatisfied } from "./mfaPolicy";
import {projectChatRouter} from './projectChat';
import { servicePagesRouter } from "./servicePages";
import { surveyPublic } from "./surveys/public";
// Avyron API — Cloudflare Workers + D1 + KV + R2
// Auth: PBKDF2-SHA256 password hashing + signed JWT (HS256) + rolling sessions.
//
// Routes:
//   POST /api/auth/signup       { email, password, displayName? }
//   POST /api/auth/login        { identifier, password }
//   POST /api/auth/logout
//   GET  /api/auth/me
//   POST /api/auth/refresh
//   POST /api/auth/forgot       { email }
//   POST /api/auth/reset        { token, password }
//   GET  /api/clients           (staff/admin)
//   ... extinde după nevoie (vezi cloudflare/workers/README.md)

import { Hono,type Context,type Next } from "hono";
import { sessionCookie, writeSessionCookie, clearSessionCookie, findRefreshSession, refreshSession } from "./sessionSecurity";
import { boundaryEntry, authenticatedBoundary } from "./securityBoundary";
import { boundaryPolicy, safeSecurityMetadata } from "../../../../src/shared/securityBoundary";
import { cors } from "hono/cors";
import { cleanupAvyronEditorialContent } from "./aiContentRetention";
import { funnelSummary,leadPipeline,recordPageEvent } from "./analytics";
import { checkRateLimit,clientIp,hashKey,verifyTurnstile } from "./antispam";
import { isPublicApiCacheable, publicApiCacheRequest } from "./apiCache";
import { API_VERSION,apiDiscovery,isApiHostname,isApiSurfaceRequest,normalizeVersionedApiRequest,openApiDocument } from "./apiGateway";
import { hasCapability,isReservedPlatformEmail,platformRoleForUser } from "./authorization";
import { forcedPasswordAllowedPath,mfaAuthEnabled,normalizeLoginPhone,normalizeUsername,sessionLifetimeSeconds,turnstileAuthEnabled,loginPhoneMatch } from "./authPolicy";
import { cleanupDocumentExports,documentCenterRouter } from "./documentCenter";
import { domainRouter } from "./domain";
import { engineRouter,runDueEngineDiscovery } from "./engine";
import { EXCHANGE_RATE_REFRESH_CRON,getPublicExchangeRate,refreshExchangeRate } from "./exchangeRate";
import { deliverMail,logDelivery } from "./mailer";
import { newsletterRouter } from "./newsletter";
import { allowedOrigin } from "./originPolicy";
import { promotionsRouter } from "./promotions";
import { readJsonBodyUpTo } from "./requestBody";
import { enforceApiBodyLimit } from "./requestBodyLimit";
import { parseReviewSubmission,WEBSITE_REVIEW_SURFACE } from "./reviewsPolicy";
import { hashPassword,now,randomHex,sha256,signJwt,verifyJwt,verifyPassword } from "./security";
import { handleMappedHostname } from "./sites.config";
import { avatarObjectKey,contentConfigKey,jsonByteLength,MAX_CONTENT_CONFIG_BYTES } from "./storage";
import { base32Encode,decryptTotpSecret,encryptTotpSecret,generateTotpSecret,totpUri,verifyTotp } from "./totp";
import type { AppBindings,Role } from "./types";

export { AvyronAgentRuntime } from "./agents/AvyronAgentRuntime";
export { DocumentExportRuntime } from "./DocumentExportRuntime";
export { AvyronMaintenanceWorkflow } from "./workflows/AvyronMaintenanceWorkflow";

const app = new Hono<AppBindings>();

// Hostname routing runs before API/auth middleware. Demo hosts therefore cannot
// fall through to the production API, D1, KV or private assets.
app.use("*", async (c, next) => {
  const active=c.env.WEBMETRY_UI==="true"&&c.env.APP_ENV==="production";
  const archive=c.env.WEBMETRY_UI==="read-only"&&c.env.APP_ENV==="production";
  const product=await productResponse(c.req.raw,c.env.ASSETS,active||archive||(c.env.APP_ENV==="preview"&&webmetryReadiness(c.env).preview),true,active&&c.env.WEBMETRY_INDEX==="true",archive);
  if(product)return product;
  const target=legacyTarget(new URL(c.req.url),active&&c.env.WEBMETRY_REDIRECT==="true");
  if(target&&["GET","HEAD"].includes(c.req.method))return c.redirect(target,301);
  const metadata = await studioDiscovery(c.req.raw, c.env);
  if (metadata) return metadata;
  const mapped = await handleMappedHostname(c.req.raw, c.env.ASSETS);
  if (mapped) return mapped;
  await next();
});

app.use("*", async (c, next) => {
  const stopped = await boundaryEntry(c.req.raw, c.env);
  if (stopped) return stopped;
  await next();
});

app.use("/api/*", enforceApiBodyLimit);

const appendVary = (current: string | null, value: string) => {
  const values = (current || "").split(",").map((item) => item.trim()).filter(Boolean);
  if (!values.some((item) => item.toLowerCase() === value.toLowerCase())) values.push(value);
  return values.join(", ");
};

// One response policy covers both the canonical API hostname and the existing
// same-origin /api service-binding routes. Private responses are never cached;
// public handlers must opt in explicitly with Cache-Control.
app.use("*", async (c, next) => {
  if (!isApiSurfaceRequest(c.req.raw)) return next();
  const requestId = c.req.header("cf-ray") || crypto.randomUUID();
  c.set("requestId", requestId);
  const origin = c.req.header("origin");
  const unsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(c.req.method);

  const privateDeliveryOrigin=c.req.path==="/api/public/digital/delivery" && origin==="https://api.avyron.ro";
  if (unsafeMethod && ((origin && !privateDeliveryOrigin && !productMutation(c.req.raw) && !webmetryAuth(c.req.raw) && !allowedOrigin(c.env, origin)) ||
    (!origin && c.req.header("sec-fetch-site") === "cross-site" && c.req.header("cookie")))) {
    c.res = c.json({ error: { code: "forbidden_origin", message: "Originea nu este permisă", requestId } }, 403);
  } else {
    await next();
  }

  c.header("X-Request-Id", requestId);
  c.header("X-API-Version", API_VERSION);
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("X-Content-Type-Options", "nosniff");
  if (new URL(c.req.url).protocol === "https:") c.header("Strict-Transport-Security", "max-age=31536000");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if(c.req.path!=="/api/public/digital/receipt" || !c.res.headers.has("content-security-policy")) c.header("Content-Security-Policy", "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  if (!c.res.headers.has("cache-control")) c.header("Cache-Control", "private, no-store");
  if (origin) c.header("Vary", appendVary(c.res.headers.get("vary"), "Origin"));
  return c.res;
});

const authUiBaseUrl = (c: Context<AppBindings>): string => {
  const boundary = boundaryPolicy(c.env);
  if (boundary.configured && new URL(c.req.url).hostname.toLowerCase() === boundary.hostname) {
    return `https://${boundary.hostname}`;
  }
  if (new URL(c.req.url).hostname.toLowerCase() === "app.avyron.ro") {
    return "https://app.avyron.ro";
  }
  const origin = allowedOrigin(c.env, c.req.header("origin"));
  return origin === "https://app.avyron.ro"
    ? origin
    : (c.env.APP_URL || "https://avyron.ro").replace(/\/$/, "");
};

app.use("*", async (c, next) => {
  if(webmetryAuth(c.req.raw))return cors({origin:"https://webmetry.avyron.ro",credentials:true,allowMethods:["POST"],allowHeaders:[],maxAge:300})(c,next);
  return cors({
    origin: (origin) => allowedOrigin(c.env, origin),
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Request-Id", "Idempotency-Key", "X-Survey-Token", "X-Checkout-Token", "X-File-Name"],
    exposeHeaders: ["X-Request-Id", "X-API-Version", "X-Avyron-Cache"],
    maxAge: 86_400,
  })(c, next);
});

// Cache only anonymous, explicitly public reads. The normalized key prevents
// query-string cache fragmentation and reduces D1/R2 reads on the Free tier.
app.use("/api/*", async (c, next) => {
  const cacheKey = publicApiCacheRequest(c.req.raw);
  if (!cacheKey || typeof caches === "undefined") return next();
  const edgeCache = (caches as unknown as { default: Cache }).default;
  try {
    const cached = await edgeCache.match(cacheKey);
    if (cached && isPublicApiCacheable(cached)) {
      const headers = new Headers(cached.headers);
      headers.set("X-Avyron-Cache", "HIT");
      return new Response(cached.body, { status: cached.status, headers });
    }
  } catch (error) {
    console.warn(JSON.stringify({ event: "api_cache_read_failed", path: c.req.path, error: String(error) }));
  }

  await next();
  if (isPublicApiCacheable(c.res)) {
    const stored = c.res.clone();
    c.executionCtx.waitUntil(edgeCache.put(cacheKey, stored).catch((error) =>
      console.warn(JSON.stringify({ event: "api_cache_write_failed", path: c.req.path, error: String(error) })),
    ));
    c.header("X-Avyron-Cache", "MISS");
  }
});

app.use("/api/auth/*", async (c, next) => {
  await next();
  c.header("cache-control", "no-store");
  c.header("pragma", "no-cache");
});

const uuid = () => crypto.randomUUID();
const PROFILE_SELECT = "id,display_name,avatar_url,phone,address,entity_type,company_name,cui,social_facebook,social_instagram,social_tiktok,website,language,theme,pseudonym,staff_role,updated_at";

async function sendVerification(c: Context<AppBindings>, userId: string, email: string) {
  const token = randomHex(32);
  const tokenHash = await sha256(token);
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM email_verifications WHERE user_id = ? OR expires_at < ?").bind(userId, timestamp),
    c.env.DB.prepare("INSERT INTO email_verifications (token,user_id,created_at,expires_at) VALUES (?,?,?,?)")
      .bind(tokenHash, userId, timestamp, timestamp + 24 * 60 * 60 * 1000),
  ]);
  const verifyUrl = `${authUiBaseUrl(c)}/auth?verify=${encodeURIComponent(token)}`;
  const result = await deliverMail(c.env, {
    to: email,
    subject: "Confirmă adresa de email pentru contul Avyron",
    text: `Confirmă adresa de email folosind linkul de mai jos. Linkul este valabil 24 de ore:\n\n${verifyUrl}`,
    html: `<p>Confirmă adresa de email pentru contul Avyron.</p><p><a href="${verifyUrl}">Confirmă adresa</a></p><p>Linkul este valabil 24 de ore.</p>`,
  });
  await logDelivery(c.env, { kind: "email_verification", entityId: userId, recipient: email, result }).catch((error) =>
    console.error(JSON.stringify({ event: "email_log_failed", kind: "email_verification", error: String(error) })),
  );
  if (!result.delivered) console.error(JSON.stringify({ event: "verification_delivery_failed", userId, error: result.error }));
  return result;
}

// ─── Auth middleware ────────────────────────────────────────────────────
async function requireAuth(c: Context<AppBindings>, next: Next) {
  const auth = c.req.header("authorization");
  const token = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return c.json({ error: { code: "unauthenticated", message: "Missing token" } }, 401);
  const payload = await verifySessionJwt(token, c.env);
  if (!payload?.sub || !payload.sid) return c.json({ error: { code: "unauthenticated", message: "Invalid token" } }, 401);
  const session = await c.env.DB.prepare(
    `SELECT session.mfa_verified_at, account.must_change_password, account.email, account.email_verified, group_concat(role.role) AS roles_csv
       FROM sessions AS session
       JOIN users AS account ON account.id = session.user_id AND account.disabled_at IS NULL
       LEFT JOIN user_roles AS role ON role.user_id = account.id
      WHERE session.id = ? AND session.user_id = ? AND session.revoked_at IS NULL AND session.expires_at > ?
      GROUP BY session.id`,
  ).bind(payload.sid, payload.sub, now()).first<{ mfa_verified_at: number | null; must_change_password: number; roles_csv: string | null; email: string; email_verified: number }>();
  if (!session) return c.json({ error: { code: "session_revoked", message: "Sesiunea nu mai este activă" } }, 401);
  if (session.must_change_password === 1 && !forcedPasswordAllowedPath(c.req.path)) {
    return c.json({ error: { code: "password_change_required", message: "Schimbă parola temporară înainte de a continua" } }, 428);
  }
  const liveRoles = (session.roles_csv || "user").split(",").filter((role): role is Role => ["user", "staff", "admin"].includes(role));
  c.set("userId", payload.sub);
  c.set("sessionId", payload.sid);
  c.set("roles", liveRoles.length ? liveRoles : ["user"]);
  c.set("mfaVerified", session.mfa_verified_at !== null);
  const boundaryFailure = await authenticatedBoundary(c, session);
  if (boundaryFailure) return boundaryFailure;
  if (!await staffRequestAllowed(c.env.DB, payload.sub, c.req.path, c.req.method)) return c.json({error:{code:"staff_permission_required",message:"Rangul curent nu permite această operațiune."}},403);
  await next();
}
const requireRole = (...roles: Role[]) => async (c: Context<AppBindings>, next: Next) => {
  const userRoles: Role[] = c.get("roles") ?? [];
  if (!userRoles.some((r) => roles.includes(r)))
    return c.json({ error: { code: "forbidden", message: "Insufficient role" } }, 403);
  if (mfaAuthEnabled(c.env) && roles.some((role) => role === "staff" || role === "admin") && !(await privilegedMfaSatisfied(c)))
    return c.json({ error: { code: "mfa_required", message: "Confirmă autentificarea în doi pași" } }, 403);
  await next();
};

async function isSuperAdmin(c: Context<AppBindings>): Promise<boolean> {
  return (await platformRoleForUser(c.env.DB, c.get("userId"))) !== null;
}
const requireSuperAdmin = async (c: Context<AppBindings>, next: Next) => {
  if (!(await isSuperAdmin(c)) && !(c.req.path.startsWith("/api/newsletter/admin") && await hasCapability(c.env.DB,c.get("userId"),"newsletter.manage")))
    return c.json({ error: { code: "forbidden", message: "Doar super adminul are acces" } }, 403);
  if (mfaAuthEnabled(c.env) && !(await privilegedMfaSatisfied(c)))
    return c.json({ error: { code: "mfa_required", message: "MFA este obligatoriu pentru acces privilegiat" } }, 403);
  await next();
};

async function rolesFor(db: D1Database, userId: string): Promise<Role[]> {
  const { results } = await db.prepare("SELECT role FROM user_roles WHERE user_id = ?").bind(userId).all<{ role: Role }>();
  return results.map((r) => r.role);
}

app.get("/api/public/subscriptions/social-plans", async c => {
  c.header("Cache-Control", "no-store");
  return c.json({ plans: await socialPlanRates(c.env.DB) });
});

// Public reviews are read from an approved-only projection. Contact details never leave staff routes.
app.get("/api/public/reviews", async (c) => {
  if (c.req.query("surface") !== WEBSITE_REVIEW_SURFACE) return c.json({ data: [] });
  const { results } = await c.env.DB.prepare(
    `SELECT id,surface_key,source_type,source_platform,source_url,display_name,entity_type,brand_name,rating,review_text,reviewed_at
       FROM service_reviews WHERE surface_key=? AND status='approved'
       ORDER BY reviewed_at DESC, id DESC LIMIT 12`,
  ).bind(WEBSITE_REVIEW_SURFACE).all();
  c.header("Cache-Control", "public, max-age=30, s-maxage=60");
  return c.json({ data: results });
});

app.post("/api/public/reviews", async (c) => {
  const maxReviewPayloadBytes = 8192;
  const declaredLength = Number(c.req.header("content-length") || 0);
  if (declaredLength > maxReviewPayloadBytes) return c.json({ error: { code: "payload_too_large" } }, 413);
  const body = c.req.raw.body;
  if (!body) return c.json({ error: { code: "invalid_payload" } }, 400);
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let receivedBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    receivedBytes += value.byteLength;
    if (receivedBytes > maxReviewPayloadBytes) {
      await reader.cancel();
      return c.json({ error: { code: "payload_too_large" } }, 413);
    }
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();
  let payload: unknown = null;
  try { payload = JSON.parse(raw) as unknown; } catch { /* Invalid JSON is rejected below. */ }
  const parsed = parseReviewSubmission(payload);
  if (!parsed.data) return c.json({ error: { code: parsed.error } }, 400);
  const data = parsed.data;
  if (data.website) return c.json({ ok: true, status: "pending" }, 202); // Honeypot.
  const ipKey = await hashKey(clientIp(c.req.raw));
  const emailKey = await hashKey(data.email);
  const limit = await checkRateLimit(c.env.DB, [
    { key: `reviews:ip:${ipKey}:h`, limit: 3, windowSec: 3600 },
    { key: `reviews:email:${emailKey}:d`, limit: 2, windowSec: 86400 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `reviews:${ipKey}` });
  if (!limit.ok) return c.json({ error: { code: "rate_limited" } }, 429, { "Retry-After": String(limit.retryAfter || 60) });
  const challenge = await verifyTurnstile(c.env.TURNSTILE_SECRET, data.turnstileToken, clientIp(c.req.raw), {
    expectedAction: "service-review",
    allowedHostnames: c.env.TURNSTILE_ALLOWED_HOSTNAMES,
  });
  if (!challenge.ok) return c.json({ error: { code: "captcha_failed" } }, 403);
  const timestamp = now();
  await c.env.DB.prepare(
    `INSERT INTO service_reviews
      (id,surface_key,source_type,display_name,contact_email,entity_type,brand_name,rating,review_text,publish_consent,status,created_at,updated_at)
     VALUES (?,?,'direct',?,?,?,?,?,?,1,'pending',?,?)`,
  ).bind(uuid(), data.surfaceKey, data.displayName, data.email, data.entityType, data.brandName,
    data.rating, data.reviewText, timestamp, timestamp).run();
  return c.json({ ok: true, status: "pending" }, 202);
});

app.get("/api/admin/reviews", requireAuth, requireRole("admin"), async (c) => {
  const status = c.req.query("status") || "pending";
  if (!["pending", "approved", "rejected"].includes(status)) return c.json({ error: { code: "invalid_status" } }, 400);
  const { results } = await c.env.DB.prepare(
    `SELECT id,surface_key,source_type,source_platform,source_url,display_name,contact_email,entity_type,brand_name,
            rating,review_text,status,moderation_note,reviewed_by,reviewed_at,created_at
       FROM service_reviews WHERE status=? ORDER BY created_at DESC LIMIT 100`,
  ).bind(status).all();
  return c.json({ data: results });
});

app.patch("/api/admin/reviews/:id", requireAuth, requireRole("admin"), async (c) => {
  const body = await c.req.json().catch(() => ({})) as { status?: unknown; note?: unknown };
  if (body.status !== "approved" && body.status !== "rejected") return c.json({ error: { code: "invalid_status" } }, 400);
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
  const timestamp = now();
  const result = await c.env.DB.prepare(
    `UPDATE service_reviews SET status=?,moderation_note=?,reviewed_by=?,reviewed_at=?,updated_at=?
       WHERE id=?`,
  ).bind(body.status, note || null, c.get("userId"), timestamp, timestamp, c.req.param("id")).run();
  if (!result.meta.changes) return c.json({ error: { code: "not_found" } }, 404);
  await recordSecurityEvent(c, c.get("userId"), `reviews.${body.status}`, "allowed", "info", { reviewId: c.req.param("id") });
  return c.json({ ok: true, status: body.status });
});

const privilegedAccount = async (db: D1Database, userId: string, roles: Role[]): Promise<boolean> => {
  if (roles.includes("staff") || roles.includes("admin") || (await platformRoleForUser(db, userId)) !== null) return true;
  return Boolean(await db.prepare(
    `SELECT 1 FROM organization_memberships
      WHERE user_id = ? AND status = 'active' AND role IN ('owner','admin','manager','specialist') LIMIT 1`,
  ).bind(userId).first());
};

const requirePrivilegedMfa = async (c: Context<AppBindings>, next: Next) => {
  if (!mfaAuthEnabled(c.env)) return next();
  if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next();
  if (await privilegedAccount(c.env.DB, c.get("userId"), c.get("roles") ?? []) && !(await privilegedMfaSatisfied(c))) {
    return c.json({ error: { code: "mfa_required", message: "MFA este obligatoriu pentru această acțiune" } }, 403);
  }
  await next();
};

async function recordSecurityEvent(
  c: Context<AppBindings>,
  userId: string | null,
  action: string,
  outcome: "allowed" | "denied" | "failed",
  severity: "info" | "warning" | "critical" = "info",
  metadata: Record<string, unknown> = {},
) {
  const userAgent = (c.req.header("user-agent") || "unknown").slice(0, 160);
  const device = /mobile|android|iphone|ipad/i.test(userAgent) ? "mobile" : /bot|crawler|spider/i.test(userAgent) ? "bot" : "desktop_or_unknown";
  await c.env.DB.prepare(
    `INSERT INTO security_events
      (id,actor_user_id,actor_type,action,outcome,severity,request_id,ip_hash,metadata_json,created_at)
     VALUES (?,?,?, ?,?,?,?,?, ?,?)`,
  ).bind(
    uuid(), userId, userId ? "user" : "anonymous", action, outcome, severity,
    c.get("requestId") || null, await hashKey(clientIp(c.req.raw)),
    JSON.stringify(safeSecurityMetadata({ device, country: c.req.header("cf-ipcountry") || null, ...metadata })), now(),
  ).run();
}

// ─── Discovery & health ─────────────────────────────────────────────────
const healthPayload = () => ({ ok: true, service: "avyron-api", version: API_VERSION, ts: now() });

app.get("/", async (c, next) => {
  if (!isApiHostname(new URL(c.req.url).hostname)) return next();
  c.header("cache-control", "public, max-age=300, stale-while-revalidate=3600");
  return c.json(apiDiscovery);
});
app.get("/openapi.json", async (c, next) => {
  if (!isApiHostname(new URL(c.req.url).hostname)) return next();
  c.header("cache-control", "private, no-store");
  return c.json(openApiDocument);
});
app.get("/healthz", async (c, next) => {
  if (!isApiHostname(new URL(c.req.url).hostname)) return next();
  c.header("cache-control", "no-store");
  return c.json(healthPayload());
});
app.get("/robots.txt", async (c, next) => {
  if (!isApiHostname(new URL(c.req.url).hostname)) return next();
  c.header("content-type", "text/plain; charset=utf-8");
  c.header("cache-control", "public, max-age=86400");
  return c.body("User-agent: *\nDisallow: /\n");
});
app.get("/.well-known/security.txt", async (c, next) => {
  if (!isApiHostname(new URL(c.req.url).hostname)) return next();
  return c.redirect("https://avyron.ro/.well-known/security.txt", 308);
});
app.get("/api/health", (c) => {
  c.header("cache-control", "no-store");
  return c.json(healthPayload());
});
app.get("/api/health/:component", async (c) => {
  const component = c.req.param("component");
  const bindings = c.env as unknown as Record<string, unknown>;
  if (component === "auth") {
    try { await c.env.DB.prepare("SELECT 1").first(); return c.json({ ok: true, component, status: "HEALTHY" }); }
    catch { return c.json({ ok: false, component, status: "ERROR" }, 503); }
  }
  const bindingName: Record<string, string> = {
    ai: "AI", storage: "FILES", queues: "ASYNC_JOBS", workflows: "AVYRON_WORKFLOW", agents: "AVYRON_AGENT_RUNTIME",
  };
  const binding = bindingName[component];
  if (!binding) return c.json({ error: { code: "unknown_component" } }, 404);
  const configured = Boolean(bindings[binding]);
  return c.json({ ok: configured, component, status: configured ? "HEALTHY" : "NOT_CONFIGURED" }, configured ? 200 : 503);
});

app.get("/api/public/exchange-rate", async (c) => {
  const exchangeRate = await getPublicExchangeRate(c.env);
  if (exchangeRate.status === "stale") {
    c.executionCtx.waitUntil(refreshExchangeRate(c.env).catch((error) => {
      console.error(JSON.stringify({ event: "exchange_rate_revalidation_failed", error: String(error) }));
    }));
  }
  c.header("cache-control", exchangeRate.status === "fallback"
    ? "public, max-age=30, s-maxage=60"
    : "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400");
  return c.json({ data: exchangeRate });
});

// ─── AUTH ───────────────────────────────────────────────────────────────
app.post("/api/auth/signup", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const displayName = body.displayName ? String(body.displayName).trim().slice(0, 100) : null;
  const turnstileToken = String(body.turnstileToken || "").slice(0, 4000);
  const entityType = ["individual", "srl", "pfa", "ii", "startup", "public_institution", "avyron_partner", "other"].includes(String(body.entityType))
    ? String(body.entityType)
    : "individual";
  const organizationName = entityType === "individual" ? "" : String(body.organizationName || "").trim().slice(0, 160);
  const taxId = ["srl", "pfa", "ii"].includes(entityType) ? String(body.taxId || "").trim().toUpperCase().slice(0, 40) : "";
  const language = body.language === "en" ? "en" : "ro";
  const signupIpKey = await hashKey(clientIp(c.req.raw));
  const signupRate = await checkRateLimit(c.env.DB, [
    { key: `signup:ip:${signupIpKey}:h`, limit: 5, windowSec: 3600 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `signup:${signupIpKey}` });
  if (!signupRate.ok) return c.json({ error: { code: "rate_limited" } }, 429, { "Retry-After": String(signupRate.retryAfter) });
  if (turnstileAuthEnabled(c.env)) {
    const captcha = await verifyTurnstile(c.env.TURNSTILE_SECRET, turnstileToken, clientIp(c.req.raw), {
      expectedAction: "signup",
      allowedHostnames: c.env.TURNSTILE_ALLOWED_HOSTNAMES,
    });
    if (!captcha.ok) return c.json({ error: { code: "captcha_failed", message: "Verificarea anti-spam a eșuat" } }, 403);
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return c.json({ error: { code: "invalid_email" } }, 400);
  if (password.length < 8) return c.json({ error: { code: "weak_password", message: "Min 8 chars" } }, 400);
  if (entityType !== "individual" && organizationName.length < 2) return c.json({ error: { code: "organization_name_required" } }, 400);
  if (["srl", "pfa", "ii"].includes(entityType) && !/^(RO)?[0-9]{2,10}$/i.test(taxId)) return c.json({ error: { code: "invalid_tax_id" } }, 400);

  const exists = await c.env.DB.prepare("SELECT 1 FROM users WHERE email = ?").bind(email).first();
  if (exists) return c.json({ error: { code: "email_taken" } }, 409);

  const id = uuid();
  const hash = await hashPassword(password);
  const t = now();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO users (id,email,password_hash,display_name,email_verified,created_at,updated_at) VALUES (?,?,?,?,0,?,?)")
      .bind(id, email, hash, displayName, t, t),
    c.env.DB.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, 'user')").bind(id),
    c.env.DB.prepare("INSERT INTO profiles (id,display_name,entity_type,company_name,cui,language,theme,updated_at) VALUES (?,?,?,?,?,?,'system',?)")
      .bind(id, displayName, entityType, organizationName || null, taxId || null, language, t),
    c.env.DB.prepare("INSERT INTO audit_log (user_id,action,ip,created_at) VALUES (?,?,?,?)")
      .bind(id, "signup", c.req.header("cf-connecting-ip") || null, t),
  ]);
  const delivery = await sendVerification(c, id, email);
  if (!delivery.delivered) {
    // A customer cannot enter an unverified account. Release the email so a
    // transient delivery outage never strands it in an unusable account.
    await c.env.DB.prepare("DELETE FROM users WHERE id = ? AND email_verified = 0").bind(id).run();
    return c.json({ error: { code: "verification_delivery_unavailable" } }, 503);
  }
  return c.json({ ok: true, verification_required: true, verification_email_sent: true }, 202);
});

app.post("/api/auth/resend-verification", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const verificationEmailKey = await hashKey(email);
  const rate = await checkRateLimit(c.env.DB, [
    { key: `verify:ip:${await hashKey(clientIp(c.req.raw))}:h`, limit: 8, windowSec: 3600 },
    { key: `verify:mail:${verificationEmailKey}:h`, limit: 3, windowSec: 3600 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `verify:${verificationEmailKey}` });
  if (!rate.ok) return c.json({ ok: true });
  const user = await c.env.DB.prepare("SELECT id,email_verified FROM users WHERE email = ? AND disabled_at IS NULL")
    .bind(email).first<{ id: string; email_verified: number }>();
  if (user && !user.email_verified) await sendVerification(c, user.id, email);
  return c.json({ ok: true });
});

app.post("/api/auth/verify-email", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const token = String(body.token || "");
  if (!token) return c.json({ error: { code: "invalid_token" } }, 400);
  const tokenHash = await sha256(token);
  const row = await c.env.DB.prepare("SELECT token,user_id,expires_at,used_at FROM email_verifications WHERE token IN (?, ?) LIMIT 1")
    .bind(tokenHash, token).first<{ token: string; user_id: string; expires_at: number; used_at: number | null }>();
  if (!row || row.used_at || row.expires_at < now()) return c.json({ error: { code: "invalid_or_expired_token" } }, 400);
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?").bind(timestamp, row.user_id),
    c.env.DB.prepare("UPDATE email_verifications SET used_at = ? WHERE token = ?").bind(timestamp, row.token),
    c.env.DB.prepare("INSERT INTO audit_log (user_id,action,ip,created_at) VALUES (?,?,?,?)")
      .bind(row.user_id, "email_verified", c.req.header("cf-connecting-ip") || null, timestamp),
  ]);
  return c.json({ ok: true });
});

app.post("/api/auth/login", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const identifier = String(body.identifier || body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const remember = body.remember === true;
  // Different spellings of a phone number share one attempt budget.
  const phone = normalizeLoginPhone(identifier);
  const loginKey = await hashKey(phone ?? identifier);
  const loginRate = await checkRateLimit(c.env.DB, [
    { key: `login:ip:${await hashKey(clientIp(c.req.raw))}:15m`, limit: 20, windowSec: 900 },
    { key: `login:mail:${loginKey}:15m`, limit: 8, windowSec: 900 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `login:${loginKey}` });
  if (!loginRate.ok) return c.json({ error: { code: "rate_limited", message: "Prea multe încercări" } }, 429, { "Retry-After": String(loginRate.retryAfter) });
  const match = phone ? loginPhoneMatch(phone) : null;
  // A shared legacy number or a conflicting numeric username must not select
  // an arbitrary account. UNION collapses two identifiers of the same user.
  const identity = match
    ? `id = (SELECT min(id) FROM (
         SELECT id FROM users WHERE lower(username)=?
         UNION SELECT id FROM profiles WHERE ${match.sql}
       ) HAVING count(*)=1)`
    : "lower(email)=? OR lower(username)=?";
  const row = await c.env.DB.prepare(
    `SELECT id,password_hash,disabled_at,email_verified,must_change_password FROM users WHERE ${identity} LIMIT 1`,
  ).bind(identifier, ...(match ? match.numbers : [identifier]))
    .first<{ id: string; password_hash: string; disabled_at: number | null; email_verified: number; must_change_password: number }>();
  if (!row) {
    await hashPassword(password); // Keep missing-user timing close to a real password check.
    await recordSecurityEvent(c, null, "auth.login", "denied", "warning", { reason: "invalid_credentials" });
    return c.json({ error: { code: "invalid_credentials" } }, 401);
  }
  if (!(await verifyPassword(password, row.password_hash))) {
    await recordSecurityEvent(c, row.id, "auth.login", "denied", "warning", { reason: "invalid_credentials" });
    return c.json({ error: { code: "invalid_credentials" } }, 401);
  }
  if (row.disabled_at) {
    await recordSecurityEvent(c, row.id, "auth.login", "denied", "warning", { reason: "account_disabled" });
    return c.json({ error: { code: "account_disabled", message: "Contul este dezactivat" } }, 403);
  }
  const roles = await rolesFor(c.env.DB, row.id);
  const resolvedRoles = roles.length ? roles : ["user"] as Role[];
  const staffLogin = resolvedRoles.includes("staff") || resolvedRoles.includes("admin");
  if ((body.portal === "staff" && !staffLogin) || (body.portal === "customer" && staffLogin)) {
    return c.json({ error: { code: "login_portal_mismatch" } }, 403);
  }
  const privileged = await privilegedAccount(c.env.DB, row.id, resolvedRoles);
  if (!row.email_verified && !privileged) {
    await recordSecurityEvent(c, row.id, "auth.login", "denied", "info", { reason: "verification_required" });
    return c.json({ error: { code: "verification_required", message: "Confirmă adresa de email înainte de autentificare" } }, 403);
  }
  if (mfaAuthEnabled(c.env) && privileged) {
    const factor = await c.env.DB.prepare(
      "SELECT id FROM mfa_factors WHERE user_id = ? AND kind = 'totp' AND status = 'active' LIMIT 1",
    ).bind(row.id).first<{ id: string }>();
    if (factor) {
      const challenge = randomHex(32);
      const timestamp = now();
      await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM mfa_challenges WHERE user_id = ? OR expires_at < ?").bind(row.id, timestamp),
        c.env.DB.prepare(
        `INSERT INTO mfa_challenges
            (token_hash,user_id,factor_id,ip_hash,attempts,expires_at,created_at,remember_session)
           VALUES (?,?,?,?,0,?,?,?)`,
        ).bind(await sha256(challenge), row.id, factor.id, await hashKey(clientIp(c.req.raw)), timestamp + 5 * 60_000, timestamp, remember ? 1 : 0),
      ]);
      await recordSecurityEvent(c, row.id, "auth.mfa_challenge_created", "allowed");
      return c.json({ mfa_required: true, challenge_token: challenge, expires_in: 300 });
    }
    return createSession(c, row.id, resolvedRoles, false, { mfa_enrollment_required: true }, remember, privileged);
  }
  return createSession(c, row.id, resolvedRoles, false, { must_change_password: row.must_change_password === 1 }, remember, privileged);
});

async function createSession(
  c: Context<AppBindings>,
  userId: string,
  roles: Role[],
  mfaVerified: boolean,
  extra: Record<string, unknown> = {},
  remember = false,
  privileged = false,
) {
  const sid = randomHex(32);
  const sessionId = await sha256(sid);
  const t = now();
  const lifetime = sessionLifetimeSeconds(roles, remember, privileged);
  const exp = t + lifetime * 1000;
  const userAgent = c.req.header("user-agent") || null;
  const deviceName = userAgent ? userAgent.slice(0, 120) : "Dispozitiv necunoscut";
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO sessions
        (id,user_id,user_agent,ip,device_name,mfa_verified_at,created_at,last_seen_at,expires_at,refresh_token_hash,refresh_rotated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(sessionId, userId, userAgent, c.req.header("cf-connecting-ip") || null, deviceName, mfaVerified ? t : null, t, t, exp, sessionId, t),
    c.env.DB.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").bind(t, userId),
    c.env.DB.prepare("INSERT INTO audit_log (user_id,action,ip,created_at) VALUES (?,?,?,?)")
      .bind(userId, mfaVerified ? "login_mfa" : "login", c.req.header("cf-connecting-ip") || null, t),
  ]);
  writeSessionCookie(c, sid, remember ? lifetime : undefined);
  const access = await signSessionJwt({ sub: userId, sid: sessionId }, c.env);
  await recordSecurityEvent(c, userId, "auth.login", "allowed", "info", { mfaVerified });
  return c.json({ user: { id: userId, roles }, access_token: access, expires_in: 900, ...extra });
}

app.post("/api/auth/mfa/challenge", async (c) => {
  const body = await c.req.json().catch(() => ({})) as { challengeToken?: string; code?: string };
  const challengeToken = String(body.challengeToken || "");
  const code = String(body.code || "").trim().toUpperCase();
  if (!challengeToken || !code) return c.json({ error: { code: "invalid_input" } }, 400);
  const tokenHash = await sha256(challengeToken);
  const ipHash = await hashKey(clientIp(c.req.raw));
  const rate = await checkRateLimit(c.env.DB, [
    { key: `mfa:ip:${ipHash}:15m`, limit: 20, windowSec: 900 },
    { key: `mfa:challenge:${tokenHash}:15m`, limit: 6, windowSec: 900 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `mfa:${tokenHash}` });
  if (!rate.ok) return c.json({ error: { code: "rate_limited", message: "Prea multe încercări" } }, 429);

  const challenge = await c.env.DB.prepare(
    `SELECT c.user_id,c.factor_id,c.ip_hash,c.attempts,c.expires_at,c.remember_session,f.secret_ciphertext
       FROM mfa_challenges c
       JOIN mfa_factors f ON f.id = c.factor_id AND f.status = 'active'
      WHERE c.token_hash = ? AND c.used_at IS NULL AND c.attempts < 5`,
  ).bind(tokenHash).first<{
    user_id: string; factor_id: string; ip_hash: string; attempts: number;
    expires_at: number; remember_session: number; secret_ciphertext: string;
  }>();
  if (!challenge || challenge.expires_at < now() || challenge.ip_hash !== ipHash) {
    await recordSecurityEvent(c, challenge?.user_id ?? null, "auth.mfa_challenge", "denied", "warning");
    return c.json({ error: { code: "invalid_or_expired_challenge" } }, 401);
  }

  let valid = false;
  let recoveryHash: string | null = null;
  if (/^\d{6}$/.test(code)) {
    try {
      const secret = await decryptTotpSecret(challenge.secret_ciphertext, c.env.MFA_ENCRYPTION_KEY);
      valid = await verifyTotp(secret, code);
    } catch (error) {
      console.error(JSON.stringify({ event: "mfa_secret_decrypt_failed", userId: challenge.user_id, error: String(error) }));
    }
  } else if (/^AVY-[A-F0-9]{5}-[A-F0-9]{5}$/.test(code)) {
    recoveryHash = await sha256(code);
    const recovery = await c.env.DB.prepare(
      "SELECT 1 FROM mfa_recovery_codes WHERE factor_id = ? AND code_hash = ? AND used_at IS NULL",
    ).bind(challenge.factor_id, recoveryHash).first();
    valid = Boolean(recovery);
  }

  if (!valid) {
    await c.env.DB.prepare(
      "UPDATE mfa_challenges SET attempts = attempts + 1 WHERE token_hash = ? AND attempts < 5",
    ).bind(tokenHash).run();
    await recordSecurityEvent(c, challenge.user_id, "auth.mfa_challenge", "denied", "warning");
    return c.json({ error: { code: "invalid_mfa_code", message: "Codul nu este valid" } }, 401);
  }

  const timestamp = now();
  const consumed = await c.env.DB.prepare(
    "UPDATE mfa_challenges SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND attempts < 5",
  ).bind(timestamp, tokenHash).run();
  if ((consumed.meta.changes ?? 0) !== 1) return c.json({ error: { code: "challenge_already_used" } }, 409);
  const writes = [
    c.env.DB.prepare("UPDATE mfa_factors SET last_used_at = ? WHERE id = ?").bind(timestamp, challenge.factor_id),
  ];
  if (recoveryHash) {
    writes.push(c.env.DB.prepare(
      "UPDATE mfa_recovery_codes SET used_at = ? WHERE factor_id = ? AND code_hash = ? AND used_at IS NULL",
    ).bind(timestamp, challenge.factor_id, recoveryHash));
  }
  await c.env.DB.batch(writes);
  await recordSecurityEvent(c, challenge.user_id, recoveryHash ? "auth.mfa_recovery_used" : "auth.mfa_challenge", "allowed", recoveryHash ? "warning" : "info");
  const roles = await rolesFor(c.env.DB, challenge.user_id);
  return createSession(c, challenge.user_id, roles.length ? roles : ["user"], true, {}, challenge.remember_session === 1, true);
});

app.get("/api/auth/mfa", requireAuth, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id,kind,label,status,verified_at,last_used_at,created_at
       FROM mfa_factors WHERE user_id = ? AND status <> 'revoked' ORDER BY created_at DESC`,
  ).bind(c.get("userId")).all();
  return c.json({ data: results, session_verified: c.get("mfaVerified"), auth_enabled: mfaAuthEnabled(c.env) });
});

app.post("/api/auth/mfa/totp/enroll", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({})) as { currentPassword?: string; label?: string };
  const password = String(body.currentPassword || "");
  const userId = c.get("userId");
  const user = await c.env.DB.prepare(
    "SELECT email,password_hash FROM users WHERE id = ? AND disabled_at IS NULL",
  ).bind(userId).first<{ email: string; password_hash: string }>();
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    await recordSecurityEvent(c, userId, "auth.mfa_enroll", "denied", "warning");
    return c.json({ error: { code: "invalid_password", message: "Parola curentă nu este corectă" } }, 403);
  }
  const active = await c.env.DB.prepare(
    "SELECT 1 FROM mfa_factors WHERE user_id = ? AND kind = 'totp' AND status = 'active'",
  ).bind(userId).first();
  if (active) return c.json({ error: { code: "mfa_already_enabled" } }, 409);
  const secret = generateTotpSecret();
  const factorId = uuid();
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM mfa_factors WHERE user_id = ? AND kind = 'totp' AND status = 'pending'").bind(userId),
    c.env.DB.prepare(
      `INSERT INTO mfa_factors
        (id,user_id,kind,label,secret_ciphertext,status,created_at)
       VALUES (?,?,'totp',?,?,'pending',?)`,
    ).bind(factorId, userId, String(body.label || "Aplicație de autentificare").slice(0, 80), await encryptTotpSecret(secret, c.env.MFA_ENCRYPTION_KEY), timestamp),
  ]);
  await recordSecurityEvent(c, userId, "auth.mfa_enroll_started", "allowed");
  return c.json({ factorId, secret: base32Encode(secret), otpauthUri: totpUri(secret, user.email) });
});

app.post("/api/auth/mfa/totp/verify", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({})) as { factorId?: string; code?: string };
  const factorId = String(body.factorId || "");
  const sid = sessionCookie(c);
  if (!sid) return c.json({ error: { code: "session_required" } }, 401);
  const sessionId = c.get("sessionId");
  const refresh = await findRefreshSession(c.env.DB, sid);
  if (!refresh || refresh.id !== sessionId) return c.json({ error: { code: "session_mismatch" } }, 401);
  const factor = await c.env.DB.prepare(
    `SELECT secret_ciphertext FROM mfa_factors
      WHERE id = ? AND user_id = ? AND kind = 'totp' AND status = 'pending'`,
  ).bind(factorId, c.get("userId")).first<{ secret_ciphertext: string }>();
  if (!factor) return c.json({ error: { code: "factor_not_found" } }, 404);
  const secret = await decryptTotpSecret(factor.secret_ciphertext, c.env.MFA_ENCRYPTION_KEY);
  if (!(await verifyTotp(secret, String(body.code || "")))) {
    await recordSecurityEvent(c, c.get("userId"), "auth.mfa_enroll_verify", "denied", "warning");
    return c.json({ error: { code: "invalid_mfa_code", message: "Codul nu este valid" } }, 400);
  }
  const recoveryCodes = Array.from({ length: 10 }, () => {
    const value = randomHex(5).toUpperCase();
    return `AVY-${value.slice(0, 5)}-${value.slice(5)}`;
  });
  const timestamp = now();
  const recoveryStatements = await Promise.all(recoveryCodes.map(async (code) =>
    c.env.DB.prepare("INSERT INTO mfa_recovery_codes (factor_id,code_hash,created_at) VALUES (?,?,?)")
      .bind(factorId, await sha256(code), timestamp),
  ));
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE mfa_factors SET status = 'active', verified_at = ?, last_used_at = ? WHERE id = ? AND status = 'pending'",
    ).bind(timestamp, timestamp, factorId),
    ...recoveryStatements,
  ]);
  await c.env.DB.prepare(
    "UPDATE sessions SET mfa_verified_at = ? WHERE id IN (?, ?) AND user_id = ? AND revoked_at IS NULL",
  ).bind(timestamp, sessionId, sid, c.get("userId")).run();
  const access = await signSessionJwt({ sub: c.get("userId"), sid: sessionId }, c.env);
  await recordSecurityEvent(c, c.get("userId"), "auth.mfa_enabled", "allowed");
  return c.json({ ok: true, access_token: access, expires_in: 900, recoveryCodes });
});

app.delete("/api/auth/mfa/:id", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({})) as { currentPassword?: string; code?: string };
  const userId = c.get("userId");
  if (!c.get("mfaVerified")) return c.json({ error: { code: "mfa_required" } }, 403);
  const row = await c.env.DB.prepare(
    `SELECT u.password_hash,f.secret_ciphertext
       FROM users u JOIN mfa_factors f ON f.user_id = u.id
      WHERE u.id = ? AND f.id = ? AND f.kind = 'totp' AND f.status = 'active'`,
  ).bind(userId, c.req.param("id")).first<{ password_hash: string; secret_ciphertext: string }>();
  if (!row || !(await verifyPassword(String(body.currentPassword || ""), row.password_hash)))
    return c.json({ error: { code: "invalid_password" } }, 403);
  const secret = await decryptTotpSecret(row.secret_ciphertext, c.env.MFA_ENCRYPTION_KEY);
  if (!(await verifyTotp(secret, String(body.code || "")))) return c.json({ error: { code: "invalid_mfa_code" } }, 401);
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE mfa_factors SET status = 'revoked' WHERE id = ? AND user_id = ?").bind(c.req.param("id"), userId),
    c.env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoked_reason = 'mfa_disabled' WHERE user_id = ? AND revoked_at IS NULL").bind(timestamp, userId),
  ]);
  clearSessionCookie(c);
  await recordSecurityEvent(c, userId, "auth.mfa_disabled", "allowed", "warning");
  return c.json({ ok: true });
});

app.post("/api/auth/logout", async (c) => {
  const origin = c.req.header("origin");
  if (origin && !webmetryAuth(c.req.raw) && !allowedOrigin(c.env, origin)) return c.json({ error: { code: "forbidden_origin" } }, 403);
  const sid = sessionCookie(c);
  if (sid) {
    const session = await findRefreshSession(c.env.DB, sid);
    if (session) {
      await c.env.DB.prepare("UPDATE sessions SET revoked_at=?,revoked_reason='logout' WHERE id=? AND revoked_at IS NULL")
        .bind(now(), session.id).run();
      await recordSecurityEvent(c, session.user_id, "auth.logout", "allowed");
    }
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

app.post("/api/auth/refresh", async (c) => {
  const origin = c.req.header("origin");
  if (origin && !webmetryAuth(c.req.raw) && !allowedOrigin(c.env, origin)) return c.json({ error: { code: "forbidden_origin" } }, 403);
  const sid = sessionCookie(c);
  // Lipsa unei sesiuni este starea normală pentru vizitatorii publici. Un
  // răspuns gol reușit evită o eroare falsă în consolă, fără a emite token.
  if (!sid) return c.body(null, 204);
  const ipHash = await hashKey(clientIp(c.req.raw));
  const refreshRate = await checkRateLimit(c.env.DB, [
    { key: `refresh:ip:${ipHash}:15m`, limit: 500, windowSec: 900 },
    { key: `refresh:session:${await sha256(sid)}:m`, limit: 120, windowSec: 60 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `refresh:${ipHash}` });
  if (!refreshRate.ok) return c.json({ error: { code: "rate_limited" } }, 429, { "Retry-After": String(refreshRate.retryAfter || 60) });
  const row = await refreshSession(c, sid);
  if (!row) {
    // A delayed response carrying a stale refresh must not erase a newer
    // cookie issued to another tab. Server revocation/expiry remains decisive.
    return c.body(null, 204);
  }
  const refreshedAt = now();
  if (row.last_seen_at < refreshedAt - 15 * 60_000) {
    await c.env.DB.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ? AND last_seen_at < ?")
      .bind(refreshedAt, row.id, refreshedAt - 15 * 60_000).run();
  }
  const roles = await rolesFor(c.env.DB, row.user_id);
  const resolvedRoles = roles.length ? roles : ["user"] as Role[];
  const access = await signSessionJwt({ sub: row.user_id, sid: row.id }, c.env);
  return c.json({ access_token: access, expires_in: 900, user: { id: row.user_id, roles: resolvedRoles }, must_change_password: row.must_change_password === 1 });
});

app.post("/api/auth/logout-all", requireAuth, async c => {
  const rate = await checkRateLimit(c.env.DB, [{ key: `logout-all:${c.get("userId")}`, limit: 5, windowSec: 900 }]);
  if (!rate.ok) return c.json({ error: { code: "rate_limited" } }, 429);
  const body = await c.req.json<{ currentPassword?: unknown }>().catch(() => null);
  if (typeof body?.currentPassword !== "string" || body.currentPassword.length > 512) return c.json({ error: { code: "invalid_input" } }, 400);
  const user = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id=? AND disabled_at IS NULL")
    .bind(c.get("userId")).first<{ password_hash: string }>();
  if (!user || !await verifyPassword(body.currentPassword, user.password_hash)) {
    await recordSecurityEvent(c, c.get("userId"), "auth.logout_all", "denied", "warning");
    return c.json({ error: { code: "invalid_password" } }, 403);
  }
  await c.env.DB.prepare("UPDATE sessions SET revoked_at=?,revoked_reason='logout_all' WHERE user_id=? AND revoked_at IS NULL")
    .bind(now(), c.get("userId")).run();
  clearSessionCookie(c);
  await recordSecurityEvent(c, c.get("userId"), "auth.logout_all", "allowed");
  return c.json({ ok: true });
});

app.get("/api/admin/security", requireAuth, requireSuperAdmin, async c => {
  const policy = boundaryPolicy(c.env);
  const { results } = await c.env.DB.prepare(`SELECT action,severity,count(*) AS count,max(created_at) AS last_at
    FROM security_events WHERE created_at>? GROUP BY action,severity ORDER BY last_at DESC LIMIT 50`)
    .bind(now() - 86400000).all();
  const totals = await c.env.DB.prepare(`SELECT
    coalesce(sum(CASE WHEN outcome IN ('denied','failed') THEN 1 ELSE 0 END),0) AS denied,
    coalesce(sum(CASE WHEN severity='critical' THEN 1 ELSE 0 END),0) AS critical
    FROM security_events WHERE created_at>?`).bind(now() - 86400000).first<{denied:number;critical:number}>();
  return c.json({ mode: policy.mode, configured: policy.configured, configurationErrors: policy.errors,
    adminHostname: policy.hostname || null, mfa: "unchanged_preparation_only", passkeys: "planned",
    mfaEnabled: mfaAuthEnabled(c.env), accessProvider: "requires_operator_validation", events: results,
    alerts: { denied24h: totals?.denied || 0, critical24h: totals?.critical || 0,
      needsReview: !!totals && (totals.critical > 0 || totals.denied >= 10) } });
});

app.get("/api/auth/providers", async (c) => {
  const google = Boolean(c.env.GOOGLE_OAUTH_CLIENT_ID?.trim() && c.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim());
  const github = Boolean(c.env.GITHUB_OAUTH_CLIENT_ID?.trim() && c.env.GITHUB_OAUTH_CLIENT_SECRET?.trim());
  return c.json({
    data: [
      { provider: "password", status: "ACTIVE", enabled: true },
      { provider: "google", status: google ? "CREDENTIALS_CONFIGURED" : "NOT_CONFIGURED", enabled: false },
      { provider: "github", status: github ? "CREDENTIALS_CONFIGURED" : "NOT_CONFIGURED", enabled: false },
      { provider: "mfa", status: mfaAuthEnabled(c.env) ? "ACTIVE" : "DISABLED", enabled: mfaAuthEnabled(c.env) },
      { provider: "turnstile", status: turnstileAuthEnabled(c.env) ? "ACTIVE" : "DISABLED", enabled: turnstileAuthEnabled(c.env) },
    ],
  });
});

app.post("/api/auth/studio-token", requireAuth, async (c) => {
  c.header("Cache-Control", "private, no-store");
  const token = await issueStudioToken(c.get("userId"), c.env);
  if (!token) return c.json({ error: { code: "studio_identity_unconfigured" } }, 503);
  return c.json({ access_token: token, token_type: "Bearer", expires_in: 120 });
});

app.get("/api/library/catalog", requireAuth, async (c) => {
  const { LIBRARY_SECTIONS } = await import("../../../../src/data/bibliotecaCatalog");
  c.header("Cache-Control", "private, no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
  return c.json(LIBRARY_SECTIONS);
});

app.get("/api/auth/me", requireAuth, async (c) => {
  const u = await c.env.DB.prepare("SELECT id,email,username,display_name,avatar_url,email_verified,must_change_password,created_at FROM users WHERE id = ? AND disabled_at IS NULL")
    .bind(c.get("userId")).first();
  if (!u) return c.json({ error: { code: "account_unavailable" } }, 401);
  if (!c.get("roles").some(role=>role==="staff"||role==="admin")) await linkClientsByEmail(c.env.DB,c.get("userId"));
  let profile = await c.env.DB.prepare(`SELECT ${PROFILE_SELECT} FROM profiles WHERE id = ?`).bind(c.get("userId")).first();
  if (!profile) {
    await c.env.DB.prepare("INSERT INTO profiles (id,display_name,entity_type,language,theme,updated_at) VALUES (?,?,'individual','ro','system',?)")
      .bind(c.get("userId"), (u as { display_name?: string }).display_name || null, now()).run();
    profile = await c.env.DB.prepare(`SELECT ${PROFILE_SELECT} FROM profiles WHERE id = ?`).bind(c.get("userId")).first();
  }
  const { results: capabilityRows } = await c.env.DB.prepare(
    `SELECT DISTINCT capability FROM user_capabilities
      WHERE user_id=? AND organization_id IS NULL AND revoked_at IS NULL
        AND (expires_at IS NULL OR expires_at>?) ORDER BY capability`,
  ).bind(c.get("userId"), now()).all<{ capability: string }>();
  const platformRole = await platformRoleForUser(c.env.DB, c.get("userId"));
  const futureAssigned=!platformRole && c.get("roles").some(role=>role==="staff"||role==="admin")
    && !capabilityRows.some(row=>["leads.read","leads.write","leads.create"].includes(row.capability))
    && await futureLeadHasAssignment(c.env.DB,c.get("userId"));
  return c.json({
    user: u, profile, roles: c.get("roles"), superadmin: platformRole !== null, platformRole,
    ...await collaborationIdentity(c.env.DB,c.get("userId")),
    capabilities: [...capabilityRows.map((row) => row.capability),...(futureAssigned?["leads.future.assigned"]:[])],
  });
});

app.get("/api/auth/sessions", requireAuth, async (c) => {
  const currentId = c.get("sessionId");
  const { results } = await c.env.DB.prepare(
    `SELECT id, device_name, created_at, last_seen_at, expires_at, mfa_verified_at
       FROM sessions
      WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
      ORDER BY last_seen_at DESC`,
  ).bind(c.get("userId"), now()).all<{
    id: string; device_name: string | null; created_at: number; last_seen_at: number;
    expires_at: number; mfa_verified_at: number | null;
  }>();
  return c.json({
    data: results.map((session) => ({ ...session, current: session.id === currentId })),
  });
});

app.delete("/api/auth/sessions/:id", requireAuth, async (c) => {
  const sessionId = c.req.param("id") || "";
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(sessionId)) {
    return c.json({ error: { code: "invalid_session" } }, 400);
  }
  const result = await c.env.DB.prepare(
    `UPDATE sessions
        SET revoked_at = ?, revoked_reason = 'user_revoked'
      WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
  ).bind(now(), sessionId, c.get("userId")).run();
  if ((result.meta.changes ?? 0) !== 1) return c.json({ error: { code: "not_found" } }, 404);

  if (c.get("sessionId") === sessionId) clearSessionCookie(c);
  return c.json({ ok: true });
});

app.post("/api/auth/forgot", async (c) => {
  const { email } = (await c.req.json().catch(() => ({}))) as { email?: string };
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const forgotEmailKey = await hashKey(normalizedEmail);
  const forgotRate = await checkRateLimit(c.env.DB, [
    { key: `forgot:ip:${await hashKey(clientIp(c.req.raw))}:h`, limit: 8, windowSec: 3600 },
    { key: `forgot:mail:${forgotEmailKey}:h`, limit: 3, windowSec: 3600 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `forgot:${forgotEmailKey}` });
  if (!forgotRate.ok) return c.json({ ok: true });
  const u = normalizedEmail ? await c.env.DB.prepare("SELECT id FROM users WHERE email = ? AND disabled_at IS NULL").bind(normalizedEmail).first<{ id: string }>() : null;
  if (u) {
    const token = randomHex(32);
    const tokenHash = await sha256(token);
    const t = now();
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?").bind(u.id, t),
      c.env.DB.prepare("INSERT INTO password_resets (token,user_id,created_at,expires_at) VALUES (?,?,?,?)")
        .bind(tokenHash, u.id, t, t + 60 * 60 * 1000),
    ]);
    const resetUrl = `${authUiBaseUrl(c)}/reset-password?token=${encodeURIComponent(token)}`;
    const result = await deliverMail(c.env, {
      to: normalizedEmail,
      subject: "Resetarea parolei contului Avyron",
      text: `Ai solicitat resetarea parolei. Linkul este valabil 60 de minute:\n\n${resetUrl}\n\nDacă nu ai solicitat resetarea, ignoră acest mesaj.`,
      html: `<p>Ai solicitat resetarea parolei contului Avyron.</p><p><a href="${resetUrl}">Setează o parolă nouă</a></p><p>Linkul este valabil 60 de minute. Dacă nu ai solicitat resetarea, ignoră acest mesaj.</p>`,
    });
    await logDelivery(c.env, { kind: "password_reset", entityId: u.id, recipient: normalizedEmail, result }).catch((error) =>
      console.error(JSON.stringify({ event: "email_log_failed", kind: "password_reset", error: String(error) })),
    );
    if (!result.delivered) console.error(JSON.stringify({ event: "password_reset_delivery_failed", userId: u.id, error: result.error }));
  }
  return c.json({ ok: true }); // răspuns generic — anti enumeration
});

app.post("/api/auth/reset", async (c) => {
  const { token, password } = (await c.req.json().catch(() => ({}))) as { token?: string; password?: string };
  if (!token || !password || password.length < 8) return c.json({ error: { code: "invalid_input" } }, 400);
  const tokenHash = await sha256(token);
  const row = await c.env.DB.prepare("SELECT token,user_id,expires_at,used_at FROM password_resets WHERE token IN (?, ?) LIMIT 1").bind(tokenHash, token).first<{ token: string; user_id: string; expires_at: number; used_at: number | null }>();
  if (!row || row.used_at || row.expires_at < now()) return c.json({ error: { code: "invalid_token" } }, 400);
  const hash = await hashPassword(password);
  const t = now();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?").bind(hash, t, row.user_id),
    c.env.DB.prepare("UPDATE password_resets SET used_at = ? WHERE token = ?").bind(t, row.token),
    c.env.DB.prepare(
      "UPDATE sessions SET revoked_at = ?, revoked_reason = 'password_reset' WHERE user_id = ? AND revoked_at IS NULL",
    ).bind(t, row.user_id),
    c.env.DB.prepare("INSERT INTO audit_log (user_id,action,ip,created_at) VALUES (?,?,?,?)")
      .bind(row.user_id, "password_reset", c.req.header("cf-connecting-ip") || null, t),
  ]);
  return c.json({ ok: true });
});

const validNewPassword = (value: unknown): value is string =>
  typeof value === "string" && value.length >= 10 && value.length <= 1024;
const passwordChangeKey = (c: Context<AppBindings>, newPassword: string) =>
  sha256(JSON.stringify(["avyron-password-change", c.env.JWT_SECRET, c.get("sessionId"), newPassword]));
const passwordChangeRate = (c: Context<AppBindings>) =>
  checkRateLimit(c.env.DB, [{ key: "password-change:" + c.get("userId"), limit: 8, windowSec: 900 }]);

// Verify the old password and derive the new hash in separate Worker requests.
// The proof is tied to the session, exact proposed password and current hash.
app.post("/api/auth/change-password/verify", requireAuth, async (c) => {
  const { currentPassword, newPassword } = (await c.req.json().catch(() => null) ?? {}) as Record<string, unknown>;
  if (typeof currentPassword !== "string" || !currentPassword || currentPassword.length > 1024 || !validNewPassword(newPassword))
    return c.json({ error: { code: "invalid_input", message: "Introdu parola curentă și o parolă nouă de 10–1024 caractere." } }, 400);
  if (currentPassword === newPassword)
    return c.json({ error: { code: "password_unchanged", message: "Alege o parolă diferită de cea curentă." } }, 400);
  const rate = await passwordChangeRate(c);
  if (!rate.ok) return c.json({ error: { code: "rate_limited", message: "Prea multe încercări. Încearcă mai târziu." } }, 429, { "Retry-After": String(rate.retryAfter) });
  const userId = c.get("userId");
  const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id=? AND disabled_at IS NULL").bind(userId).first<{ password_hash: string }>();
  if (!row || !await verifyPassword(currentPassword, row.password_hash))
    return c.json({ error: { code: "invalid_password", message: "Parola curentă nu este corectă." } }, 403);
  const proof = await signJwt(
    { accountId: userId, passwordVersion: await sha256(row.password_hash) },
    await passwordChangeKey(c, newPassword), 90,
  );
  return c.json({ proof });
});

app.post("/api/auth/change-password", requireAuth, async (c) => {
  const { currentPassword, newPassword, proof } = (await c.req.json().catch(() => null) ?? {}) as Record<string, unknown>;
  if (!validNewPassword(newPassword))
    return c.json({ error: { code: "invalid_input", message: "Parola nouă trebuie să aibă minimum 10 caractere" } }, 400);
  const userId = c.get("userId");
  const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ? AND disabled_at IS NULL").bind(userId).first<{ password_hash: string }>();
  if (!row) return c.json({ error: { code: "session_revoked", message: "Autentifică-te din nou." } }, 401);
  if (typeof proof === "string") {
    const claims = await verifyJwt<{ accountId: string; passwordVersion: string }>(proof, await passwordChangeKey(c, newPassword));
    if (claims?.accountId !== userId || claims.passwordVersion !== await sha256(row.password_hash))
      return c.json({ error: { code: "password_change_expired", message: "Verificarea parolei a expirat. Încearcă din nou." } }, 409);
  } else {
    // Compatibility for clients that have not reloaded the application yet.
    if (typeof currentPassword !== "string" || !currentPassword || currentPassword.length > 1024 || currentPassword === newPassword)
      return c.json({ error: { code: "invalid_input", message: "Introdu parola curentă și alege una diferită." } }, 400);
    const rate = await passwordChangeRate(c);
    if (!rate.ok) return c.json({ error: { code: "rate_limited", message: "Prea multe încercări. Încearcă mai târziu." } }, 429, { "Retry-After": String(rate.retryAfter) });
    if (!await verifyPassword(currentPassword, row.password_hash))
      return c.json({ error: { code: "invalid_password", message: "Parola curentă nu este corectă." } }, 403);
  }
  const timestamp = now();
  const newHash = await hashPassword(newPassword);
  const [updated] = await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE users SET password_hash=?,must_change_password=0,updated_at=? WHERE id=? AND password_hash=? AND disabled_at IS NULL AND EXISTS(SELECT 1 FROM sessions WHERE id=? AND user_id=? AND revoked_at IS NULL AND expires_at>?)",
    ).bind(newHash, timestamp, userId, row.password_hash, c.get("sessionId"), userId, timestamp),
    c.env.DB.prepare(
      "UPDATE sessions SET revoked_at=?,revoked_reason='password_change' WHERE user_id=? AND revoked_at IS NULL AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_hash=?)",
    ).bind(timestamp, userId, userId, newHash),
    c.env.DB.prepare("INSERT INTO audit_log(user_id,action,ip,created_at) SELECT id,'password_change',?,? FROM users WHERE id=? AND password_hash=?")
      .bind(c.req.header("cf-connecting-ip") || null, timestamp, userId, newHash),
  ]);
  if (updated.meta.changes !== 1)
    return c.json({ error: { code: "password_change_expired", message: "Sesiunea sau parola s-a schimbat. Autentifică-te din nou." } }, 409);
  clearSessionCookie(c);
  return c.json({ ok: true });
});

app.post("/api/auth/change-email/request", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({})) as { currentPassword?: string; newEmail?: string };
  const newEmail = String(body.newEmail || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(newEmail)) return c.json({ error: { code: "invalid_email" } }, 400);
  const userId = c.get("userId");
  if (await privilegedAccount(c.env.DB, userId, c.get("roles") ?? []) && !(await privilegedMfaSatisfied(c))) {
    return c.json({ error: { code: "mfa_required", message: "MFA este obligatoriu pentru schimbarea emailului privilegiat" } }, 403);
  }
  const user = await c.env.DB.prepare(
    "SELECT email,password_hash FROM users WHERE id = ? AND disabled_at IS NULL",
  ).bind(userId).first<{ email: string; password_hash: string }>();
  if (!user || !(await verifyPassword(String(body.currentPassword || ""), user.password_hash))) {
    await recordSecurityEvent(c, userId, "auth.email_change_requested", "denied", "warning");
    return c.json({ error: { code: "invalid_password", message: "Parola curentă nu este corectă" } }, 403);
  }
  if (newEmail === user.email.toLowerCase()) return c.json({ error: { code: "email_unchanged" } }, 400);
  if (await isReservedPlatformEmail(c.env.DB, user.email) || await isReservedPlatformEmail(c.env.DB, newEmail)) {
    return c.json({ error: { code: "platform_identity_protected" } }, 403);
  }
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE email = ?").bind(newEmail).first()) {
    return c.json({ error: { code: "email_taken" } }, 409);
  }
  const rate = await checkRateLimit(c.env.DB, [
    { key: `email-change:user:${userId}:d`, limit: 3, windowSec: 86_400 },
    { key: `email-change:ip:${await hashKey(clientIp(c.req.raw))}:h`, limit: 6, windowSec: 3600 },
  ]);
  if (!rate.ok) return c.json({ error: { code: "rate_limited" } }, 429);
  const token = randomHex(32);
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE email_change_requests SET revoked_at = ? WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL",
    ).bind(timestamp, userId),
    c.env.DB.prepare(
      `INSERT INTO email_change_requests
        (token_hash,user_id,old_email,new_email,expires_at,created_at) VALUES (?,?,?,?,?,?)`,
    ).bind(await sha256(token), userId, user.email, newEmail, timestamp + 60 * 60_000, timestamp),
  ]);
  const confirmationUrl = `${authUiBaseUrl(c)}/auth?email_change=${encodeURIComponent(token)}`;
  const confirmation = await deliverMail(c.env, {
    to: newEmail,
    subject: "Confirmă noua adresă de email Avyron",
    text: `Confirmă noua adresă de email folosind linkul de mai jos. Linkul este valabil 60 de minute:\n\n${confirmationUrl}`,
    html: `<p>Confirmă noua adresă de email pentru contul Avyron.</p><p><a href="${confirmationUrl}">Confirmă schimbarea</a></p><p>Linkul este valabil 60 de minute.</p>`,
  });
  await logDelivery(c.env, { kind: "email_change_confirmation", entityId: userId, recipient: newEmail, result: confirmation }).catch(() => {});
  const alert = await deliverMail(c.env, {
    to: user.email,
    subject: "Solicitare de schimbare a emailului Avyron",
    text: "A fost solicitată schimbarea adresei de email a contului tău. Dacă nu ai inițiat acțiunea, schimbă parola și contactează echipa Avyron.",
    html: "<p>A fost solicitată schimbarea adresei de email a contului tău.</p><p>Dacă nu ai inițiat acțiunea, schimbă parola și contactează echipa Avyron.</p>",
  });
  await logDelivery(c.env, { kind: "email_change_alert", entityId: userId, recipient: user.email, result: alert }).catch(() => {});
  await recordSecurityEvent(c, userId, "auth.email_change_requested", "allowed", "warning");
  return c.json({ ok: true, confirmation_email_sent: confirmation.delivered }, confirmation.delivered ? 202 : 503);
});

app.post("/api/auth/change-email/confirm", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({})) as { token?: string };
  const token = String(body.token || "");
  if (!token) return c.json({ error: { code: "invalid_token" } }, 400);
  const tokenHash = await sha256(token);
  const request = await c.env.DB.prepare(
    `SELECT token_hash,user_id,old_email,new_email,expires_at
       FROM email_change_requests
      WHERE token_hash = ? AND user_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
  ).bind(tokenHash, c.get("userId")).first<{
    token_hash: string; user_id: string; old_email: string; new_email: string; expires_at: number;
  }>();
  if (!request || request.expires_at < now()) return c.json({ error: { code: "invalid_or_expired_token" } }, 400);
  if (await isReservedPlatformEmail(c.env.DB, request.old_email) || await isReservedPlatformEmail(c.env.DB, request.new_email)) {
    return c.json({ error: { code: "platform_identity_protected" } }, 403);
  }
  if (await c.env.DB.prepare("SELECT 1 FROM users WHERE email = ? AND id <> ?").bind(request.new_email, request.user_id).first()) {
    return c.json({ error: { code: "email_taken" } }, 409);
  }
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET email = ?, updated_at = ? WHERE id = ? AND email = ?")
      .bind(request.new_email, timestamp, request.user_id, request.old_email),
    c.env.DB.prepare("UPDATE email_change_requests SET used_at = ? WHERE token_hash = ? AND used_at IS NULL")
      .bind(timestamp, request.token_hash),
    c.env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoked_reason = 'email_change' WHERE user_id = ? AND revoked_at IS NULL")
      .bind(timestamp, request.user_id),
    c.env.DB.prepare("INSERT INTO audit_log (user_id,action,ip,created_at) VALUES (?,?,?,?)")
      .bind(request.user_id, "email_change", c.req.header("cf-connecting-ip") || null, timestamp),
  ]);
  clearSessionCookie(c);
  await recordSecurityEvent(c, request.user_id, "auth.email_changed", "allowed", "warning");
  return c.json({ ok: true, reauthentication_required: true });
});

const PROFILE_FIELDS = ["display_name", "phone", "address", "entity_type", "company_name", "cui", "social_facebook", "social_instagram", "social_tiktok", "website", "language", "theme", "pseudonym"] as const;
const profileLimits: Record<(typeof PROFILE_FIELDS)[number], number> = {
  display_name: 100, phone: 40, address: 500, entity_type: 20, company_name: 160, cui: 40,
  social_facebook: 300, social_instagram: 300, social_tiktok: 300, website: 300,
  language: 2, theme: 10, pseudonym: 80,
};

// Privileged columns are never patchable through this endpoint. The allowlist
// already drops them; the explicit reject makes escalation attempts loud.
const PRIVILEGED_PROFILE_FIELDS = ["staff_role", "role", "roles", "id", "avatar_url"] as const;

app.put("/api/profile", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  if (PRIVILEGED_PROFILE_FIELDS.some((field) => field in body)) {
    return c.json({ error: { code: "forbidden_field", message: "Câmp privilegiat: doar un administrator îl poate modifica" } }, 403);
  }
  const patch = PROFILE_FIELDS.flatMap((field) => field in body ? [[field, String(body[field] ?? "").trim().slice(0, profileLimits[field])]] as const : []);
  if (!patch.length) return c.json({ error: { code: "empty_patch" } }, 400);

  const values = Object.fromEntries(patch);
  if (values.entity_type && !["individual", "srl", "pfa", "ii", "startup", "public_institution", "avyron_partner", "other"].includes(values.entity_type)) return c.json({ error: { code: "invalid_entity_type" } }, 400);
  if (values.language && !["ro", "en"].includes(values.language)) return c.json({ error: { code: "invalid_language" } }, 400);
  if (values.theme && !["light", "dark", "system"].includes(values.theme)) return c.json({ error: { code: "invalid_theme" } }, 400);
  const userId = c.get("userId");
  const phone = normalizeLoginPhone(values.phone);
  if (values.phone && (!phone || String(body.phone).trim().length > profileLimits.phone)) {
    return c.json({ error: { code: "invalid_phone", message: values.language === "en"
      ? "Enter a valid phone number." : "Introdu un număr de telefon valid." } }, 400);
  }
  // Check and write in the same statement so concurrent edits cannot claim
  // the same number. Clearing a number always remains possible.
  const match = phone ? loginPhoneMatch(phone) : null;
  const guard = match ? ` AND NOT EXISTS (SELECT 1 FROM profiles WHERE id <> ? AND ${match.sql})` : "";
  const updated = await c.env.DB.prepare(
    `UPDATE profiles SET ${patch.map(([field]) => `${field} = ?`).join(", ")}, updated_at = ? WHERE id = ?${guard}`,
  ).bind(...patch.map(([, value]) => value || null), now(), userId, ...(match ? [userId, ...match.numbers] : [])).run();
  if (match && !updated.meta.changes) {
    return c.json({ error: { code: "phone_taken", message: values.language === "en"
      ? "This number is unavailable. Use another number." : "Acest număr nu este disponibil. Folosește alt număr." } }, 409);
  }
  if (values.display_name !== undefined) await c.env.DB.prepare("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?")
    .bind(values.display_name || null, now(), userId).run();
  const profile = await c.env.DB.prepare(`SELECT ${PROFILE_SELECT} FROM profiles WHERE id = ?`).bind(userId).first();
  return c.json({ profile });
});

app.post("/api/profile/avatar", requireAuth, async (c) => {
  const type = c.req.header("content-type") || "";
  const length = Number(c.req.header("content-length") || 0);
  if (!/^image\/(png|jpe?g|webp|avif)$/i.test(type)) return c.json({ error: { code: "unsupported_type" } }, 415);
  if (length > 5 * 1024 * 1024) return c.json({ error: { code: "too_large" } }, 413);
  const bytes = await c.req.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > 5 * 1024 * 1024) return c.json({ error: { code: "too_large" } }, 413);
  const userId = c.get("userId");
  if(!matchesRasterSignature(new Uint8Array(bytes),type))return c.json({error:{code:"invalid_image"}},415);
  const scan=await scanUpload(c.env,new Uint8Array(bytes),{source:"avatar",scope:userId,mimeType:type,actorId:userId});
  if(scan.status!=="clean")return antivirusFailure(c,scan);
  const key = avatarObjectKey(userId);
  await putScannedObject(c.env,"MEDIA",key,new Uint8Array(bytes), {
    httpMetadata: { contentType: type, cacheControl: "private, no-store" },
    customMetadata: { userId, kind: "avatar" },
  },scan);
  const avatarUrl = `/api/profile/avatar/${userId}?v=${now()}`;
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?").bind(avatarUrl, now(), userId),
    c.env.DB.prepare("UPDATE profiles SET avatar_url = ?, updated_at = ? WHERE id = ?").bind(avatarUrl, now(), userId),
  ]);
  return c.json({ avatar_url: avatarUrl });
});

app.get("/api/profile/avatar/:userId", async (c) => {
  const object = await getScannedObject(c.env,"MEDIA",avatarObjectKey(c.req.param("userId")));
  if (!object) return c.body(null, 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("content-length", String(object.size));
  headers.set("x-content-type-options", "nosniff");
  headers.set("cache-control", "private, no-store");
  return new Response(object.body, { headers });
});

const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  if (!domain) return "";
  return `${name.slice(0, 2)}${"*".repeat(Math.max(1, name.length - 2))}@${domain}`;
};

const CODEX_OPERATOR_EMAIL = STAFF_OPERATIONAL_EMAIL;
const CODEX_OPERATOR_USERNAME = "codex-agent";
const CODEX_OPERATOR_CAPABILITIES = [
  "leads.read", "leads.create", "leads.write", "leads.activity.create", "leads.reminder.manage",
  "ai_projects.read", "ai_content.create", "social.source.propose", "social.lead_handoff",
] as const;

// ─── Business CRUD (exemplu: clients) ───────────────────────────────────
app.get("/api/clients", requireAuth, requireRole("staff", "admin"), async (c) => {
  const narrow=!!await managedStaff(c.env.DB,c.get("userId"))&&!await hasCapability(c.env.DB,c.get("userId"),"clients.read");
  const all=await hasCapability(c.env.DB,c.get("userId"),"projects.all");
  const scope=narrow&&!all?"WHERE EXISTS(SELECT 1 FROM client_account_access ca WHERE ca.client_id=clients.id AND ca.user_id=?) OR EXISTS(SELECT 1 FROM client_organizations co JOIN organization_memberships om ON om.organization_id=co.organization_id WHERE co.client_id=clients.id AND om.user_id=? AND om.status='active')":"";
  const {results}=await c.env.DB.prepare(`SELECT id,company_name,${narrow?"NULL contact_name,NULL email,NULL phone":"contact_name,email,phone"},status,created_at FROM clients ${scope} ORDER BY created_at DESC LIMIT 200`).bind(...(scope?[c.get("userId"),c.get("userId")]:[])).all();
  return c.json({ data: results });
});

app.get("/api/admin/users", requireAuth, requireRole("staff", "admin"), async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT u.id,u.email,u.username,u.display_name,u.avatar_url,u.email_verified,u.must_change_password,u.disabled_at,u.last_login_at,u.created_at,
            p.phone,p.entity_type,p.company_name,p.cui,p.pseudonym,p.staff_role,
            GROUP_CONCAT(DISTINCT r.role) AS roles,
            COUNT(DISTINCT CASE WHEN s.revoked_at IS NULL AND s.expires_at > ? THEN s.id END) AS active_sessions
       FROM users u
       LEFT JOIN profiles p ON p.id=u.id
       LEFT JOIN user_roles r ON r.user_id=u.id
       LEFT JOIN sessions s ON s.user_id=u.id
      GROUP BY u.id
      ORDER BY COALESCE(p.display_name,u.display_name,u.email) COLLATE NOCASE`,
  ).bind(now()).all<Record<string, unknown>>();
  if ((await rolesFor(c.env.DB, c.get("userId"))).includes("admin")) return c.json({ data: results });
  // Staff-ul vede doar ce îi trebuie pentru alocare; fără date personale complete.
  const projectOptions=await hasCapability(c.env.DB,c.get("userId"),"projects.create");
  const restrictedDirectory=await managedStaff(c.env.DB,c.get("userId"))&&!await hasCapability(c.env.DB,c.get("userId"),"clients.read")&&!projectOptions;
  const masked = results.filter(r=>!restrictedDirectory||/(^|,)(staff|admin)(,|$)/.test(String(r.roles||""))).map((r) => ({
    id: r.id,
    display_name: r.display_name ?? r.pseudonym ?? null,
    avatar_url: r.avatar_url,
    company_name: r.company_name,
    staff_role: r.staff_role,
    roles: r.roles,
    email: maskEmail(String(r.email ?? "")),
  }));
  return c.json({ data: masked });
});

app.post("/api/admin/users", requireAuth, requireSuperAdmin, async (c) => {
  const actorUserId = c.get("userId");
  const body = await c.req.json().catch(() => ({})) as {
    email?: string; username?: string; displayName?: string; temporaryPassword?: string; accessLevel?: string; staffAssignment?: unknown;
  };
  const email = String(body.email || "").trim().toLowerCase();
  const username = normalizeUsername(body.username);
  const displayName = String(body.displayName || "").trim().slice(0, 100);
  const temporaryPassword = String(body.temporaryPassword || "");
  const accessLevel = body.accessLevel;
  if (!/^\S+@\S+\.\S+$/.test(email) || !username || !displayName) {
    return c.json({ error: { code: "invalid_identity", message: "Emailul, username-ul și numele sunt obligatorii" } }, 400);
  }
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) {
    return c.json({ error: { code: "invalid_username", message: "Username-ul trebuie să aibă 3–40 caractere: litere mici, cifre, punct, minus sau underscore" } }, 400);
  }
  if (temporaryPassword.length < 10 || !/[A-Z]/.test(temporaryPassword) || !/[0-9]/.test(temporaryPassword)) {
    return c.json({ error: { code: "weak_temporary_password", message: "Parola temporară trebuie să aibă minimum 10 caractere, o literă mare și o cifră" } }, 400);
  }
  if (accessLevel !== "user" && accessLevel !== "staff" && accessLevel !== "admin") {
    return c.json({ error: { code: "invalid_access_level", message: "Nivelul de acces nu este valid" } }, 400);
  }
  let staffAssignment: StaffAssignmentInput | null = null;
  if (body.staffAssignment !== undefined) {
    const parsed=staffAssignmentSchema.safeParse(body.staffAssignment);
    if(!parsed.success || !parsed.data.rankId || parsed.data.revision!==0) return c.json({error:{code:"invalid_staff_assignment"}},400);
    staffAssignment=parsed.data;
    if(!await privilegedMfaSatisfied(c))return c.json({error:{code:"mfa_required"}},403);
    if(["platform_owner","superadmin"].includes(staffAssignment.rankId!)&&await platformRoleForUser(c.env.DB,actorUserId)!=="platform_owner")return c.json({error:{code:"platform_owner_required"}},403);
  }
  const creationKey=c.req.header("idempotency-key")||"";
  if(staffAssignment&&!/^[A-Za-z0-9_.:-]{16,128}$/.test(creationKey))return c.json({error:{code:"idempotency_key_required"}},400);
  const creationHash=staffAssignment?await sha256(await c.req.text()):null;
  if(staffAssignment){const old=await c.env.DB.prepare("SELECT request_hash,response_json FROM idempotency_keys WHERE scope=? AND idempotency_key=? AND expires_at>?").bind("staff-create:"+actorUserId,creationKey,now()).first<{request_hash:string;response_json:string}>();if(old)return old.request_hash===creationHash?c.json(JSON.parse(old.response_json),201):c.json({error:{code:"idempotency_key_reused"}},409);}
  if (await isReservedPlatformEmail(c.env.DB, email)) {
    return c.json({ error: { code: "platform_identity_requires_verification" } }, 403);
  }
  const existing = await c.env.DB.prepare(
    "SELECT id FROM users WHERE lower(email)=? OR lower(username)=? LIMIT 1",
  ).bind(email, username).first();
  if (existing) return c.json({ error: { code: "identity_taken", message: "Emailul sau username-ul este deja folosit" } }, 409);

  const userId = uuid();
  const timestamp = now();
  const selectedLevel=staffAssignment?(["platform_owner","superadmin"].includes(staffAssignment.rankId!)?"admin":"staff"):accessLevel;
  const roles: Role[] = selectedLevel === "user" ? ["user"] : ["user", selectedLevel as Role];
  let assignmentPlan:D1PreparedStatement[]=[];
  try{if(staffAssignment)assignmentPlan=await planStaffAssignment(c,{id:userId,email,email_verified:1},staffAssignment,true);}catch(cause){return c.json({error:{code:String(cause).replace("Error: staff_access_","")}},403);}
  const createdResponse={data:{id:userId,email,username,display_name:displayName,roles,must_change_password:1}};
  try { await c.env.DB.batch([
    ...(staffAssignment?[c.env.DB.prepare("INSERT INTO idempotency_keys(scope,idempotency_key,request_hash,response_status,response_json,created_at,expires_at) VALUES(?,?,?,201,?,?,?)").bind("staff-create:"+actorUserId,creationKey,creationHash,JSON.stringify(createdResponse),timestamp,timestamp+86400000)]:[]),
    ...await provisionAccountPlan(c.env.DB,{id:userId,email,username,displayName,temporaryPassword,roles,actorUserId,timestamp,requestId:c.get("requestId"),ipHash:await hashKey(clientIp(c.req.raw))}),
    ...assignmentPlan,
  ]);
  } catch (cause) {
    if (/UNIQUE constraint failed/.test(String(cause))) {
      if (staffAssignment) {
        const replay = await c.env.DB.prepare("SELECT request_hash,response_json FROM idempotency_keys WHERE scope=? AND idempotency_key=? AND expires_at>?").bind("staff-create:"+actorUserId,creationKey,now()).first<{request_hash:string;response_json:string}>();
        if (replay) return replay.request_hash === creationHash ? c.json(JSON.parse(replay.response_json),201) : c.json({error:{code:"idempotency_key_reused"}},409);
      }
      return c.json({error:{code:"identity_taken",message:"Emailul sau username-ul este deja folosit"}},409);
    }
    throw cause;
  }
  return c.json(createdResponse, 201);
});

app.get("/api/admin/agent-operators/codex", requireAuth, requireSuperAdmin, async (c) => {
  const account = await c.env.DB.prepare(
    `SELECT id,email,username,display_name,must_change_password,disabled_at,updated_at
       FROM users WHERE lower(email)=? LIMIT 1`,
  ).bind(CODEX_OPERATOR_EMAIL).first<Record<string, unknown>>();
  if (!account) return c.json({ data: { exists: false, synchronized: false } });
  const [roles, capabilities, bindings, routes] = await Promise.all([
    c.env.DB.prepare("SELECT role FROM user_roles WHERE user_id=? ORDER BY role").bind(account.id).all(),
    c.env.DB.prepare(
      `SELECT capability,revoked_at,expires_at,reason FROM user_capabilities
        WHERE user_id=? ORDER BY capability`,
    ).bind(account.id).all(),
    c.env.DB.prepare(
      `SELECT project_id,agent_slug,operator_role,status,permissions_json,synced_at
         FROM agent_operator_bindings WHERE user_id=? ORDER BY agent_slug`,
    ).bind(account.id).all(),
    c.env.DB.prepare(
      `SELECT agent_slug,task_key,action_class,executor,requires_approval,max_daily_runs,limit_mode,status,notes
         FROM agent_execution_routes WHERE agent_slug IN ('leads','ai-prod-content')
        ORDER BY agent_slug,task_key`,
    ).all(),
  ]);
  const activeCapabilities = new Set(capabilities.results
    .filter((row) => row.revoked_at === null && (row.expires_at === null || Number(row.expires_at) > now()))
    .map((row) => String(row.capability)));
  const synchronized = account.disabled_at === null
    && roles.results.length === 1 && roles.results[0]?.role === "user"
    && activeCapabilities.size === CODEX_OPERATOR_CAPABILITIES.length
    && CODEX_OPERATOR_CAPABILITIES.every((capability) => activeCapabilities.has(capability))
    && bindings.results.length === 2
    && bindings.results.every((binding) => binding.status === "active"
      && binding.project_id === "aip_avyron_web"
      && ["leads", "ai-prod-content"].includes(String(binding.agent_slug)));
  return c.json({ data: { exists: true, synchronized, account, roles: roles.results, capabilities: capabilities.results, bindings: bindings.results, routes: routes.results } });
});

app.post("/api/admin/agent-operators/codex/synchronize", requireAuth, requireSuperAdmin, async (c) => {
  const body = await c.req.json().catch(() => ({})) as { temporaryPassword?: unknown };
  const temporaryPassword = typeof body.temporaryPassword === "string" ? body.temporaryPassword : "";
  let account = await c.env.DB.prepare(
    "SELECT id,email,disabled_at FROM users WHERE lower(email)=? LIMIT 1",
  ).bind(CODEX_OPERATOR_EMAIL).first<{ id: string; email: string; disabled_at: number | null }>();
  const accountCreated = !account;
  if (!account && (temporaryPassword.length < 10 || !/[A-Z]/.test(temporaryPassword) || !/[0-9]/.test(temporaryPassword))) {
    return c.json({ error: { code: "temporary_password_required", message: "Pentru contul nou este necesară o parolă temporară sigură" } }, 400);
  }
  if (temporaryPassword && (temporaryPassword.length < 10 || !/[A-Z]/.test(temporaryPassword) || !/[0-9]/.test(temporaryPassword))) {
    return c.json({ error: { code: "weak_temporary_password" } }, 400);
  }
  if (account && await c.env.DB.prepare(
    "SELECT 1 FROM platform_principals WHERE email=? COLLATE NOCASE AND status='active' LIMIT 1",
  ).bind(account.email).first()) {
    return c.json({ error: { code: "platform_principal_protected" } }, 409);
  }
  if (!account) {
    const usernameTaken = await c.env.DB.prepare("SELECT 1 FROM users WHERE lower(username)=? LIMIT 1")
      .bind(CODEX_OPERATOR_USERNAME).first();
    if (usernameTaken) return c.json({ error: { code: "identity_taken", field: "username" } }, 409);
    const userId = uuid();
    const timestamp = now();
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO users
          (id,email,username,password_hash,display_name,email_verified,must_change_password,created_at,updated_at)
         VALUES (?,?,?,?,?,1,1,?,?)`,
      ).bind(userId, CODEX_OPERATOR_EMAIL, CODEX_OPERATOR_USERNAME, await hashPassword(temporaryPassword), "Codex Agent", timestamp, timestamp),
      c.env.DB.prepare(
        `INSERT INTO profiles (id,display_name,entity_type,language,theme,staff_role,updated_at)
         VALUES (?,?,'individual','ro','system',NULL,?)`,
      ).bind(userId, "Codex Agent", timestamp),
    ]);
    account = { id: userId, email: CODEX_OPERATOR_EMAIL, disabled_at: null };
  }

  const usernameConflict = await c.env.DB.prepare(
    "SELECT 1 FROM users WHERE lower(username)=? AND id<>? LIMIT 1",
  ).bind(CODEX_OPERATOR_USERNAME, account.id).first();
  if (usernameConflict) return c.json({ error: { code: "identity_taken", field: "username" } }, 409);

  const timestamp = now();
  const statements = [
    c.env.DB.prepare("UPDATE users SET username=?,display_name='Codex Agent',disabled_at=NULL,updated_at=? WHERE id=?")
      .bind(CODEX_OPERATOR_USERNAME, timestamp, account.id),
    c.env.DB.prepare("DELETE FROM user_roles WHERE user_id=?").bind(account.id),
    c.env.DB.prepare("INSERT INTO user_roles(user_id,role) VALUES (?,'user')").bind(account.id),
    c.env.DB.prepare("DELETE FROM client_account_access WHERE user_id=?").bind(account.id),
    c.env.DB.prepare("DELETE FROM user_capabilities WHERE user_id=?").bind(account.id),
    c.env.DB.prepare("UPDATE ai_project_members SET status='revoked',updated_at=? WHERE user_id=? AND project_id<>'aip_avyron_web'")
      .bind(timestamp, account.id),
    c.env.DB.prepare(
      `INSERT INTO ai_project_members(project_id,user_id,role,status,granted_by,granted_at,updated_at)
       VALUES ('aip_avyron_web',?,'editor','active',?,?,?)
       ON CONFLICT(project_id,user_id) DO UPDATE SET role='editor',status='active',granted_by=excluded.granted_by,updated_at=excluded.updated_at`,
    ).bind(account.id, c.get("userId"), timestamp, timestamp),
    c.env.DB.prepare(
      `INSERT INTO agent_operator_bindings(user_id,project_id,agent_slug,operator_role,status,permissions_json,synced_at)
       VALUES (?,'aip_avyron_web','leads','lead_operator','active',?,?)
       ON CONFLICT(user_id,project_id,agent_slug) DO UPDATE SET operator_role=excluded.operator_role,status='active',permissions_json=excluded.permissions_json,synced_at=excluded.synced_at`,
    ).bind(account.id, JSON.stringify(["read_leads", "create_leads", "update_leads", "add_activities", "manage_reminders"]), timestamp),
    c.env.DB.prepare(
      `INSERT INTO agent_operator_bindings(user_id,project_id,agent_slug,operator_role,status,permissions_json,synced_at)
       VALUES (?,'aip_avyron_web','ai-prod-content','social_manager','active',?,?)
       ON CONFLICT(user_id,project_id,agent_slug) DO UPDATE SET operator_role=excluded.operator_role,status='active',permissions_json=excluded.permissions_json,synced_at=excluded.synced_at`,
    ).bind(account.id, JSON.stringify(["read_project", "create_drafts", "propose_sources", "handoff_lead", "manual_publish_after_approval"]), timestamp),
    ...CODEX_OPERATOR_CAPABILITIES.map((capability) => c.env.DB.prepare(
      `INSERT INTO user_capabilities(id,user_id,capability,organization_id,granted_by,reason,expires_at,revoked_at,created_at)
       VALUES (?,?,?,?,?,'agent_operator_profile:codex-v1',NULL,NULL,?)`,
    ).bind(`codex_cap_${capability.replaceAll(".", "_")}`, account.id, capability, null, c.get("userId"), timestamp)),
    c.env.DB.prepare(
      `INSERT INTO security_events
        (id,actor_user_id,actor_type,action,target_type,target_id,outcome,severity,request_id,metadata_json,created_at)
       VALUES (?,?,'user','admin.agent_operator_synchronized','user',?,'allowed','warning',?,?,?)`,
    ).bind(uuid(), c.get("userId"), account.id, c.get("requestId") || null, JSON.stringify({ email: CODEX_OPERATOR_EMAIL, agents: ["leads", "ai-prod-content"] }), timestamp),
  ];
  if (temporaryPassword) {
    statements.splice(1, 0,
      c.env.DB.prepare("UPDATE users SET password_hash=?,must_change_password=1,updated_at=? WHERE id=?")
        .bind(await hashPassword(temporaryPassword), timestamp, account.id),
      c.env.DB.prepare("UPDATE sessions SET revoked_at=?,revoked_reason='agent_operator_resync' WHERE user_id=? AND revoked_at IS NULL")
        .bind(timestamp, account.id),
    );
  }
  await c.env.DB.batch(statements);
  return c.json({ data: { id: account.id, email: CODEX_OPERATOR_EMAIL, username: CODEX_OPERATOR_USERNAME, synchronized: true, passwordRotated: Boolean(temporaryPassword) } }, accountCreated ? 201 : 200);
});

app.patch("/api/admin/users/:userId/status", requireAuth, requireSuperAdmin, async (c) => {
  const targetUserId = String(c.req.param("userId") || "");
  if(!await canManageStaffTarget(c.env.DB,c.get("userId"),targetUserId))return c.json({error:{code:"platform_owner_required"}},403);
  const body = await c.req.json().catch(() => ({})) as { enabled?: unknown };
  if (typeof body.enabled !== "boolean") return c.json({ error: { code: "invalid_status" } }, 400);
  if (targetUserId === c.get("userId") && !body.enabled) {
    return c.json({ error: { code: "cannot_disable_self", message: "Nu îți poți dezactiva propriul cont" } }, 409);
  }
  const target = await c.env.DB.prepare("SELECT id,email FROM users WHERE id=?").bind(targetUserId).first<{ id: string; email: string }>();
  if (!target) return c.json({ error: { code: "user_not_found" } }, 404);
  if (!body.enabled && await platformRoleForUser(c.env.DB, targetUserId)) {
    return c.json({ error: { code: "platform_principal_protected", message: "Identitatea platformei nu poate fi dezactivată" } }, 409);
  }
  const timestamp = now();
  const statements = [
    c.env.DB.prepare("UPDATE users SET disabled_at=?,updated_at=? WHERE id=?").bind(body.enabled ? null : timestamp, timestamp, targetUserId),
    c.env.DB.prepare(
      `INSERT INTO security_events
        (id,actor_user_id,actor_type,action,target_type,target_id,outcome,severity,request_id,ip_hash,metadata_json,created_at)
       VALUES (?,?,'user',?,'user',?,'allowed','warning',?,?,?,?)`,
    ).bind(uuid(), c.get("userId"), body.enabled ? "admin.user_enabled" : "admin.user_disabled", targetUserId, c.get("requestId") || null, await hashKey(clientIp(c.req.raw)), JSON.stringify({ email: target.email }), timestamp),
  ];
  if (!body.enabled) statements.splice(1, 0, c.env.DB.prepare(
    "UPDATE sessions SET revoked_at=?,revoked_reason='account_disabled' WHERE user_id=? AND revoked_at IS NULL",
  ).bind(timestamp, targetUserId));
  await c.env.DB.batch(statements);
  return c.json({ ok: true, enabled: body.enabled });
});

app.post("/api/admin/users/:userId/temporary-password", requireAuth, requireSuperAdmin, async (c) => {
  const targetUserId = String(c.req.param("userId") || "");
  if(!await canManageStaffTarget(c.env.DB,c.get("userId"),targetUserId))return c.json({error:{code:"platform_owner_required"}},403);
  const body = await c.req.json().catch(() => ({})) as { temporaryPassword?: string };
  const temporaryPassword = String(body.temporaryPassword || "");
  if (temporaryPassword.length < 10 || !/[A-Z]/.test(temporaryPassword) || !/[0-9]/.test(temporaryPassword)) {
    return c.json({ error: { code: "weak_temporary_password" } }, 400);
  }
  const target = await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND disabled_at IS NULL").bind(targetUserId).first();
  if (!target) return c.json({ error: { code: "user_not_found" } }, 404);
  const timestamp = now();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET password_hash=?,must_change_password=1,updated_at=? WHERE id=?")
      .bind(await hashPassword(temporaryPassword), timestamp, targetUserId),
    c.env.DB.prepare("UPDATE sessions SET revoked_at=?,revoked_reason='admin_password_reset' WHERE user_id=? AND revoked_at IS NULL")
      .bind(timestamp, targetUserId),
    c.env.DB.prepare(
      `INSERT INTO security_events
        (id,actor_user_id,actor_type,action,target_type,target_id,outcome,severity,request_id,ip_hash,metadata_json,created_at)
       VALUES (?,?,'user','admin.temporary_password_set','user',?,'allowed','warning',?,?, '{}',?)`,
    ).bind(uuid(), c.get("userId"), targetUserId, c.get("requestId") || null, await hashKey(clientIp(c.req.raw)), timestamp),
  ]);
  return c.json({ ok: true, must_change_password: true, sessions_revoked: true });
});

app.delete("/api/admin/users/:userId/sessions", requireAuth, requireSuperAdmin, async (c) => {
  const targetUserId = String(c.req.param("userId") || "");
  if(!await canManageStaffTarget(c.env.DB,c.get("userId"),targetUserId))return c.json({error:{code:"platform_owner_required"}},403);
  const timestamp = now();
  const result = await c.env.DB.prepare(
    "UPDATE sessions SET revoked_at=?,revoked_reason='admin_revoked' WHERE user_id=? AND revoked_at IS NULL",
  ).bind(timestamp, targetUserId).run();
  await recordSecurityEvent(c, c.get("userId"), "admin.user_sessions_revoked", "allowed", "warning");
  return c.json({ ok: true, revoked: result.meta.changes ?? 0 });
});

app.patch("/api/admin/users/:userId/roles", requireAuth, requireSuperAdmin, async (c) => {
  const actorUserId = c.get("userId");
  const rate = await checkRateLimit(c.env.DB, [{ key: `admin-roles:${actorUserId}:h`, limit: 30, windowSec: 3600 }]);
  if (!rate.ok) {
    await recordSecurityEvent(c, actorUserId, "admin.user_roles_rate_limited", "denied", "warning");
    return c.json({ error: { code: "rate_limited", message: "Prea multe modificări de acces. Încearcă mai târziu." } }, 429);
  }
  const targetUserId = String(c.req.param("userId") || "");
  if (!targetUserId) return c.json({ error: { code: "user_id_required", message: "Identificatorul contului lipsește" } }, 400);
  if(!await canManageStaffTarget(c.env.DB,c.get("userId"),targetUserId))return c.json({error:{code:"platform_owner_required"}},403);
  if(await managedStaff(c.env.DB,targetUserId))return c.json({error:{code:"use_staff_access_manager"}},409);
  const body = await c.req.json<{ accessLevel?: unknown }>().catch(() => null);
  const accessLevel = body?.accessLevel;
  if (accessLevel !== "user" && accessLevel !== "staff" && accessLevel !== "admin") {
    return c.json({ error: { code: "invalid_access_level", message: "Nivelul de acces nu este valid" } }, 400);
  }

  const idempotencyKey = (c.req.header("idempotency-key") || "").trim();
  if (!/^[A-Za-z0-9_.:-]{16,128}$/.test(idempotencyKey)) {
    return c.json({ error: { code: "idempotency_key_required", message: "Cheia de idempotency este obligatorie" } }, 400);
  }
  const scope = `admin.user_roles.update:${actorUserId}`;
  const requestHash = await sha256(JSON.stringify({ targetUserId, accessLevel }));
  const previous = await c.env.DB.prepare(
    "SELECT request_hash,response_status,response_json FROM idempotency_keys WHERE scope=? AND idempotency_key=? AND expires_at>?",
  ).bind(scope, idempotencyKey, now()).first<{ request_hash: string; response_status: number | null; response_json: string | null }>();
  if (previous) {
    if (previous.request_hash !== requestHash) {
      return c.json({ error: { code: "idempotency_key_reused", message: "Cheia a fost folosită pentru altă cerere" } }, 409);
    }
    return c.json(JSON.parse(previous.response_json || "{}"), (previous.response_status || 200) as 200);
  }

  const account = await c.env.DB.prepare(
    "SELECT id,email,email_verified,disabled_at FROM users WHERE id=?",
  ).bind(targetUserId).first<{ id: string; email: string; email_verified: number; disabled_at: number | null }>();
  if (!account) return c.json({ error: { code: "user_not_found", message: "Contul nu există" } }, 404);
  if (account.disabled_at !== null) {
    return c.json({ error: { code: "account_disabled", message: "Contul este dezactivat" } }, 409);
  }

  if (await isReservedPlatformEmail(c.env.DB, account.email)) {
    if (accessLevel !== "admin") return c.json({ error: { code: "platform_principal_protected" } }, 409);
    if (account.email_verified !== 1) return c.json({ error: { code: "verification_required" } }, 409);
    if ((await platformRoleForUser(c.env.DB, actorUserId)) !== "platform_owner") {
      return c.json({ error: { code: "platform_owner_required" } }, 403);
    }
  }

  const protectedPlatformRole = await platformRoleForUser(c.env.DB, targetUserId);
  if (protectedPlatformRole && accessLevel !== "admin") {
    return c.json({ error: { code: "platform_principal_protected", message: "Identitatea platformei nu poate fi retrogradată" } }, 409);
  }

  const before = await rolesFor(c.env.DB, targetUserId);
  const after: Role[] = accessLevel === "user" ? ["user"] : ["user", accessLevel as Role];
  const timestamp = now();
  const response = { ok: true as const, userId: targetUserId, roles: after };
  const metadata = JSON.stringify({ before, after });
  const ipHash = await hashKey(clientIp(c.req.raw));
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM user_roles WHERE user_id=?").bind(targetUserId),
    ...after.map((role) => c.env.DB.prepare("INSERT INTO user_roles (user_id,role) VALUES (?,?)").bind(targetUserId, role)),
    c.env.DB.prepare(
      `INSERT INTO security_events
        (id,actor_user_id,actor_type,action,target_type,target_id,outcome,severity,request_id,ip_hash,metadata_json,created_at)
       VALUES (?,?,'user','admin.user_roles_updated','user',?,'allowed','warning',?,?,?,?)`,
    ).bind(uuid(), actorUserId, targetUserId, c.get("requestId") || null, ipHash, metadata, timestamp),
    c.env.DB.prepare(
      `INSERT INTO idempotency_keys
        (scope,idempotency_key,request_hash,response_status,response_json,resource_type,resource_id,created_at,expires_at)
       VALUES (?,?,?,200,?,'user',?,?,?)`,
    ).bind(scope, idempotencyKey, requestHash, JSON.stringify(response), targetUserId, timestamp, timestamp + 86_400_000),
  ]);
  return c.json(response);
});

app.get("/api/admin/email-failures", requireAuth, requireSuperAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id,kind,entity_id,recipient,status,error,created_at
       FROM email_delivery_log
      WHERE status = 'failed'
      ORDER BY created_at DESC
      LIMIT 200`,
  ).all();
  return c.json({ data: results });
});

app.post("/api/clients", requireAuth, requireRole("staff", "admin"), async (c) => {
  const b = await c.req.json();
  if (!b.company_name || !b.email) return c.json({ error: { code: "invalid_input" } }, 400);
  const id = uuid();
  await c.env.DB.prepare(
    "INSERT INTO clients (id,company_name,contact_name,email,phone,status,created_at) VALUES (?,?,?,?,?,?,?)"
  ).bind(id, b.company_name, b.contact_name ?? null, b.email, b.phone ?? null, b.status ?? "active", now()).run();
  return c.json({ id }, 201);
});

// Măsurare first-party a pâlniei (public, fără date personale).
app.post("/api/analytics/event", async (c) => {
  const parsed = await readJsonBodyUpTo(c.req.raw, 2 * 1024);
  if (!parsed.ok) return c.json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400);
  const body = parsed.value && typeof parsed.value === "object" ? parsed.value as Record<string, unknown> : {};
  const ipKey = await hashKey(clientIp(c.req.raw));
  const rate = await checkRateLimit(c.env.DB, [{ key: `evt:${ipKey}:h`, limit: 240, windowSec: 3600 }]);
  if (!rate.ok) return c.json({ ok: false, error: "rate_limited" }, 429, { "Retry-After": String(rate.retryAfter || 60) });
  const result = await recordPageEvent(c.env.DB, {
    page: body.page,
    event: body.event,
    sessionId: body.sessionId,
    lang: body.lang,
    path: body.path,
    referrer: body.referrer,
  });
  return c.json(result, result.ok ? 202 : 400);
});

app.get("/api/admin/analytics/funnel", requireAuth, requireRole("staff", "admin"), async (c) => {
  const page = (c.req.query("page") || "blogpro").slice(0, 40);
  const days = Math.min(90, Math.max(1, Number.parseInt(c.req.query("days") || "30", 10) || 30));
  return c.json(await funnelSummary(c.env.DB, page, days));
});

app.get("/api/admin/leads/pipeline", requireAuth, requireRole("staff", "admin"), async (c) => {
  const product = (c.req.query("product") || "").slice(0, 60) || null;
  const days = Math.min(365, Math.max(1, Number.parseInt(c.req.query("days") || "90", 10) || 90));
  return c.json(await leadPipeline(c.env.DB, product, days));
});

app.get("/api/example-requests", requireAuth, requireRole("staff", "admin"), async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id,email,phone,source_slug,source_category,source_name,user_agent,status,delivery_status,created_at FROM example_requests ORDER BY created_at DESC LIMIT 500",
  ).all();
  return c.json({ data: results });
});

app.patch("/api/example-requests/:id", requireAuth, requireRole("staff", "admin"), async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const status = body && typeof body === "object" && "status" in body ? body.status : null;
  if (typeof status !== "string" || !["new", "contacted", "completed", "spam"].includes(status)) {
    return c.json({ error: { code: "invalid_status" } }, 400);
  }
  const result = await c.env.DB.prepare(
    "UPDATE example_requests SET status = ?, updated_at = ? WHERE id = ?",
  ).bind(status, now(), id).run();
  if (!result.meta.changes) return c.json({ error: { code: "not_found" } }, 404);
  await recordSecurityEvent(c, c.get("userId"), "example_request.status_updated", "allowed", "info", { requestId: id, status });
  return c.json({ ok: true, status });
});

// ─── Content (KV) ───────────────────────────────────────────────────────
app.get("/api/content/:key", requireAuth, requireRole("staff", "admin"), async (c) => {
  const key = contentConfigKey(c.req.param("key") || "");
  if (!key) return c.json({ error: { code: "invalid_content_key" } }, 400);
  const v = await c.env.KV.get(key, "json");
  return c.json({ data: v });
});
app.put("/api/content/:key", requireAuth, requireRole("admin"), async (c) => {
  const key = contentConfigKey(c.req.param("key") || "");
  if (!key) return c.json({ error: { code: "invalid_content_key" } }, 400);
  const value = await c.req.json().catch(() => undefined);
  if (value === undefined) return c.json({ error: { code: "invalid_json" } }, 400);
  if (jsonByteLength(value) > MAX_CONTENT_CONFIG_BYTES) return c.json({ error: { code: "content_too_large" } }, 413);
  await c.env.KV.put(key, JSON.stringify(value), {
    metadata: { schema: "content:v1", updatedAt: now(), updatedBy: c.get("userId") },
  });
  return c.json({ ok: true });
});

// ─── Platformă internă (proiecte + propuneri + linkuri + metadata) ──────
import { BLOG_SLUGS } from "../../../../src/data/blogSlugs";
import { serveCachedAsset } from "../../../../src/worker/assetCache";
import { servePrivateShell } from "../../../../src/worker/privateShell";
import { headersForTransformedBody,injectBlogHtml,mergeBlogLlms,mergeBlogSitemap } from "../../../../src/worker/blogHtml";
import { decide,isKnownSpaRoute,normalizePath } from "../../../../src/worker/router";
import { adminOperationsRouter } from "./adminOperations";
import { aiOsRouter } from "./aiOs";
import { aiProjectsRouter } from "./aiProjects";
import { skillsRouter } from "./skills";
import { consumeAsyncJobs, enqueueAsyncJobs, enqueueScheduledDrains } from "./asyncJobs";
import { billingRouter } from "./billing";
import { blogRouter,getBlogSitemapEntries,getPublishedBlogPost } from "./blog";
import {checkoutCreditsRouter} from "./checkoutCredits";
import {checkoutOffersRouter} from "./checkoutOffers";
import {checkoutReceiptRouter,sendCheckoutReceipts} from "./checkoutReceipt";
import {guestDigitalRouter,sendGuestMail} from "./guestDigital";
import { avyCreditsRouter } from "./avyCredits";
import { catalogCodesRouter } from "./catalogCodes";
import { contactRouter } from "./contact";
import { financeRouter } from "./finance";
import { leadsRouter } from "./leads";
import { futureLeadHasAssignment } from "./futureLeadPolicy";
import { futureLeadsRouter } from "./futureLeads";
import { leadsAgencyRouter } from "./leadsAgency";
import { logoOperationsRouter } from "./logoOperations";
import { studioIdeaRouter } from "./studioExampleIdea";
import { travelChaptersRouter } from "./travelChapters";
import { cleanupLogoSimulations, logoStudioRouter } from "./logoStudio";
import { mediaRouter } from "./media";
import { operationsOAuthRouter,operationsRouter } from "./operations";
import { organizationsRouter } from "./organizations";
import { dashboardRouter } from "./osDashboard";
import { produseRouter } from "./produse";
import { productSalesRouter } from "./productSales";
import { productionPartner } from "./fulfillment/partner";
import { physicalRouter } from "./fulfillment/router";
import { produseAdminRouter } from "./produseAdmin";
import { produseCheckoutRouter } from "./produseCheckoutV2";
import { produseShopRouter } from "./produseShop";
import { projectsRouter } from "./projects";
import { seedRouter } from "./seed";
import { surveyAdminRouter } from "./surveyAdmin";
import { systemDiagnosticsRouter } from "./systemDiagnostics";
import { cleanupLeadFollowUpDrafts } from "./leadFollowUps";
import { workspaceRouter } from "./workspace";
app.use("/api/projects/*", requireAuth);
app.use("/api/organizations/*", requireAuth);
app.use("/api/organization-invitations/*", requireAuth);
app.use("/api/proposals/*", requireAuth);
app.use("/api/links/*", requireAuth);
app.use("/api/metadata/*", requireAuth);
app.use("/api/media/*", requireAuth);
app.use("/api/commerce/*", requireAuth);
app.use("/api/logo-studio/generate", requireAuth);
app.use("/api/studio/example-idea", requireAuth);
app.use("/api/studio/travel/chapters", requireAuth);
app.use("/api/logo-studio/simulations", requireAuth);
app.use("/api/logo-studio/product-interest", requireAuth);
app.use("/api/logo-studio/admin/*", requireAuth, requirePrivilegedMfa);
app.use("/api/logo-studio/orders", async(c,next)=>c.req.header("authorization")?requireAuth(c,next):next());
app.use("/api/promotions/*", requireAuth);
app.use("/api/leads", requireAuth);
app.use("/api/leads/*", requireAuth);
app.use("/api/ai-projects", requireAuth);
app.use("/api/ai-projects/*", requireAuth);
app.use("/api/finance/*", requireAuth);
app.use("/api/engine/*", requireAuth);
app.use('/api/project-chat*',requireAuth);
app.route('/',projectChatRouter);
app.use("/api/os/*", requireAuth);
app.use("/api/surveys/*", async (c, next) => {
  if (!c.req.path.startsWith("/api/surveys/admin") && c.req.header("authorization")) {
    return requireAuth(c, next);
  }
  await next();
});
app.use("/api/surveys/admin/*", requireAuth);
app.use("/api/projects/*", requirePrivilegedMfa);
app.use("/api/media/*", requirePrivilegedMfa);
app.use("/api/organizations/*", requirePrivilegedMfa);
app.use("/api/organization-invitations/*", requirePrivilegedMfa);
app.use("/api/proposals/*", requirePrivilegedMfa);
app.use("/api/links/*", requirePrivilegedMfa);
app.use("/api/metadata/*", requirePrivilegedMfa);
app.use("/api/leads", requirePrivilegedMfa);
app.use("/api/leads/*", requirePrivilegedMfa);
app.use("/api/ai-projects", requirePrivilegedMfa);
app.use("/api/ai-projects/*", requirePrivilegedMfa);
app.use("/api/finance/*", requirePrivilegedMfa);
app.use("/api/engine/*", requirePrivilegedMfa);
app.use("/api/os/*", requirePrivilegedMfa);
app.use("/api/surveys/admin/*", requirePrivilegedMfa);
app.use("/api/admin/operations/*", requireAuth, requireRole("staff", "admin"));
app.use("/api/admin/system/*", requireAuth, requireSuperAdmin);
app.use("/api/admin/codex-work-items", requireAuth, requireSuperAdmin);
app.use("/api/admin/codex-work-items/*", requireAuth, requireSuperAdmin);
// Editorial mutations are authorized server-side. Public article reads and
// immutable R2 cover images remain accessible to crawlers and visitors.
app.use("/api/blog/staff/*", requireAuth, requireRole("staff", "admin"));
// AI OS: consola de administrare este rezervată super adminilor; scrierile sunt
// limitate suplimentar la contul owner în interiorul routerului.
app.use("/api/ai/admin/*", requireAuth, requireSuperAdmin);
app.use("/api/newsletter/admin", requireAuth, requireSuperAdmin);
app.use("/api/newsletter/admin/*", requireAuth, requireSuperAdmin);
app.route("/", aiOsRouter);
app.route("/", newsletterRouter);
app.use("/api/leads-agency*", requireAuth);
app.route("/", leadsAgencyRouter);
app.use("/api/future-leads*", requireAuth, requirePrivilegedMfa);
app.route("/", futureLeadsRouter);
app.route("/", leadsRouter);
app.route("/", aiProjectsRouter);
app.use("/api/skills*", async(c,next)=>{c.header("Cache-Control","private, no-store");c.header("X-Robots-Tag","noindex, nofollow");return requireAuth(c,next);});
app.route("/", skillsRouter);
app.use("/api/admin/service-pages/*", requireAuth);
app.use("/api/compliance/account/*", requireAuth);
app.use("/api/admin/compliance/*", requireAuth, requireSuperAdmin, requirePrivilegedMfa);
app.route("/", webmetryRouter(undefined,c=>{
  c.executionCtx.waitUntil(enqueueAsyncJobs(c.env,["webmetry_drain"]).catch(()=>console.error("webmetry_deferred")));
},{checkout:createWebmetryCheckout,notify:c=>c.executionCtx.waitUntil(drainNotices(c.env,deliverMail).catch(()=>console.error("webmetry_mail_deferred")))}));
app.route("/", complianceRouter);
app.route("/", servicePagesRouter);
app.use("/api/admin/example-carousels*", requireAuth);
app.use("/api/antivirus/*", requireAuth);
app.use("/api/antivirus", requireAuth);
app.route("/", antivirusRouter);
app.use("/api/collaborators*",requireAuth);
app.use("/api/collaborations*",requireAuth);
app.use("/api/my/collaborations",requireAuth);
app.route("/",collaboratorsRouter);
app.route("/", exampleCarouselsRouter);
app.route("/",guestDigitalRouter);
app.route("/",checkoutReceiptRouter);
app.route("/",checkoutOffersRouter);
app.route("/",checkoutCreditsRouter);
app.route("/", avyCreditsRouter);
app.route("/", catalogCodesRouter);
app.use("/api/documents", requireAuth);
app.use("/api/notifications", async(c,next)=>{c.header("Cache-Control","private, no-store");c.header("X-Robots-Tag","noindex, nofollow");return requireAuth(c,next);});
app.use("/api/notifications/*", async (c,next) => {
  if(c.req.path === "/api/notifications/config") return next();
  c.header("Cache-Control","private, no-store"); c.header("X-Robots-Tag","noindex, nofollow");
  return requireAuth(c,next);
});
app.route("/", notificationsRouter);

app.use("/api/documents/*", requireAuth);
app.route("/", documentCenterRouter);
app.route("/", surveyPublic);
app.route("/", surveyAdminRouter);
app.use("/api/admin/client-subscriptions*", requireAuth);
app.use("/api/internal/subscriptions*", requireAuth);
app.route("/", subscriptionOperationsRouter);
app.route("/", adminOperationsRouter);
app.route("/", financeRouter);
app.route("/", operationsOAuthRouter);
app.use("/api/staff-access*", requireAuth, requirePrivilegedMfa);
app.route("/",staffAccessRouter);
app.use("/api/workspace/*", requireAuth, requirePrivilegedMfa);
app.route("/", workspaceRouter);
app.use("/api/operations/*", requireAuth, requirePrivilegedMfa);
app.route("/", operationsRouter);
app.route("/", dashboardRouter);
app.route("/", systemDiagnosticsRouter);
app.use("/api/visual-assets*",requireAuth);
app.route("/",visualAssetsRouter);
app.route("/", engineRouter);
app.route("/", organizationsRouter);
app.route("/", projectsRouter);
app.route("/", mediaRouter);
app.route("/", blogRouter);
app.route("/", domainRouter);
app.route("/", securityReportsRouter);
app.route("/", promotionsRouter);
// Formularul public (fără auth)
app.route("/", contactRouter);
app.route("/", studioIdeaRouter);
app.route("/", travelChaptersRouter);
app.route("/", logoStudioRouter);
app.route("/", logoOperationsRouter);
app.route("/", produseRouter);
// Magazinul cere cont; webhook-ul Stripe rămâne public, semnat criptografic.
app.use("/api/produse/account/*", requireAuth);
app.use("/api/produse/admin/*", requireAuth);
app.use("/api/produse/admin/*", requirePrivilegedMfa);
// Billing account routes are private. Only the two cryptographically signed
// webhook endpoints remain public; the admin status also requires role + MFA.
app.use("/api/website-subscriptions/internal/*", requireAuth);
app.use("/api/website-subscriptions/account/*", requireAuth);
app.use("/api/billing/config", requireAuth);
app.use("/api/billing/checkout", requireAuth);
app.use("/api/billing/account", requireAuth);
app.use("/api/billing/profile", requireAuth);
app.use("/api/billing/payment-methods", requireAuth);
app.use("/api/billing/payment-methods/*", requireAuth);
app.use("/api/billing/portal", requireAuth);
app.use("/api/billing/recurring", requireAuth);
app.use("/api/billing/recurring/*", requireAuth);
app.use("/api/billing/subscriptions/*", requireAuth);
app.use("/api/billing/admin/*", requireAuth, requireRole("staff", "admin"), requirePrivilegedMfa);
app.route("/", produseShopRouter);
app.route("/", produseCheckoutRouter);
app.route("/", produseAdminRouter);
app.route("/", physicalRouter);
app.route("/", productionPartner);
app.route("/", productSalesRouter);
app.use("/api/billing/webhooks/stripe",async(c,next)=>{
  await next();
  if(c.res.ok&&c.env.WEBMETRY_EMAIL_TEST==="true")c.executionCtx.waitUntil(drainNotices(c.env,deliverMail).catch(()=>console.error("webmetry_mail_deferred")));
});
app.route("/", billingRouter);
app.route("/", websiteSubscriptionsRouter);
// Importul administrativ are propria gardă constant-time X-Seed-Token.
app.use("/api/admin/import-users", requireAuth, requireSuperAdmin);
app.route("/", seedRouter);

async function publicBlogPage(c: Context<AppBindings>, language: "ro" | "en", requestedSlug?: string) {
  const requestUrl = new URL(c.req.url);
  const canonicalPath = normalizePath(requestUrl.pathname);
  if (canonicalPath !== requestUrl.pathname) return c.redirect(`${canonicalPath}${requestUrl.search}`, 301);
  const slug = requestedSlug || c.req.param("slug") || "";
  let post: Awaited<ReturnType<typeof getPublishedBlogPost>> = null;
  try {
    post = await getPublishedBlogPost(c.env.DB, language, slug);
  } catch (error) {
    // Source-controlled articles remain available while a newly provisioned
    // environment is waiting for its append-only D1 migration.
    if (!(BLOG_SLUGS as readonly string[]).includes(slug)) throw error;
    console.error(JSON.stringify({ event: "blog_database_unavailable", slug, error: String(error) }));
  }
  if (!post) {
    // Source-controlled articles are already prerendered. Unknown slugs must
    // return a hard 404 instead of Cloudflare's SPA asset fallback.
    if ((BLOG_SLUGS as readonly string[]).includes(slug)) return c.env.ASSETS.fetch(c.req.raw);
    const notFound = await c.env.ASSETS.fetch(new Request(new URL("/404.html", c.req.url)));
    const headers = new Headers(notFound.headers);
    headers.set("content-type", "text/html; charset=utf-8");
    headers.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(notFound.body, { status: 404, headers });
  }
  const shell = await c.env.ASSETS.fetch(new Request(new URL("/_shell.html", c.req.url)));
  if (!shell.ok) return c.text("Site shell unavailable", 503, { "X-Robots-Tag": "noindex, nofollow" });
  const headers = headersForTransformedBody(shell.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "public, max-age=60, s-maxage=300, stale-while-revalidate=86400");
  headers.set("Vary", "Accept-Encoding");
  const html = injectBlogHtml(await shell.text(), post);
  return new Response(c.req.method === "HEAD" ? null : html, { status: 200, headers });
}

app.get("/blog/:slug", (c) => publicBlogPage(c, "ro"));
app.get("/en/blog/:slug", (c) => publicBlogPage(c, "en"));
app.get("/sitemap.xml", async (c) => {
  const asset = await c.env.ASSETS.fetch(c.req.raw);
  if (!asset.ok) return asset;
  let entries: Awaited<ReturnType<typeof getBlogSitemapEntries>> = [];
  try {
    entries = await getBlogSitemapEntries(c.env.DB);
  } catch (error) {
    console.error(JSON.stringify({ event: "blog_sitemap_database_unavailable", error: String(error) }));
  }
  const headers = headersForTransformedBody(asset.headers);
  headers.set("content-type", "application/xml; charset=utf-8");
  headers.set("cache-control", "public, max-age=300, s-maxage=900, stale-while-revalidate=86400");
  const xml = mergeBlogSitemap(await asset.text(), entries);
  return new Response(c.req.method === "HEAD" ? null : xml, { status: 200, headers });
});

app.get("/llms.txt", async (c) => {
  const asset = await c.env.ASSETS.fetch(c.req.raw);
  if (!asset.ok) return asset;
  let entries: Awaited<ReturnType<typeof getBlogSitemapEntries>> = [];
  try {
    entries = await getBlogSitemapEntries(c.env.DB);
  } catch (error) {
    console.error(JSON.stringify({ event: "blog_llms_database_unavailable", error: String(error) }));
  }
  const headers = headersForTransformedBody(asset.headers);
  headers.set("content-type", "text/plain; charset=utf-8");
  headers.set("cache-control", "public, max-age=300, s-maxage=900, stale-while-revalidate=86400");
  headers.set("X-Robots-Tag", "noindex");
  return new Response(c.req.method === "HEAD" ? null : mergeBlogLlms(await asset.text(), entries), { status: 200, headers });
});

// `app.avyron.ro` is the dedicated entry point for AVYRON OS. The complete
// hostname stays on the same Worker so /api remains same-origin and no second
// deployment or database boundary is introduced.
app.get("/", async (c, next) => {
  const hostname = new URL(c.req.url).hostname.toLowerCase();
  const admin = boundaryPolicy(c.env);
  if (admin.configured && hostname === admin.hostname) {
    c.header("Cache-Control", "private, no-store");
    c.header("X-Robots-Tag", "noindex, nofollow");
    return c.redirect("/intern", 302);
  }
  if (hostname !== "app.avyron.ro") return next();
  c.header("X-Robots-Tag", "noindex, nofollow");
  c.header("Cache-Control", "private, no-store");
  return c.redirect("https://app.avyron.ro/profil", 302);
});

async function siteFile(c: Context<AppBindings>, file: string, status: number, noindex: boolean) {
  const method = c.req.method === "HEAD" ? "HEAD" : "GET";
  const response = await c.env.ASSETS.fetch(new Request(new URL(file, c.req.url), { method }));
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  if (noindex) headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, { status, headers });
}

// With run_worker_first=true and asset fallback disabled, the API Worker also
// owns redirects, hard error statuses and private-route indexing semantics.
// This keeps the direct Worker preview identical to the standalone site Worker.
app.all("*", async (c) => {
  const url = new URL(c.req.url);
  if (isApiHostname(url.hostname)) {
    return c.json({
      error: {
        code: "not_found",
        message: "Ruta API nu există",
        requestId: c.get("requestId") || c.req.header("cf-ray") || crypto.randomUUID(),
      },
    }, 404);
  }
  const decision = decide(url);
  if (decision.kind === "api") return c.json({ error: { code: "not_found", message: "Ruta nu există" } }, 404);
  if (c.req.method !== "GET" && c.req.method !== "HEAD") return c.json({ error: { code: "method_not_allowed" } }, 405);

  if (decision.kind === "redirect") return c.redirect(new URL(decision.location, url.origin).toString(), decision.status);
  if (decision.kind === "asset") return serveCachedAsset(c.env.ASSETS, c.req.raw);
  if (decision.kind === "static") return siteFile(c, decision.file, decision.status, decision.noindex);
  if (decision.kind === "blog") return publicBlogPage(c, decision.language, decision.slug);

  const path = normalizePath(url.pathname);
  if (url.searchParams.has("servicePreview") || isKnownSpaRoute(path)) {
    return servePrivateShell(c.env, url, c.req.method);
  }
  const asset = await c.env.ASSETS.fetch(c.req.raw);
  if (asset.status === 404) {
    return siteFile(c, "/404.html", 404, true);
  }
  if (!decision.robots) return rewriteExampleCarousels(asset, url, key => publishedCarousel(c.env.DB, key));
  const headers = new Headers(asset.headers);
  headers.set("X-Robots-Tag", decision.robots);
  if (decision.robots === "noindex, nofollow") {
    headers.set("Cache-Control", "private, no-store");
    headers.set("Pragma", "no-cache");
  }
  return new Response(asset.body, { status: asset.status, headers });
});

app.onError((error, c) => {
  const knownConstraint=/website_(?:client_approval_required|change_review_required|change_quota_exceeded|beneficiary_immutable|accepted_plan_immutable)/.exec(error.message)?.[0];
  if(knownConstraint)return c.json({error:{code:knownConstraint,message:"Operațiunea necesită verificarea aprobării sau a limitei perioadei active."}},409);

  const requestId = c.get("requestId") || c.req.header("cf-ray") || crypto.randomUUID();
  console.error(JSON.stringify({ event: "unhandled_error", requestId, path: c.req.path, method: c.req.method, error: error.name }));
  return c.json({ error: { code: "internal_error", message: "A apărut o eroare internă", requestId } }, 500);
});

async function cleanupExpiredData(env: AppBindings["Bindings"]) {
  const timestamp = now();
  const timestampSeconds = Math.floor(timestamp / 1000);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM rate_limit_counters WHERE expires_at < ?").bind(timestampSeconds),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(timestamp),
    env.DB.prepare("DELETE FROM password_resets WHERE expires_at < ? AND (used_at IS NULL OR used_at < ?)").bind(timestamp, timestamp - 24 * 60 * 60 * 1000),
    env.DB.prepare("DELETE FROM email_verifications WHERE expires_at < ? AND (used_at IS NULL OR used_at < ?)").bind(timestamp, timestamp - 24 * 60 * 60 * 1000),
    env.DB.prepare("UPDATE newsletter_subscribers SET confirmation_token_hash = NULL, confirmation_expires_at = NULL, updated_at = ? WHERE status = 'pending' AND confirmation_expires_at < ?")
      .bind(timestamp, timestamp),
  ]);
  await cleanupLeadFollowUpDrafts(env, timestamp);
}

export default {
  fetch: async (request, env, ctx) => applicationHostResponse(request, await app.fetch(normalizeVersionedApiRequest(request), env, ctx), env),
  queue: (batch, env, ctx) => {
    ctx.waitUntil(consumeAsyncJobs(batch, env));
  },
  scheduled: (controller, env, ctx) => {
    if (controller.cron === "0,15,30,45 * * * *") {
      ctx.waitUntil(sendCheckoutReceipts(env).catch(()=>console.error("checkout_receipts_deferred")));
      ctx.waitUntil(sendGuestMail(env).catch(()=>console.error("guest_delivery_retry_failed")));
      ctx.waitUntil((async()=>{if(await nativeBillingDue(env))await enqueueAsyncJobs(env,["billing_reconcile"]);})().catch(()=>console.error(JSON.stringify({event:"billing_schedule_unavailable",code:"reconciliation_unavailable"}))));
      ctx.waitUntil(maintainMalwareScans(env).catch(() => console.error(JSON.stringify({event:"antivirus_poll_failed",code:"maintenance_unavailable"}))));
      ctx.waitUntil(enqueueScheduledDrains(env));
      ctx.waitUntil(drainNotices(env,deliverMail).catch(()=>console.error("webmetry_mail_deferred")));
      const probe=isolatedTransport(env);
      if(probe)ctx.waitUntil(drain(env.DB,probe).catch(()=>console.error("webmetry_deferred")));
      ctx.waitUntil((async()=>{
        const pending=await env.DB.prepare("SELECT 1 FROM avy_skill_runs WHERE status='queued' OR (status='preparing' AND started_at<?) LIMIT 1").bind(Date.now()-15*60_000).first();
        if(pending)await enqueueAsyncJobs(env,["skills_drain"]);
      })().catch(()=>console.error(JSON.stringify({event:"skills_schedule_unavailable",code:"maintenance_unavailable"}))));
      if (new Date(controller.scheduledTime).getUTCMinutes() === 0) {
        ctx.waitUntil(cleanupLogoSimulations(env.DB).catch(()=>console.error(JSON.stringify({event:"logo_metadata_cleanup_failed"}))));
        ctx.waitUntil(cleanupAvyronEditorialContent(env).catch((error) => {
          console.error(JSON.stringify({ event: "ai_editorial_cleanup_failed", error: String(error) }));
          throw error;
        }));
      }
      return;
    }
    if (controller.cron === EXCHANGE_RATE_REFRESH_CRON) {
      ctx.waitUntil(enqueueAsyncJobs(env, ["exchange_rate_refresh"]).catch((error) => {
        console.error(JSON.stringify({ event: "exchange_rate_refresh_failed", error: String(error) }));
        throw error;
      }));
      return;
    }
    ctx.waitUntil(Promise.all([
      env.DB.prepare("DELETE FROM studio_physical_rehearsals WHERE expires_at<=?").bind(Date.now()).run().catch(error=>{
        if (!/no such table: studio_physical_rehearsals/.test(String(error))) throw error;
      }),
      env.DB.prepare("DELETE FROM webmetry_runs WHERE owner IS NULL AND created<=? AND (state!='running' OR due<=?) AND NOT EXISTS(SELECT 1 FROM webmetry_orders WHERE run=webmetry_runs.id)").bind(Date.now()-86400_000,Date.now()).run().catch(error=>{if(!/no such table: webmetry_/.test(String(error)))throw error;}),
      env.DB.prepare("DELETE FROM compliance_reports WHERE owner IS NULL AND order_id IS NULL AND created_at<=?").bind(Date.now()-86400_000).run(),
      cleanupExpiredData(env),
      cleanupDocumentExports(env).catch(error=>{if(!/no such table: document_(files|shares)/.test(String(error)))throw error;}),
      runDueEngineDiscovery(env),
      enqueueAsyncJobs(env, ["billing_reconcile"]),
      enqueueAsyncJobs(env, ["survey_cleanup"]),
    ]).then(() => undefined).catch((error) => {
      console.error(JSON.stringify({ event: "maintenance_job_failed", error: String(error) }));
      throw error;
    }));
  },
} satisfies ExportedHandler<AppBindings["Bindings"]>;
