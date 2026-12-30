// @vitest-environment node
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import type { SQLInputValue, DatabaseSync as Sqlite } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  beginMetaConnection,
  completeMetaConnection,
  disconnectMetaConnection,
  metaConnectionSummary,
  metaProject,
  resolveMetaPublishingAccount,
  verifyMetaConnection,
} from "../../cloudflare/workers/api/src/metaSocialConnection";
import type { Env } from "../../cloudflare/workers/api/src/types";
const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite",
) as typeof import("node:sqlite");
let db: Sqlite, env: Env, valid: boolean, igId: string;
const secrets = new Map<string, string>();
const actor = "owner",
  session = "session-a";
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const name of readdirSync("cloudflare/d1/migrations")
    .filter((n) => n.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("cloudflare/d1/migrations/" + name, "utf8"));
  class Query {
    args: SQLInputValue[] = [];
    constructor(readonly sql: string) {}
    bind(...args: SQLInputValue[]) {
      this.args = args;
      return this;
    }
    first() {
      return db.prepare(this.sql).get(...this.args) || null;
    }
    all() {
      return { results: db.prepare(this.sql).all(...this.args) };
    }
    run() {
      return { meta: db.prepare(this.sql).run(...this.args) };
    }
  }
  env = {
    DB: {
      prepare: (sql: string) => new Query(sql),
      batch: (ops: Query[]) => {
        db.exec("BEGIN");
        try {
          const out = ops.map((op) =>
            op.sql.includes("RETURNING") ? op.all() : op.run(),
          );
          db.exec("COMMIT");
          return out;
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    },
    KV: {
      get: (k: string) => secrets.get(k),
      put: (k: string, v: string) => secrets.set(k, v),
      delete: (k: string) => secrets.delete(k),
    },
    META_SOCIAL_APP_ID: "12",
    META_SOCIAL_APP_SECRET: "test-only",
    META_SOCIAL_PAGE_ID: "123",
    META_SOCIAL_INSTAGRAM_ID: "456",
    MFA_ENCRYPTION_KEY: "test-only-local-vault-key-32-chars",
  } as unknown as Env;
  valid = true;
  igId = "456";
  secrets.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      expect(url.origin).toBe("https://graph.facebook.com");
      const path = url.pathname.split("/").slice(2).join("/");
      if (path === "oauth/access_token")
        return Response.json({ access_token: "test-user-token" });
      if (path === "me/accounts")
        return Response.json({
          data: [
            { id: "999", access_token: "wrong", tasks: ["MANAGE"] },
            {
              id: "123",
              access_token: "test-page-token",
              tasks: ["CREATE_CONTENT"],
            },
          ],
        });
      if (path === "debug_token")
        return Response.json({
          data: {
            is_valid: valid,
            app_id: "12",
            type: "PAGE",
            profile_id: "123",
            scopes: [
              "pages_read_engagement",
              "pages_manage_posts",
              "instagram_basic",
              "instagram_content_publish",
            ],
          },
        });
      expect(path).toBe("me");
      expect(init.headers).toEqual({ Authorization: "Bearer test-page-token" });
      return Response.json({
        id: "123",
        name: "Test Page",
        instagram_business_account: { id: igId, username: "test" },
      });
    }),
  );
});
afterEach(() => {
  db.close();
  vi.unstubAllGlobals();
});
async function start() {
  return new URL(
    (await beginMetaConnection(env, actor, session)).authorizationUrl,
  ).searchParams.get("state")!;
}
it("binds OAuth to the initiating session and consumes it exactly once", async () => {
  const state = await start();
  await expect(
    completeMetaConnection(env, actor, "different", state, "code"),
  ).rejects.toThrow("meta_invalid_state");
  await completeMetaConnection(env, actor, session, state, "code");
  await expect(
    completeMetaConnection(env, actor, session, state, "code"),
  ).rejects.toThrow("meta_invalid_state");
  expect([...secrets.values()]).toHaveLength(1);
  expect([...secrets.values()][0]).not.toContain("test-page-token");
  expect(
    (await metaConnectionSummary(env, true)).channels.map((ch) => [
      ch.accountId,
      ch.ready,
    ]),
  ).toEqual([
    ["123", true],
    ["456", true],
  ]);
  expect(
    await resolveMetaPublishingAccount(env, metaProject, "instagram"),
  ).toMatchObject({ accountId: "456", accessToken: "test-page-token" });
  expect(
    await resolveMetaPublishingAccount(env, "other", "instagram"),
  ).toBeNull();
  db.exec(`INSERT INTO ai_content_items(id,project_id,format,objective,channels_json,title,caption,status,expires_at,created_at,updated_at)
    VALUES('post','aip_avyron_web','post','visibility','["facebook"]','Test','Test','draft',10,1,1);
    INSERT INTO meta_social_deliveries(id,project_id,content_id,content_revision,channel,account_id,caption,scheduled_at,next_check_at,status,updated_at)
    VALUES('delivery','aip_avyron_web','post',1,'facebook','123','Test',2,2,'queued',1)`);
  await disconnectMetaConnection(env);
  expect(
    db
      .prepare("SELECT status FROM meta_social_deliveries WHERE id='delivery'")
      .get()?.status,
  ).toBe("cancelled");
  expect(secrets.size).toBe(0);
  expect(
    await resolveMetaPublishingAccount(env, metaProject, "facebook"),
  ).toBeNull();
});
it("restricts the linked Instagram identity and closes both routes on revocation", async () => {
  igId = "777";
  await completeMetaConnection(env, actor, session, await start(), "code");
  expect(
    (await metaConnectionSummary(env, true)).channels.map((ch) => ch.ready),
  ).toEqual([true, false]);
  valid = false;
  await verifyMetaConnection(env);
  expect(
    (await metaConnectionSummary(env, true)).channels.every((ch) => !ch.ready),
  ).toBe(true);
  expect(
    await resolveMetaPublishingAccount(env, metaProject, "facebook"),
  ).toBeNull();
});

it("keeps a disconnect effective if an earlier OAuth exchange completes later", async () => {
  const state = await start();
  const provider = vi.mocked(fetch);
  const existing = provider.getMockImplementation()!;
  provider.mockImplementationOnce(async (...args) => {
    await disconnectMetaConnection(env);
    return existing(...args);
  });
  await expect(
    completeMetaConnection(env, actor, session, state, "code"),
  ).rejects.toThrow("meta_invalid_state");
  expect(secrets.size).toBe(0);
  expect(
    (await metaConnectionSummary(env, true)).channels.every(
      (channel) => !channel.ready,
    ),
  ).toBe(true);
});
