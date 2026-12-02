import { expect, it } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify } from "jose";
import { issueStudioToken, studioDiscovery } from "../../cloudflare/workers/api/src/studioIdentity";
import type { Env } from "../../cloudflare/workers/api/src/types";

it("publishes only the public key and signs a short Studio token scoped to the client", async () => {
  const { privateKey } = await generateKeyPair("ES256", { extractable: true });
  const env = { STUDIO_SIGNING_JWK: JSON.stringify(await exportJWK(privateKey)) } as Env;
  const issuer = "https://auth.avyron.ro";
  const discovery = await studioDiscovery(new Request(issuer + "/.well-known/openid-configuration"), env);
  const metadata = await discovery!.json();
  const response = await studioDiscovery(new Request(metadata.jwks_uri), env);
  const jwks = await response!.json();
  expect(Object.keys(jwks.keys[0]).sort()).toEqual(["alg","crv","kid","kty","use","x","y"]);
  const sub = crypto.randomUUID();
  const token = await issueStudioToken(sub, env);
  const verified = await jwtVerify(token!, createLocalJWKSet(jwks), {
    issuer, audience: "https://rwfnnjftbcykcapymvbu.supabase.co", algorithms: ["ES256"],
  });
  expect(verified.payload).toMatchObject({ sub, role: "authenticated" });
  expect(verified.payload.exp! - verified.payload.iat!).toBe(120);
  expect(await issueStudioToken(sub, {} as Env)).toBeNull();
  expect(await studioDiscovery(new Request("https://avyron.ro/.well-known/jwks.json"), env)).toBeNull();
});

it("retains the registered signing key ID and serves only metadata on the issuer origin",async()=>{
  const {privateKey}=await generateKeyPair("ES256",{extractable:true});
  const kid=crypto.randomUUID();
  const env={STUDIO_SIGNING_JWK:JSON.stringify({...await exportJWK(privateKey),kid})} as Env;
  const issuer="https://auth.avyron.ro";
  const jwks=await (await studioDiscovery(new Request(issuer+"/.well-known/jwks.json"),env))!.json();
  const verified=await jwtVerify((await issueStudioToken(crypto.randomUUID(),env))!,createLocalJWKSet(jwks),{issuer,algorithms:["ES256"]});
  expect(verified.protectedHeader.kid).toBe(kid);
  expect((await studioDiscovery(new Request(issuer+"/api/auth/refresh"),env))?.status).toBe(404);
});
