import { z } from "zod";
import type { Env } from "../types";
import { openCredential, sealCredential } from "../integrationAdapters";
import { sha256, randomHex } from "../security";
import { origin as product } from "../../../../../src/shared/webmetry";
import { allowed, pro, property } from "./commerce";
import { readiness, testOwner } from "./activation";
import { bounded, normalize } from "./probe";
import { searchRequest, searchResult, type SearchSource } from "./providers";

export const startLink = z
  .object({
    project: z.string().min(1).max(128),
    origin: z.string().max(512),
    provider: z.enum(["google", "bing"]),
    lang: z.enum(["ro", "en"]),
  })
  .strict();
type Provider = "google" | "bing";
type Grant = {
  project: string;
  owner: string;
  origin: string;
  provider: Provider;
};
const scope = {
  google: "https://www.googleapis.com/auth/webmasters.readonly",
  bing: "Webmaster.read",
};
const redirect = product + "/projects";
const bingApi = "https://www.bing.com/webmaster/api.svc/json/";
const googleSite = (site: string) =>
  "https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(site);
const key = (handle: string) => "webmetry:oauth:v1:" + handle;
const credentials = (env: Env, p: Provider) =>
  p === "google"
    ? [env.WEBMETRY_GOOGLE_CLIENT_ID!, env.WEBMETRY_GOOGLE_CLIENT_SECRET!]
    : [env.WEBMETRY_BING_CLIENT_ID!, env.WEBMETRY_BING_CLIENT_SECRET!];
async function authorized(env: Env, g: Grant) {
  return (
    readiness(env)[g.provider] &&
    (await testOwner(env, g.owner)) &&
    (await allowed(env.DB, g.owner, g.project)) &&
    !!(await pro(env.DB, g.owner))
  );
}
export async function beginLink(
  env: Env,
  owner: string,
  input: z.infer<typeof startLink>,
  browser: string,
) {
  const { provider, project } = input;
  const site = new URL(normalize(input.origin));
  if (
    site.protocol !== "https:" ||
    site.pathname !== "/" ||
    site.search ||
    ![site.origin, site.href].includes(input.origin) ||
    !(await authorized(env, { ...input, owner }))
  )
    throw Error("connection");
  const state = randomHex(),
    db = env.DB;
  await db.batch([
    db
      .prepare(
        "DELETE FROM webmetry_oauth_state WHERE expires<=? OR (owner=? AND provider=? AND project=? AND origin=?)",
      )
      .bind(Date.now(), owner, provider, project, site.origin),
    db
      .prepare("INSERT INTO webmetry_oauth_state VALUES(?,?,?,?,?,?,?)")
      .bind(
        await sha256(state),
        await sha256(browser),
        owner,
        project,
        site.origin,
        provider,
        Date.now() + 600000,
      ),
  ]);
  const url = new URL(
    provider === "google"
      ? "https://accounts.google.com/o/oauth2/v2/auth"
      : "https://www.bing.com/webmasters/oauth/authorize",
  );
  url.search = new URLSearchParams({
    client_id: credentials(env, provider)[0],
    redirect_uri: redirect,
    response_type: "code",
    scope: scope[provider],
    state,
  }).toString();
  if (provider === "google") {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(browser),
    );
    url.searchParams.set(
      "code_challenge",
      btoa(String.fromCharCode(...new Uint8Array(digest)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, ""),
    );
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
  }
  return url.href;
}
async function request(url: string, init: RequestInit, limit = 128000) {
  const response = await fetch(url, {
    ...init,
    credentials: "omit",
    // The project compatibility date supports manual redirects. Reject every 3xx below.
    redirect: "manual",
    signal: init.signal || AbortSignal.timeout(6000),
  });
  if (
    !response.ok ||
    response.redirected ||
    !response.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    await response.body?.cancel();
    throw Error("provider");
  }
  return JSON.parse(await bounded(response, limit)) as unknown;
}
const token = z.string().min(1).max(8192);
const credential = z.object({
  access_token: token,
  refresh_token: token.optional(),
  expires: z.number(),
  scope: z.string(),
  provider: z.enum(["google", "bing"]),
  site: z.string(),
});
async function tokenRequest(
  env: Env,
  provider: Provider,
  fields: Record<string, string>,
) {
  const [client_id, client_secret] = credentials(env, provider);
  const data = await request(
    provider === "google"
      ? "https://oauth2.googleapis.com/token"
      : "https://www.bing.com/webmasters/oauth/token",
    {
      method: "POST",
      body: new URLSearchParams({ ...fields, client_id, client_secret }),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
    },
    30000,
  );
  const grant = z
    .object({
      access_token: token,
      refresh_token: token.optional(),
      token_type: z.string().regex(/^bearer$/i),
      scope: z.string().optional(),
      expires_in: z.coerce.number().int().min(120).max(86400),
    })
    .parse(data);
  if (grant.scope !== undefined && grant.scope !== scope[provider])
    throw Error("scope");
  if (provider === "google" && fields.code && !grant.scope)
    throw Error("scope");
  return {
    provider,
    scope: scope[provider],
    access_token: grant.access_token,
    refresh_token: grant.refresh_token || fields.refresh_token,
    expires: Date.now() + grant.expires_in * 1000,
  };
}
const headers = (bearer: string) => ({
  Authorization: "Bearer " + bearer,
  Accept: "application/json",
});
async function verifySite(provider: Provider, origin: string, bearer: string) {
  const site = origin + "/";
  if (provider === "google") {
    const data = await request(googleSite(site), { headers: headers(bearer) });
    z.object({
      siteUrl: z.literal(site),
      permissionLevel: z.literal("siteOwner"),
    }).parse(data);
    return site;
  }
  const data = await request(bingApi + "GetUserSites", {
    headers: headers(bearer),
  });
  const entry = z
    .object({
      d: z
        .array(z.object({ Url: z.string(), IsVerified: z.boolean() }))
        .max(5000),
    })
    .parse(data)
    .d.find((r) => r.IsVerified && (r.Url === site || r.Url === origin));
  if (!entry) throw Error("property");
  return entry.Url;
}
export async function finishLink(
  env: Env,
  owner: string,
  state: string,
  browser: string,
  code: string,
  enabled: (provider: Provider) => boolean,
) {
  const db = env.DB;
  const g = await db
    .prepare(
      "DELETE FROM webmetry_oauth_state WHERE state_hash=? AND browser_hash=? AND owner=? AND expires>? RETURNING owner,project,origin,provider",
    )
    .bind(await sha256(state), await sha256(browser), owner, Date.now())
    .first<Grant>();
  if (!g || !enabled(g.provider) || !(await authorized(env, g)))
    throw Error("connection");
  const { provider, origin, project } = g;
  const grant = await tokenRequest(env, provider, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirect,
    ...(provider === "google" ? { code_verifier: browser } : {}),
  });
  const site = await verifySite(provider, origin, grant.access_token);
  if (!(await authorized(env, g))) throw Error("connection");
  const handle = "vault_" + randomHex(),
    ref = key(handle);
  const expires = grant.refresh_token
    ? Date.now() + 30 * 86400000
    : grant.expires;
  const previous = await db
    .prepare(
      "SELECT handle FROM webmetry_connections WHERE project=? AND owner=? AND origin=? AND provider=?",
    )
    .bind(project, owner, origin, provider)
    .first<{ handle: string }>();
  await env.KV.put(
    ref,
    await sealCredential(
      JSON.stringify({ ...grant, site }),
      env.MFA_ENCRYPTION_KEY,
      ref,
    ),
    { expirationTtl: Math.ceil((expires - Date.now()) / 1000) },
  );
  await db.batch([
    db
      .prepare(
        "INSERT INTO webmetry_properties(project,owner,origin,expires) VALUES(?,?,?,?) ON CONFLICT(project,owner,origin) DO UPDATE SET expires=max(expires,excluded.expires)",
      )
      .bind(project, owner, origin, expires),
    db
      .prepare(
        "INSERT INTO webmetry_connections(project,owner,origin,provider,handle,expires) VALUES(?,?,?,?,?,?) ON CONFLICT(project,owner,origin,provider) DO UPDATE SET handle=excluded.handle,expires=excluded.expires,revoked=NULL",
      )
      .bind(project, owner, origin, provider, handle, expires),
  ]);
  if (previous?.handle.startsWith("vault_"))
    await env.KV.delete(key(previous.handle));
  return { provider, project, origin, expires };
}
export async function forgetGrant(env: Env, handle: string) {
  if (handle.startsWith("vault_")) await env.KV.delete(key(handle));
}

export async function searchWithGrant(
  env: Env,
  source: SearchSource,
  url: string,
  handle: string,
  signal: AbortSignal,
) {
  const provider = source === "bing" ? "bing" : "google",
    db = env.DB;
  const origin = new URL(normalize(url)).origin;
  if (!handle.startsWith("vault_") || !readiness(env)[provider]) return;
  const active = () =>
    db
      .prepare(
        "SELECT project,owner,origin,provider,expires FROM webmetry_connections WHERE handle=? AND provider=? AND origin=? AND revoked IS NULL AND expires>?",
      )
      .bind(handle, provider, origin, Date.now())
      .first<Grant & { expires: number }>();
  const g = await active();
  if (
    !g ||
    !(await authorized(env, g)) ||
    !(await property(db, g.owner, g.project, url))
  )
    return;
  const ref = key(handle),
    sealed = await env.KV.get(ref);
  if (!sealed) return;
  let auth = credential.parse(
    JSON.parse(await openCredential(sealed, env.MFA_ENCRYPTION_KEY, ref)),
  );
  if (
    auth.provider !== provider ||
    auth.scope !== scope[provider] ||
    ![origin, origin + "/"].includes(auth.site)
  )
    return;
  if (auth.expires <= Date.now() + 30000) {
    if (!auth.refresh_token || g.expires < Date.now() + 61000) return;
    // Only one refresh can rotate the provider credential during the KV propagation window.
    const claim = await db
      .prepare(
        "INSERT INTO webmetry_refresh_claims VALUES(?,?) ON CONFLICT(handle) DO UPDATE SET expires=excluded.expires WHERE expires<=? RETURNING handle",
      )
      .bind(handle, g.expires, Date.now())
      .first();
    if (!claim) return;
    try {
      const next = await tokenRequest(env, provider, {
        grant_type: "refresh_token",
        refresh_token: auth.refresh_token,
      });
      const site = await verifySite(provider, origin, next.access_token);
      if (!(await active()) || !(await authorized(env, g)))
        throw Error("connection");
      auth = { ...next, site };
      await env.KV.put(
        ref,
        await sealCredential(JSON.stringify(auth), env.MFA_ENCRYPTION_KEY, ref),
        { expirationTtl: Math.ceil((g.expires - Date.now()) / 1000) },
      );
      await db
        .prepare("UPDATE webmetry_refresh_claims SET expires=? WHERE handle=?")
        .bind(Date.now() + 90000, handle)
        .run();
      if (!(await active())) {
        await forgetGrant(env, handle);
        return;
      }
    } catch {
      // The provider may already have rotated the credential. Require a new grant.
      await db
        .prepare(
          "UPDATE webmetry_connections SET revoked=? WHERE handle=? AND revoked IS NULL",
        )
        .bind(Date.now(), handle)
        .run();
      await forgetGrant(env, handle);
      return;
    }
  }
  const input = searchRequest(source, url, Date.now());
  const endpoint =
    source === "bing"
      ? bingApi + "GetPageStats?siteUrl=" + encodeURIComponent(auth.site)
      : source === "inspection"
        ? "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect"
        : googleSite(auth.site) + "/searchAnalytics/query";
  const authorization = headers(auth.access_token);
  const response = await request(
    endpoint,
    source === "bing"
      ? { headers: authorization, signal }
      : {
          method: "POST",
          headers: { ...authorization, "Content-Type": "application/json" },
          body: JSON.stringify(input.body),
          signal,
        },
    source === "bing" ? 1200000 : 128000,
  );
  if (
    !(await active()) ||
    !(await authorized(env, g)) ||
    !(await property(db, g.owner, g.project, url))
  )
    return;
  return searchResult(input, response);
}
