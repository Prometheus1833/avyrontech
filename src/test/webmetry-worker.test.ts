// @vitest-environment node
import { it, expect } from "vitest";
import { migratedDatabaseFixture } from "./helpers/migratedDatabase";
import { sandbox } from "./helpers/webmetry";
import { sha256 } from "../../cloudflare/workers/api/src/security";
import { signSessionJwt } from "../../cloudflare/workers/api/src/sessionJwt";
import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type handler from "../../cloudflare/workers/api/src/index";
import { origin } from "../shared/webmetry";

const fixture = migratedDatabaseFixture();
it("11/17/19 • Worker entrypoint requires the native live session, admin role and MFA", async () => {
  const sql = fixture();
  const temp = mkdtempSync(join(tmpdir(), "wm-entry-"));
  try {
    const outfile = join(temp, "worker.cjs");
    buildSync({
      entryPoints: ["cloudflare/workers/api/src/index.ts"],
      bundle: true,
      format: "cjs",
      platform: "node",
      outfile,
      define: { "import.meta": "{}" },
      alias: {
        "cloudflare:email": resolve("src/test/cloudflare-workers.mock.ts"),
        "cloudflare:workers": resolve("src/test/cloudflare-workers.mock.ts"),
        "cloudflare:sockets": resolve("src/test/cloudflare-sockets.mock.ts"),
      },
    });
    const worker = createRequire(import.meta.url)(outfile)
      .default as typeof handler;
    const { env } = sandbox(sql, false);
    Object.assign(env, {
      APP_ENV: "production",
      WEBMETRY_UI: "true",
      SESSION_JWT_SECRET: crypto.randomUUID(),
      MFA_AUTH_ENABLED: "true",
      ALLOWED_ORIGINS: "https://avyron.ro",
      CORS_ORIGINS: "https://avyron.ro",
    });
    const token = await signSessionJwt({ sub: "alice", sid: "s" }, env);
    const queue = async (body: object) => {
      let ack = 0,
        retry = 0;
      const jobs: Promise<unknown>[] = [];
      worker.queue!(
        {
          messages: [
            {
              body,
              id: "id",
              attempts: 1,
              ack: () => ack++,
              retry: () => retry++,
            },
          ],
        } as unknown as MessageBatch,
        env,
        {
          waitUntil: (p: Promise<unknown>) => jobs.push(p),
        } as unknown as ExecutionContext,
      );
      await Promise.all(jobs);
      return [ack, retry];
    };
    const job = {
      kind: "webmetry_drain",
      version: 1,
      requestedAt: Date.now(),
      id: "job_" + crypto.randomUUID().replaceAll("-", ""),
    };
    expect(await queue(job)).toEqual([1, 0]);
    expect(await queue(job)).toEqual([1, 0]);
    expect(await queue({ ...job, extra: "unexpected" })).toEqual([0, 1]);
    const request = async (url: string, auth = true) =>
      worker.fetch(
        new Request(url, {
          headers: auth ? { Authorization: "Bearer " + token } : {},
        }),
        env,
        { waitUntil: () => {} } as unknown as ExecutionContext,
      );
    const admin = "https://api.avyron.ro/api/admin/compliance/webmetry/state",
      history = origin + "/api/compliance/account/v2/history";
    expect((await request(admin, false)).status).toBe(401);
    expect((await request(history)).status).toBe(401);
    sql
      .prepare(
        "INSERT INTO sessions(id,user_id,created_at,last_seen_at,expires_at,refresh_token_hash,refresh_rotated_at) VALUES('s','alice',1,1,?,'fake',1)",
      )
      .run(Date.now() + 300000);
    expect((await request(history)).status).toBe(200);
    const old = crypto.randomUUID(),
      receipt = crypto.randomUUID().replaceAll("-", "").repeat(2);
    const snapshot = {
      lang: "ro",
      at: Date.now(),
      summary: "Original",
      pages: [
        {
          url: "https://service.example.org/",
          scores: { lab: 70, access: 85, standards: 60, field: null },
          findings: [],
          vitals: [],
          checks: [],
        },
      ],
    };
    sql
      .prepare(
        "INSERT INTO compliance_reports(id,receipt_hash,report,created_at,sellable) VALUES(?,?,?,?,1)",
      )
      .run(old, await sha256(receipt), JSON.stringify(snapshot), Date.now());
    const path = "/api/compliance/account/" + old;
    expect((await request(origin + path)).status).toBe(404);
    const claim = async (host: string) =>
      worker.fetch(
        new Request(host + path + "/claim", {
          method: "POST",
          headers: {
            origin: host,
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ receipt }),
        }),
        env,
        { waitUntil: () => {} } as unknown as ExecutionContext,
      );
    expect((await claim(origin)).status).toBe(403);
    expect((await claim("https://avyron.ro")).status).toBe(200);
    expect(await (await request(origin + path)).json()).toMatchObject({
      webmetry: true,
      report: null,
      price: 19900,
      preview: { summary: "Original" },
    });
    expect(
      (await request("https://api.avyron.ro/v1/compliance/account/v2/history"))
        .status,
    ).toBe(404);
    expect((await request(admin)).status).toBe(403);
    sql.exec(
      "INSERT INTO user_roles(user_id,role) VALUES('alice','admin');INSERT INTO platform_principals(email,role,status,created_at,updated_at) VALUES('alice@example.test','superadmin','active',1,1)",
    );
    expect(await (await request(admin)).json()).toMatchObject({
      error: { code: "mfa_required" },
    });
    sql.exec("UPDATE sessions SET mfa_verified_at=1");
    const adminState = await request(admin);
    expect(adminState.status).toBe(200);
    expect(await adminState.json()).toMatchObject({
      activation: {
        preview: false,
        google: false,
        bing: false,
        stripe: false,
        email: false,
      },
      quotas: [],
    });
    Object.assign(env, { APP_ENV: "preview", WEBMETRY_INDEX: "true" });
    expect((await request(history)).status).toBe(404);
    Object.assign(env, { WEBMETRY_TEST_RECIPIENT: "alice@example.test" });
    expect((await request(history)).status).toBe(200);
    expect(
      await (await request(origin + "/robots.txt", false)).text(),
    ).toBe("User-agent: *\nDisallow: /");
    Object.assign(env, { APP_ENV: "production", WEBMETRY_INDEX: "false" });
    expect(
      (await request(origin + "/api/admin/compliance/webmetry/state")).status,
    ).toBe(403);
    sql.exec("UPDATE sessions SET revoked_at=1");
    expect((await request(history)).status).toBe(401);
  } finally {
    sql.close();
    rmSync(temp, { recursive: true, force: true });
  }
});
