import { calculateJwkThumbprint, importJWK, SignJWT, type JWK } from "jose";
import type { Env } from "./types";

const issuer = "https://auth.avyron.ro";
const jwksPath = "/.well-known/jwks.json";
const audience = "https://rwfnnjftbcykcapymvbu.supabase.co";
const algorithm = "ES256";

async function studioKey(env: Env) {
  if (!env.STUDIO_SIGNING_JWK) return null;
  const jwk: JWK = JSON.parse(env.STUDIO_SIGNING_JWK);
  if (jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.x || !jwk.y || !jwk.d)
    throw new Error("invalid_studio_signing_key");
  const key = await importJWK(jwk, algorithm);
  const publicJwk = { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y };
  if (jwk.kid !== undefined && (typeof jwk.kid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(jwk.kid)))
    throw new Error("invalid_studio_key_id");
  const kid = jwk.kid ?? await calculateJwkThumbprint(publicJwk);
  return { key, kid, publicJwk: { ...publicJwk, kid, alg: algorithm, use: "sig" } };
}

export async function studioDiscovery(request: Request, env: Env) {
  const url = new URL(request.url);
  if (url.origin !== issuer) return null;
  if (request.method !== "GET" || !["/.well-known/openid-configuration", jwksPath].includes(url.pathname))
    return new Response(null, {status:404,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex"}});
  const keys = await studioKey(env);
  if (!keys) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  const metadata = url.pathname === jwksPath ? { keys: [keys.publicJwk] } : {
    issuer, jwks_uri: issuer + jwksPath, id_token_signing_alg_values_supported: [algorithm],
  };
  return Response.json(metadata, { headers: { "Cache-Control": "public, max-age=60" } });
}

export async function issueStudioToken(userId: string, env: Env) {
  const keys = await studioKey(env);
  if (!keys) return null;
  return new SignJWT({ role: "authenticated" })
    .setProtectedHeader({ alg: algorithm, kid: keys.kid, typ: "JWT" })
    .setSubject(userId).setIssuer(issuer).setAudience(audience)
    .setIssuedAt().setExpirationTime("2m").sign(keys.key);
}
