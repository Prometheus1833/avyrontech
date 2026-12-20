// @vitest-environment node
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import type { SQLInputValue, DatabaseSync as Sqlite } from "node:sqlite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import {
  beginThreadsConnection,
  completeThreadsConnection,
  disconnectThreadsConnection,
  refreshThreadsIfDue,
  resolveThreadsPublishingAccount,
  threadsConnectionSummary,
  verifyThreadsConnection,
} from "../../cloudflare/workers/api/src/threadsSocialConnection";
import {
  createThreadsContainer,
  publishThreadsContainer,
  readThreadsContainer,
} from "../../cloudflare/workers/api/src/threadsSocialDelivery";
import type { Env } from "../../cloudflare/workers/api/src/types";
const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite",
) as typeof import("node:sqlite");
let db: Sqlite, env: Env, authorizedId: string, canPublish: boolean;
const secrets = new Map<string, string>();
const project = "aip_avyron_web";
beforeAll(() => {
  db = new DatabaseSync(":memory:");
  for (const name of readdirSync("cloudflare/d1/migrations")
    .filter((n) => n.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("cloudflare/d1/migrations/" + name, "utf8"));
  db.exec(
    "INSERT INTO users (id,email,password_hash,created_at,updated_at) VALUES('owner-test','owner@example.test','test',1,1)",
  );
}, 60000);
afterAll(() => db.close());
beforeEach(() => {
  secrets.clear();
  db.exec("SAVEPOINT test_case");
  class Statement {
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
      prepare: (sql: string) => new Statement(sql),
      batch: (ops: Statement[]) => {
        db.exec("SAVEPOINT batch");
        try {
          const result = ops.map((op) =>
            op.sql.includes("RETURNING") ? op.all() : op.run(),
          );
          db.exec("RELEASE batch");
          return result;
        } catch (e) {
          db.exec("ROLLBACK TO batch; RELEASE batch");
          throw e;
        }
      },
    },
    KV: {
      get: (k: string) => secrets.get(k),
      put: (k: string, v: string) => secrets.set(k, v),
      delete: (k: string) => secrets.delete(k),
    },
    THREADS_APP_ID: "12",
    THREADS_ACCOUNT_ID: "111",
    THREADS_APP_SECRET: "test-only",
    MFA_ENCRYPTION_KEY: "test-only-credential-encryption-key",
  } as unknown as Env;
  authorizedId = "111";
  canPublish = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, req: RequestInit) => {
      expect(url.origin).toBe("https://graph.threads.com");
      if (url.pathname === "/oauth/access_token")
        return Response.json({ access_token: "short" });
      if (url.pathname === "/access_token")
        return Response.json({
          access_token: "long-token",
          expires_in: 5184000,
        });
      if (url.pathname === "/refresh_access_token")
        return Response.json({
          access_token: "refreshed-token",
          expires_in: 5184000,
        });
      if (url.pathname === "/v1.0/me")
        return Response.json({ id: authorizedId, username: "test" });
      if (url.pathname.endsWith("/threads_publishing_limit"))
        return canPublish
          ? Response.json({ data: [{ quota_usage: 0 }] })
          : Response.json({ error: { code: 10 } }, { status: 403 });
      if (url.pathname.endsWith("/threads")) {
        expect(req.method).toBe("POST");
        return Response.json({ id: "222" });
      }
      if (url.pathname === "/v1.0/222")
        return Response.json({ status: "FINISHED" });
      if (url.pathname.endsWith("/threads_publish"))
        return Response.json({ id: "333" });
      throw Error("unexpected request");
    }),
  );
});
afterEach(() => {
  db.exec("ROLLBACK TO test_case; RELEASE test_case");
  vi.unstubAllGlobals();
});
async function start() {
  const url = new URL(
    (
      await beginThreadsConnection(env, "owner-test", "session")
    ).authorizationUrl,
  );
  expect(url.origin).toBe("https://threads.com");
  return url.searchParams.get("state")!;
}
const complete = (s: string) =>
  completeThreadsConnection(env, "owner-test", "session", s, "code");
it("pins the Threads destination and binds the one-time authorization to the owner session", async () => {
  const state = await start();
  await expect(
    completeThreadsConnection(env, "owner-test", "other", state, "code"),
  ).rejects.toThrow("threads_invalid_state");
  authorizedId = "222";
  await expect(complete(state)).rejects.toThrow("threads_account_mismatch");
  await expect(complete(state)).rejects.toThrow("threads_invalid_state");
  expect((await threadsConnectionSummary(env, true)).ready).toBe(false);
});
it("rotates the encrypted grant before expiry, and invalidates revoked publishing access", async () => {
  await complete(await start());
  expect(await threadsConnectionSummary(env, true)).toMatchObject({
    accountId: "111",
    ready: true,
  });
  expect(
    await resolveThreadsPublishingAccount(env, "another_project"),
  ).toBeNull();
  expect(secrets.size).toBe(1);
  expect([...secrets.values()][0]).not.toContain("long-token");
  db.prepare("UPDATE threads_social_grants SET expires_at=?").run(
    Date.now() + 3600000,
  );
  const oldReference = [...secrets.keys()][0];
  await refreshThreadsIfDue(env);
  expect(secrets.size).toBe(1);
  expect(secrets.has(oldReference)).toBe(false);
  expect(
    (await resolveThreadsPublishingAccount(env, project))?.accessToken,
  ).toBe("refreshed-token");
  canPublish = false;
  await expect(verifyThreadsConnection(env)).rejects.toThrow(
    "threads_access_denied",
  );
  expect((await threadsConnectionSummary(env, true)).ready).toBe(false);
  await disconnectThreadsConnection(env);
  expect(secrets.size).toBe(0);
  expect(await resolveThreadsPublishingAccount(env, project)).toBeNull();
});
it("uses separate provider requests for text, photo and video containers and publication", async () => {
  const account = { accountId: "111", accessToken: "test" };
  for (const [media, imageUrl, videoUrl] of [
    ["TEXT", null, null],
    ["IMAGE", "https://example.test/test.jpg", null],
    ["VIDEO", null, "https://example.test/test.mp4"],
  ]) {
    expect(
      await createThreadsContainer(account, {
        caption: "test",
        imageUrl,
        videoUrl,
        replyControl: "followers_only",
        altText: imageUrl || videoUrl ? "An approved description" : null,
      }),
    ).toBe("222");
    const [, options] = vi.mocked(fetch).mock.calls.at(-1)!;
    const sent = options!.body as URLSearchParams;
    expect(sent.get("media_type")).toBe(media);
    expect(sent.get("alt_text")).toBe(
      media === "TEXT" ? null : "An approved description",
    );
    expect(sent.get("reply_control")).toBe("followers_only");
  }
  await expect(
    createThreadsContainer(account, {
      caption: "Text",
      imageUrl: null,
      videoUrl: null,
      altText: "Wrong scope",
    }),
  ).rejects.toThrow("threads_invalid_alt_text");
  await expect(
    createThreadsContainer(account, {
      caption: "Text",
      imageUrl: null,
      videoUrl: null,
      replyControl: "invalid",
    }),
  ).rejects.toThrow("threads_invalid_reply_control");
  expect(await readThreadsContainer(account, "222")).toBe("FINISHED");
  expect(await publishThreadsContainer(account, "222")).toBe("333");
});
