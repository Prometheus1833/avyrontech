import { openCredential, sealCredential } from "./integrationAdapters";
import { sha256 } from "./security";
import type { Env } from "./types";

export const metaProject = "aip_avyron_web";
const channels = ["facebook", "instagram"] as const;
type Channel = (typeof channels)[number];
const graphVersion = "v27.0";
const required = {
  facebook: ["pages_read_engagement", "pages_manage_posts"],
  instagram: [
    "pages_read_engagement",
    "instagram_basic",
    "instagram_content_publish",
  ],
};
const permissions = [
  ...new Set(["pages_show_list", ...required.facebook, ...required.instagram]),
];
const numericId = (id: unknown): id is string =>
  typeof id === "string" && /^\d{1,32}$/.test(id);
const sourceId = (channel: Channel) => "meta_direct_avyron_web_" + channel;
export const isMetaDirectSource = (id: string | null | undefined) =>
  channels.some((channel) => id === sourceId(channel));
const redirectUri = (env: Env) =>
  "https://" +
  (env.ADMIN_HOSTNAME || "app.avyron.ro") +
  "/intern/ai-projects/avyron-web";
export function metaPublishingConfigured(env: Env) {
  return (
    numericId(env.META_SOCIAL_APP_ID) &&
    !!env.META_SOCIAL_APP_SECRET &&
    numericId(env.META_SOCIAL_PAGE_ID) &&
    numericId(env.META_SOCIAL_INSTAGRAM_ID) &&
    env.MFA_ENCRYPTION_KEY?.length >= 32
  );
}

export class MetaConnectionError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
type Grant = {
  app_id: string;
  page_id: string;
  instagram_id: string;
  secret_reference: string;
  expires_at: number | null;
  verified_at: number;
};
type Page = {
  id?: string;
  name?: string;
  access_token?: string;
  tasks?: string[];
  instagram_business_account?: { id?: string; username?: string };
};
type TokenInfo = {
  app_id?: string;
  type?: string;
  profile_id?: string;
  is_valid?: boolean;
  scopes?: string[];
  expires_at?: number;
  data_access_expires_at?: number;
  granular_scopes?: { scope: string; target_ids?: string[] }[];
};
const currentGrant = (env: Env) =>
  env.DB.prepare("SELECT * FROM meta_social_grants WHERE project_id=?")
    .bind(metaProject)
    .first<Grant>();
const matchesConfig = (env: Env, g: Grant) =>
  metaPublishingConfigured(env) &&
  g.app_id === env.META_SOCIAL_APP_ID &&
  g.page_id === env.META_SOCIAL_PAGE_ID &&
  g.instagram_id === env.META_SOCIAL_INSTAGRAM_ID;
async function graph<T>(
  route: string,
  query: Record<string, string>,
  bearer?: string,
): Promise<T> {
  const url = new URL(
    "https://graph.facebook.com/" + graphVersion + "/" + route,
  );
  url.search = new URLSearchParams(query).toString();
  try {
    const res = await fetch(url, {
      headers: bearer ? { Authorization: "Bearer " + bearer } : {},
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: { code?: number };
      } | null;
      throw new MetaConnectionError(
        [10, 190, 200].includes(body?.error?.code ?? 0)
          ? "meta_access_denied"
          : "meta_provider_unavailable",
      );
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof MetaConnectionError) throw e;
    throw new MetaConnectionError("meta_provider_unavailable");
  }
}

export async function beginMetaConnection(
  env: Env,
  userId: string,
  sessionId: string,
) {
  if (!metaPublishingConfigured(env))
    throw new MetaConnectionError("meta_not_configured");
  const state = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT OR REPLACE INTO meta_social_oauth_state (project_id,state_hash,user_id,session_id,expires_at) VALUES (?,?,?,?,?)",
  )
    .bind(
      metaProject,
      await sha256(state),
      userId,
      sessionId,
      Date.now() + 600000,
    )
    .run();
  const url = new URL(
    "https://www.facebook.com/" + graphVersion + "/dialog/oauth",
  );
  url.search = new URLSearchParams({
    client_id: env.META_SOCIAL_APP_ID!,
    ...(env.META_SOCIAL_LOGIN_CONFIG_ID
      ? { config_id: env.META_SOCIAL_LOGIN_CONFIG_ID }
      : { scope: permissions.join(",") }),
    redirect_uri: redirectUri(env),
    response_type: "code",
    state,
  }).toString();
  return { authorizationUrl: url.href };
}

async function pageToken(env: Env, code: string) {
  const app = {
    client_id: env.META_SOCIAL_APP_ID!,
    client_secret: env.META_SOCIAL_APP_SECRET!,
  };
  const short = await graph<{ access_token?: string }>("oauth/access_token", {
    ...app,
    code,
    redirect_uri: redirectUri(env),
  });
  if (!short.access_token) throw new MetaConnectionError("meta_access_denied");
  const long = await graph<{ access_token?: string }>("oauth/access_token", {
    ...app,
    grant_type: "fb_exchange_token",
    fb_exchange_token: short.access_token,
  });
  if (!long.access_token) throw new MetaConnectionError("meta_access_denied");
  // Enumerate Pages with the user token. Never follow a provider-supplied URL
  // with credentials or default to the first Page returned.
  let after = "";
  const cursors = new Set<string>();
  for (;;) {
    const list = await graph<{
      data: Page[];
      paging?: { next?: string; cursors?: { after?: string } };
    }>(
      "me/accounts",
      {
        fields: "id,access_token,tasks",
        limit: "100",
        ...(after ? { after } : {}),
      },
      long.access_token,
    );
    const page = list.data?.find(
      (entry) => entry.id === env.META_SOCIAL_PAGE_ID,
    );
    if (page) {
      if (
        page.access_token &&
        page.tasks?.some((t) =>
          [
            "CREATE_CONTENT",
            "PROFILE_PLUS_CREATE_CONTENT",
            "MANAGE",
            "PROFILE_PLUS_FULL_CONTROL",
          ].includes(t),
        )
      )
        return page.access_token;
      break;
    }
    const next = list.paging?.next && list.paging.cursors?.after;
    if (!next || cursors.has(next)) break;
    cursors.add(next);
    after = next;
  }
  throw new MetaConnectionError("meta_page_access_required");
}

async function inspect(env: Env, token: string) {
  const { data } = await graph<{ data: TokenInfo }>(
    "debug_token",
    { input_token: token },
    env.META_SOCIAL_APP_ID + "|" + env.META_SOCIAL_APP_SECRET,
  );
  if (
    !data?.is_valid ||
    data.app_id !== env.META_SOCIAL_APP_ID ||
    data.type !== "PAGE" ||
    (data.profile_id && data.profile_id !== env.META_SOCIAL_PAGE_ID)
  )
    throw new MetaConnectionError("meta_access_denied");
  const expiry = [data.expires_at, data.data_access_expires_at].filter(
    (v): v is number => typeof v === "number" && v > 0,
  );
  const expiresAt = expiry.length ? Math.min(...expiry) * 1000 : null;
  if (expiresAt && expiresAt <= Date.now())
    throw new MetaConnectionError("meta_access_denied");
  const allows = (scope: string, targets: string[]) => {
    const ids = data.granular_scopes?.find(
      (s) => s.scope === scope,
    )?.target_ids;
    return (
      data.scopes?.includes(scope) &&
      (!ids?.length || ids.some((id) => targets.includes(id)))
    );
  };
  const page = await graph<Page>("me", { fields: "id,name" }, token);
  if (page.id !== env.META_SOCIAL_PAGE_ID)
    throw new MetaConnectionError("meta_account_mismatch");
  const igScopes = required.instagram.every((s) =>
    allows(s, [env.META_SOCIAL_PAGE_ID!, env.META_SOCIAL_INSTAGRAM_ID!]),
  );
  const ig = igScopes
    ? (
        await graph<Page>(
          "me",
          { fields: "instagram_business_account{id,username}" },
          token,
        )
      ).instagram_business_account
    : undefined;
  return {
    expiresAt,
    facebook: {
      id: page.id!,
      label: page.name || page.id!,
      ready: required.facebook.every((s) => allows(s, [page.id!])),
    },
    instagram: {
      id: env.META_SOCIAL_INSTAGRAM_ID!,
      label:
        ig?.id === env.META_SOCIAL_INSTAGRAM_ID
          ? ig?.username || env.META_SOCIAL_INSTAGRAM_ID!
          : env.META_SOCIAL_INSTAGRAM_ID!,
      ready: igScopes && ig?.id === env.META_SOCIAL_INSTAGRAM_ID,
    },
  };
}
type Evidence = Awaited<ReturnType<typeof inspect>>;

// Each registry update belongs to the same vault revision. A stale verification
// cannot overwrite a reconnect or revive a disconnected account.
function registryUpdates(
  env: Env,
  evidence: Evidence,
  reference: string,
  timestamp: number,
  reconnect: boolean,
) {
  const ops: D1PreparedStatement[] = [];
  for (const channel of channels) {
    const destination = evidence[channel],
      id = sourceId(channel);
    ops.push(
      env.DB.prepare(
        `INSERT INTO source_connections
      (id,organization_id,provider,purpose,account_label,status,scopes_json,secret_reference,external_account_id,last_validated_at,created_at,updated_at)
      SELECT ?,p.organization_id,?,'publishing',?,?,?,?,?,?,?,? FROM ai_projects p JOIN meta_social_grants g ON g.project_id=p.id
      WHERE p.id=? AND g.secret_reference=?
      ON CONFLICT(id) DO UPDATE SET account_label=excluded.account_label,status=excluded.status,scopes_json=excluded.scopes_json,
      secret_reference=excluded.secret_reference,external_account_id=excluded.external_account_id,last_validated_at=excluded.last_validated_at,updated_at=excluded.updated_at`,
      ).bind(
        id,
        channel,
        destination.label,
        destination.ready ? "active" : "error",
        JSON.stringify(destination.ready ? required[channel] : []),
        reference,
        destination.id,
        timestamp,
        timestamp,
        timestamp,
        metaProject,
        reference,
      ),
    );
    ops.push(
      env.DB.prepare(
        `UPDATE ai_project_channels SET connection_id=?,account_label=?,external_account_id=?,connection_status=?,
      allowed_actions_json=?,last_synced_at=?,updated_at=? WHERE project_id=? AND provider=?
      AND (?=1 OR (connection_id=? AND connection_status NOT IN ('paused','disconnected'))) AND EXISTS (SELECT 1 FROM meta_social_grants WHERE project_id=? AND secret_reference=?)`,
      ).bind(
        id,
        destination.label,
        destination.id,
        destination.ready ? "connected" : "error",
        destination.ready ? '["read","draft","publish"]' : '["read"]',
        timestamp,
        timestamp,
        metaProject,
        channel,
        reconnect ? 1 : 0,
        id,
        metaProject,
        reference,
      ),
    );
    if (reconnect && destination.ready) {
      // Register only the verified publishing surface. Audience analysis can be
      // enabled separately by its owner.
      ops.push(
        env.DB.prepare(
          `INSERT INTO ai_social_accounts
        (id,project_id,provider,surface,label,external_account_id,connection_id,connection_status,review_status,created_at,updated_at)
        SELECT ?,?,?,?,?,?,?,'connected','paused',?,? FROM meta_social_grants WHERE project_id=? AND secret_reference=?
        AND NOT EXISTS (SELECT 1 FROM ai_social_accounts WHERE project_id=? AND provider=? AND external_account_id=? AND surface <> 'profile')
        ON CONFLICT DO NOTHING`,
        ).bind(
          id + "_" + destination.id,
          metaProject,
          channel,
          channel === "facebook" ? "page" : "professional",
          destination.label + " (" + destination.id + ")",
          destination.id,
          id,
          timestamp,
          timestamp,
          metaProject,
          reference,
          metaProject,
          channel,
          destination.id,
        ),
      );
    }
    ops.push(
      env.DB.prepare(
        `UPDATE ai_social_accounts SET connection_id=?,connection_status=?,updated_at=? WHERE project_id=? AND provider=?
      AND external_account_id=? AND surface <> 'profile' AND EXISTS (SELECT 1 FROM ai_project_channels WHERE project_id=? AND provider=? AND connection_id=?)
      AND EXISTS (SELECT 1 FROM meta_social_grants WHERE project_id=? AND secret_reference=?)`,
      ).bind(
        id,
        destination.ready ? "connected" : "error",
        timestamp,
        metaProject,
        channel,
        destination.id,
        metaProject,
        channel,
        id,
        metaProject,
        reference,
      ),
    );
  }
  return ops;
}

export async function completeMetaConnection(
  env: Env,
  user: string,
  session: string,
  state: string,
  code: string,
) {
  if (!metaPublishingConfigured(env))
    throw new MetaConnectionError("meta_not_configured");
  if (
    typeof state !== "string" ||
    state.length !== 36 ||
    typeof code !== "string" ||
    !code ||
    code.length > 4096
  )
    throw new MetaConnectionError("meta_invalid_callback");
  const claimId = "processing:" + crypto.randomUUID();
  const claimed = await env.DB.prepare(
    "UPDATE meta_social_oauth_state SET state_hash=? WHERE project_id=? AND user_id=? AND session_id=? AND state_hash=? AND expires_at>?",
  )
    .bind(claimId, metaProject, user, session, await sha256(state), Date.now())
    .run();
  if (!claimed.meta.changes)
    throw new MetaConnectionError("meta_invalid_state");
  const token = await pageToken(env, code);
  const evidence = await inspect(env, token);
  if (!channels.some((c) => evidence[c].ready))
    throw new MetaConnectionError("meta_permissions_required");
  const reference = "secret:meta:avyron:" + crypto.randomUUID(),
    time = Date.now();
  const prior = await currentGrant(env);
  await env.KV.put(
    reference,
    await sealCredential(token, env.MFA_ENCRYPTION_KEY, reference),
  );
  const [saved] = await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO meta_social_grants (project_id,app_id,page_id,instagram_id,secret_reference,expires_at,verified_at)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM meta_social_oauth_state WHERE project_id=? AND state_hash=? AND expires_at>?)`,
    ).bind(
      metaProject,
      env.META_SOCIAL_APP_ID!,
      env.META_SOCIAL_PAGE_ID!,
      env.META_SOCIAL_INSTAGRAM_ID!,
      reference,
      evidence.expiresAt,
      time,
      metaProject,
      claimId,
      time,
    ),
    ...registryUpdates(env, evidence, reference, time, true),
    env.DB.prepare(
      "DELETE FROM meta_social_oauth_state WHERE project_id=? AND state_hash=?",
    ).bind(metaProject, claimId),
  ]);
  if (!saved.meta.changes) {
    await env.KV.delete(reference);
    throw new MetaConnectionError("meta_invalid_state");
  }
  if (prior) await env.KV.delete(prior.secret_reference);
}

async function storedCredential(env: Env, grant: Grant) {
  const encrypted = await env.KV.get(grant.secret_reference);
  if (!encrypted) throw new MetaConnectionError("meta_credential_unavailable");
  return openCredential(
    encrypted,
    env.MFA_ENCRYPTION_KEY,
    grant.secret_reference,
  );
}

export async function verifyMetaConnection(env: Env) {
  const g = await currentGrant(env);
  if (!g || !matchesConfig(env, g))
    throw new MetaConnectionError("meta_reconnect_required");
  let evidence: Evidence;
  try {
    evidence = await inspect(env, await storedCredential(env, g));
  } catch (error) {
    if (
      !(error instanceof MetaConnectionError) ||
      !["meta_access_denied", "meta_account_mismatch"].includes(error.code)
    )
      throw error;
    evidence = {
      expiresAt: Date.now(),
      facebook: { id: g.page_id, label: g.page_id, ready: false },
      instagram: { id: g.instagram_id, label: g.instagram_id, ready: false },
    };
  }
  const time = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE meta_social_grants SET verified_at=?,expires_at=? WHERE project_id=? AND secret_reference=?",
    ).bind(time, evidence.expiresAt, metaProject, g.secret_reference),
    ...registryUpdates(env, evidence, g.secret_reference, time, false),
  ]);
}

async function records(env: Env) {
  return (
    await env.DB.prepare(
      `SELECT c.provider,c.external_account_id,c.account_label,c.connection_status,s.status,s.id,s.secret_reference
    FROM ai_project_channels c JOIN source_connections s ON c.connection_id=s.id AND s.external_account_id=c.external_account_id AND s.provider=c.provider
    WHERE c.project_id=? AND s.id IN (?,?)`,
    )
      .bind(metaProject, sourceId("facebook"), sourceId("instagram"))
      .all<{
        provider: Channel;
        external_account_id: string;
        account_label: string;
        connection_status: string;
        status: string;
        id: string;
        secret_reference: string;
      }>()
  ).results;
}

export async function metaConnectionSummary(env: Env, canConnect: boolean) {
  const [grant, rows] = await Promise.all([currentGrant(env), records(env)]);
  return {
    configured: Boolean(metaPublishingConfigured(env)),
    canConnect,
    channels: channels.map((channel) => {
      const row = rows.find(
        (r) =>
          r.provider === channel &&
          r.id === sourceId(channel) &&
          r.secret_reference === grant?.secret_reference,
      );
      return {
        channel,
        accountId: row?.external_account_id || null,
        label: row?.account_label || null,
        verifiedAt: grant?.verified_at || null,
        ready: !!(
          grant &&
          matchesConfig(env, grant) &&
          (!grant.expires_at || grant.expires_at > Date.now()) &&
          row?.status === "active" &&
          row.connection_status === "connected"
        ),
      };
    }),
  };
}

export async function resolveMetaPublishingAccount(
  env: Env,
  projectId: string,
  channel: Channel,
) {
  if (projectId !== metaProject || !metaPublishingConfigured(env)) return null;
  let grant = await currentGrant(env);
  if (!grant || !matchesConfig(env, grant)) return null;
  if (grant.verified_at < Date.now() - 3600000) {
    await verifyMetaConnection(env);
    grant = await currentGrant(env);
  }
  if (
    !grant ||
    !matchesConfig(env, grant) ||
    (grant.expires_at && grant.expires_at <= Date.now())
  )
    return null;
  const row = (await records(env)).find(
    (r) =>
      r.provider === channel &&
      r.id === sourceId(channel) &&
      r.secret_reference === grant.secret_reference &&
      r.status === "active" &&
      r.connection_status === "connected",
  );
  if (
    !row ||
    row.external_account_id !==
      (channel === "facebook" ? grant.page_id : grant.instagram_id)
  )
    return null;
  return {
    accountId: row.external_account_id,
    accessToken: await storedCredential(env, grant),
    graphVersion,
  };
}

export async function disconnectMetaConnection(env: Env) {
  const ids = [sourceId("facebook"), sourceId("instagram")],
    time = Date.now();
  const results = await env.DB.batch([
    env.DB.prepare(
      "DELETE FROM meta_social_oauth_state WHERE project_id=?",
    ).bind(metaProject),
    env.DB.prepare(
      "UPDATE ai_social_accounts SET connection_id=NULL,connection_status='disconnected',updated_at=? WHERE project_id=? AND connection_id IN (?,?)",
    ).bind(time, metaProject, ...ids),
    env.DB.prepare(
      `UPDATE ai_project_channels SET connection_id=NULL,connection_status='disconnected',external_account_id=NULL,account_label=NULL,
      allowed_actions_json='["read"]',updated_at=? WHERE project_id=? AND connection_id IN (?,?)`,
    ).bind(time, metaProject, ...ids),
    env.DB.prepare(
      "UPDATE source_connections SET status='revoked',secret_reference=NULL,updated_at=? WHERE id IN (?,?)",
    ).bind(time, ...ids),
    env.DB.prepare(
      "DELETE FROM meta_social_grants WHERE project_id=? RETURNING secret_reference",
    ).bind(metaProject),
    env.DB.prepare(
      "UPDATE meta_social_deliveries SET status='cancelled',error_code='meta_disconnected',updated_at=? WHERE project_id=? AND channel IN ('facebook','instagram') AND status IN ('queued','processing')",
    ).bind(time, metaProject),
  ]);
  const reference = (
    results[4].results[0] as { secret_reference?: string } | undefined
  )?.secret_reference;
  if (typeof reference === "string") await env.KV.delete(reference);
}
