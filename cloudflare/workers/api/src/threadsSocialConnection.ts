import { openCredential, sealCredential } from "./integrationAdapters";
import { metaProject } from "./metaSocialConnection";
import { sha256 } from "./security";
import { ThreadsError, threadsRequest } from "./threadsSocialDelivery";
import type { Env } from "./types";

export const threadsSourceId = "threads_direct_avyron_web";
const scopes = ["threads_basic", "threads_content_publish"];
const day = 86400000;
type Grant = {
  app_id: string;
  account_id: string;
  label: string;
  secret_reference: string;
  expires_at: number;
  verified_at: number;
  linked: number;
};
export function threadsPublishingConfigured(env: Env) {
  return (
    /^\d{1,32}$/.test(env.THREADS_APP_ID ?? "") &&
    /^\d{1,32}$/.test(env.THREADS_ACCOUNT_ID ?? "") &&
    !!env.THREADS_APP_SECRET &&
    env.MFA_ENCRYPTION_KEY?.length >= 32
  );
}
const callback = (env: Env) =>
  "https://" +
  (env.ADMIN_HOSTNAME || "app.avyron.ro") +
  "/intern/ai-projects/avyron-web";
async function grant(env: Env) {
  return env.DB.prepare(
    `SELECT g.*, EXISTS(SELECT 1 FROM ai_project_channels c JOIN source_connections s ON s.id=c.connection_id
    WHERE c.project_id=g.project_id AND c.provider='threads' AND c.connection_id=?
    AND c.connection_status='connected' AND s.status='active' AND s.external_account_id=g.account_id
    AND c.external_account_id=g.account_id AND s.secret_reference=g.secret_reference) linked
    FROM threads_social_grants g WHERE g.project_id=?`,
  )
    .bind(threadsSourceId, metaProject)
    .first<Grant>();
}
const matches = (env: Env, g: Grant) =>
  threadsPublishingConfigured(env) &&
  g.app_id === env.THREADS_APP_ID &&
  g.account_id === env.THREADS_ACCOUNT_ID;
export async function threadsConnectionSummary(env: Env, canConnect: boolean) {
  const g = await grant(env);
  return {
    configured: threadsPublishingConfigured(env),
    canConnect,
    channel: "threads" as const,
    ready: !!g && matches(env, g) && !!g.linked && g.expires_at > Date.now(),
    accountId: g?.account_id ?? null,
    label: g?.label ?? null,
    verifiedAt: g?.verified_at ?? null,
    expiresAt: g?.expires_at ?? null,
  };
}
export async function beginThreadsConnection(
  env: Env,
  user: string,
  session: string,
) {
  if (!threadsPublishingConfigured(env))
    throw new ThreadsError("threads_not_configured");
  const state = "threads." + crypto.randomUUID();
  await env.DB.prepare(
    "INSERT OR REPLACE INTO threads_social_oauth_state VALUES(?,?,?,?,?)",
  )
    .bind(metaProject, await sha256(state), user, session, Date.now() + 600000)
    .run();
  const url = new URL("https://threads.com/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: env.THREADS_APP_ID!,
    scope: scopes.join(","),
    redirect_uri: callback(env),
    response_type: "code",
    state,
  }).toString();
  return { authorizationUrl: url.href };
}
async function inspect(env: Env, token: string) {
  const me = await threadsRequest<{ id: string; username: string }>("v1.0/me", {
    bearer: token,
    query: { fields: "id,username" },
  });
  if (me.id !== env.THREADS_ACCOUNT_ID || !me.username)
    throw new ThreadsError("threads_account_mismatch");
  const quota = await threadsRequest<{ data?: { quota_usage: number }[] }>(
    "v1.0/" + me.id + "/threads_publishing_limit",
    { bearer: token, query: { fields: "quota_usage" } },
  );
  if (!Number.isSafeInteger(quota.data?.[0]?.quota_usage))
    throw new ThreadsError("threads_permissions_required");
  return me;
}
type TokenResponse = { access_token?: string; expires_in?: number };
function expiresAt(token: TokenResponse) {
  if (
    !token.access_token ||
    !Number.isSafeInteger(token.expires_in) ||
    Number(token.expires_in) <= 0
  )
    throw new ThreadsError("threads_invalid_token");
  return Date.now() + Number(token.expires_in) * 1000;
}
async function saveToken(env: Env, token: string, expiry: number) {
  const reference = "secret:threads:" + crypto.randomUUID();
  await env.KV.put(
    reference,
    await sealCredential(token, env.MFA_ENCRYPTION_KEY, reference),
    { expiration: Math.ceil(expiry / 1000) },
  );
  return reference;
}
async function storedToken(env: Env, reference: string) {
  const sealed = await env.KV.get(reference);
  if (!sealed) throw new ThreadsError("threads_credential_unavailable");
  return openCredential(sealed, env.MFA_ENCRYPTION_KEY, reference);
}
export async function completeThreadsConnection(
  env: Env,
  user: string,
  session: string,
  state: string,
  code: string,
) {
  if (!threadsPublishingConfigured(env))
    throw new ThreadsError("threads_not_configured");
  if (
    typeof state !== "string" ||
    !/^threads\.[0-9a-f-]{36}$/.test(state) ||
    typeof code !== "string" ||
    !code ||
    code.length > 4096
  )
    throw new ThreadsError("threads_invalid_callback");
  const claim = "claim:" + crypto.randomUUID();
  const claimed = await env.DB.prepare(
    "UPDATE threads_social_oauth_state SET state_hash=? WHERE project_id=? AND user_id=? AND session_id=? AND state_hash=? AND expires_at>?",
  )
    .bind(claim, metaProject, user, session, await sha256(state), Date.now())
    .run();
  if (!claimed.meta.changes) throw new ThreadsError("threads_invalid_state");
  const short = await threadsRequest<TokenResponse>("oauth/access_token", {
    body: new URLSearchParams({
      client_id: env.THREADS_APP_ID!,
      client_secret: env.THREADS_APP_SECRET!,
      code,
      redirect_uri: callback(env),
      grant_type: "authorization_code",
    }),
  });
  if (!short.access_token) throw new ThreadsError("threads_invalid_token");
  const long = await threadsRequest<TokenResponse>("access_token", {
    bearer: short.access_token,
    query: {
      grant_type: "th_exchange_token",
      client_secret: env.THREADS_APP_SECRET!,
    },
  });
  const expiry = expiresAt(long);
  const me = await inspect(env, long.access_token!);
  const reference = await saveToken(env, long.access_token!, expiry),
    time = Date.now();
  const [prior, saved] = await env.DB.batch<{secret_reference:string}>([
    env.DB.prepare(
      "DELETE FROM threads_social_grants WHERE project_id=? AND EXISTS(SELECT 1 FROM threads_social_oauth_state WHERE project_id=? AND state_hash=? AND expires_at>?) RETURNING secret_reference",
    ).bind(metaProject, metaProject, claim, time),
    env.DB.prepare(
      `INSERT OR REPLACE INTO threads_social_grants(project_id,app_id,account_id,label,secret_reference,verified_at,expires_at)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM threads_social_oauth_state WHERE project_id=? AND state_hash=? AND expires_at>?)`,
    ).bind(
      metaProject,
      env.THREADS_APP_ID!,
      me.id,
      me.username,
      reference,
      time,
      expiry,
      metaProject,
      claim,
      time,
    ),
    env.DB.prepare(
      `INSERT INTO source_connections(id,organization_id,provider,purpose,account_label,status,scopes_json,secret_reference,external_account_id,last_validated_at,created_at,updated_at)
      SELECT ?,p.organization_id,'threads','publishing',g.label,'active',?,g.secret_reference,g.account_id,?,?,?
      FROM threads_social_grants g JOIN ai_projects p ON p.id=g.project_id WHERE p.id=? AND g.secret_reference=?
      ON CONFLICT(id) DO UPDATE SET account_label=excluded.account_label, status='active',secret_reference=excluded.secret_reference,external_account_id=excluded.external_account_id,last_validated_at=excluded.last_validated_at,updated_at=excluded.updated_at`,
    ).bind(
      threadsSourceId,
      JSON.stringify(scopes),
      time,
      time,
      time,
      metaProject,
      reference,
    ),
    env.DB.prepare(
      `UPDATE ai_project_channels SET connection_id=?,external_account_id=?,account_label=?,connection_status='connected',allowed_actions_json='["read","draft","publish"]',last_synced_at=?,updated_at=?
      WHERE project_id=? AND provider='threads' AND EXISTS (SELECT 1 FROM threads_social_grants WHERE project_id=? AND secret_reference=?)`,
    ).bind(
      threadsSourceId,
      me.id,
      me.username,
      time,
      time,
      metaProject,
      metaProject,
      reference,
    ),
    env.DB.prepare(
      "DELETE FROM threads_social_oauth_state WHERE project_id=? AND state_hash=?",
    ).bind(metaProject, claim),
  ]);
  if (!saved.meta.changes) {
    await env.KV.delete(reference);
    throw new ThreadsError("threads_invalid_state");
  }
  const old = prior.results[0]?.secret_reference;
  if (typeof old === "string") await env.KV.delete(old);
}
// The compare-and-swap prevents a concurrent refresh from overwriting or reviving a newer grant.
async function verifyGrant(env: Env, g: Grant) {
  if (!matches(env, g) || g.expires_at <= Date.now() || !g.linked)
    throw new ThreadsError("threads_reconnect_required");
  let token = await storedToken(env, g.secret_reference);
  let expiry = g.expires_at,
    reference = g.secret_reference;
  try {
    const refresh = expiry - Date.now() < 7 * day;
    if (refresh) {
      const refreshed = await threadsRequest<TokenResponse>(
        "refresh_access_token",
        { bearer: token, query: { grant_type: "th_refresh_token" } },
      );
      expiry = expiresAt(refreshed);
      token = refreshed.access_token!;
    }
    const me = await inspect(env, token),
      time = Date.now();
    if (refresh)
      reference = await saveToken(env, token, expiry);
    const [updated] = await env.DB.batch([
      env.DB.prepare(
        "UPDATE threads_social_grants SET secret_reference=?,expires_at=?,verified_at=?,label=? WHERE project_id=? AND secret_reference=? AND verified_at=?",
      ).bind(
        reference,
        expiry,
        time,
        me.username,
        metaProject,
        g.secret_reference,
        g.verified_at,
      ),
      env.DB.prepare(
        "UPDATE source_connections SET secret_reference=?,account_label=?,last_validated_at=?,updated_at=? WHERE id=? AND secret_reference=? AND changes()=1",
      ).bind(
        reference,
        me.username,
        time,
        time,
        threadsSourceId,
        g.secret_reference,
      ),
      env.DB.prepare(
        "UPDATE ai_project_channels SET account_label=?,last_synced_at=?,updated_at=? WHERE project_id=? AND connection_id=? AND changes()=1",
      ).bind(me.username, time, time, metaProject, threadsSourceId),
    ]);
    if (!updated.meta.changes) {
      if (reference !== g.secret_reference) await env.KV.delete(reference);
      throw new ThreadsError("threads_grant_changed");
    }
    if (reference !== g.secret_reference)
      await env.KV.delete(g.secret_reference);
  } catch (error) {
    if (
      error instanceof ThreadsError &&
      [
        "threads_access_denied",
        "threads_account_mismatch",
        "threads_permissions_required",
      ].includes(error.code)
    )
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE threads_social_grants SET expires_at=0 WHERE project_id=? AND secret_reference=? AND verified_at=?",
        ).bind(metaProject, g.secret_reference, g.verified_at),
        env.DB.prepare(
          "UPDATE source_connections SET status='error',updated_at=? WHERE id=? AND secret_reference=? AND changes()=1",
        ).bind(Date.now(), threadsSourceId, g.secret_reference),
        env.DB.prepare(
          "UPDATE ai_project_channels SET connection_status='error',updated_at=? WHERE project_id=? AND connection_id=? AND changes()=1",
        ).bind(Date.now(), metaProject, threadsSourceId),
      ]);
    throw error;
  }
}
export async function verifyThreadsConnection(env: Env) {
  const g = await grant(env);
  if (!g) throw new ThreadsError("threads_reconnect_required");
  await verifyGrant(env, g);
}
export async function refreshThreadsIfDue(env: Env) {
  if (!threadsPublishingConfigured(env)) return;
  const g = await grant(env);
  if (
    g?.linked &&
    matches(env, g) &&
    g.expires_at > Date.now() &&
    g.expires_at - Date.now() < 7 * day
  )
    await verifyGrant(env, g);
}
export async function resolveThreadsPublishingAccount(
  env: Env,
  projectId: string,
) {
  if (projectId !== metaProject || !threadsPublishingConfigured(env))
    return null;
  let g = await grant(env);
  if (!g || !matches(env, g) || !g.linked || g.expires_at <= Date.now())
    return null;
  if (g.verified_at < Date.now() - 3600000) {
    await verifyGrant(env, g);
    g = await grant(env);
  }
  if (!g || !matches(env, g) || !g.linked || g.expires_at <= Date.now())
    return null;
  return {
    accountId: g.account_id,
    accessToken: await storedToken(env, g.secret_reference),
  };
}
export async function disconnectThreadsConnection(env: Env) {
  const time = Date.now();
  const results = await env.DB.batch<{secret_reference:string}>([
    env.DB.prepare(
      "DELETE FROM threads_social_oauth_state WHERE project_id=?",
    ).bind(metaProject),
    env.DB.prepare(
      "DELETE FROM threads_social_grants WHERE project_id=? RETURNING secret_reference",
    ).bind(metaProject),
    env.DB.prepare(
      "UPDATE source_connections SET status='revoked',secret_reference=NULL,updated_at=? WHERE id=?",
    ).bind(time, threadsSourceId),
    env.DB.prepare(
      `UPDATE ai_project_channels SET connection_status='disconnected',connection_id=NULL,account_label=NULL,external_account_id=NULL,allowed_actions_json='["read"]',updated_at=? WHERE project_id=? AND connection_id=?`,
    ).bind(time, metaProject, threadsSourceId),
    env.DB.prepare(
      "UPDATE meta_social_deliveries SET status='cancelled',error_code='threads_disconnected',updated_at=? WHERE project_id=? AND channel='threads' AND status IN ('queued','processing')",
    ).bind(time, metaProject),
  ]);
  const reference = results[1].results[0]?.secret_reference;
  if (typeof reference === "string") await env.KV.delete(reference);
}
