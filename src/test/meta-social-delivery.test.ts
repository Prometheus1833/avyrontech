// @vitest-environment node
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import type { SQLInputValue, DatabaseSync as Sqlite } from "node:sqlite";
import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  expect,
  it,
  vi,
} from "vitest";
import {
  cancelMetaDelivery,
  drainMetaDeliveries,
  scheduleMetaDelivery,
} from "../../cloudflare/workers/api/src/metaSocialDelivery";
import type { Env } from "../../cloudflare/workers/api/src/types";
const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite",
) as typeof import("node:sqlite");
const resolveAccount = vi.hoisted(() => vi.fn());
vi.mock(
  "../../cloudflare/workers/api/src/metaSocialConnection",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../cloudflare/workers/api/src/metaSocialConnection")
    >()),
    resolveMetaPublishingAccount: resolveAccount,
  }),
);
let db: Sqlite, env: Env;
const project = "aip_avyron_web",
  stamp = 1700000000000;
const schedule = (
  channel: "instagram" | "facebook",
  imageUrl?: string,
  replaceDeliveryId?: string,
) =>
  scheduleMetaDelivery(env, project, "item", "manager", {
    channel,
    imageUrl,
    replaceDeliveryId,
    accountId: "12345",
    scheduledAt: stamp,
    expectedUpdatedAt: 12,
    confirmed: true,
  });
const rows = () =>
  db
    .prepare(
      "SELECT channel,status,error_code,external_id FROM meta_social_deliveries ORDER BY channel",
    )
    .all();
beforeAll(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  for (const name of readdirSync("cloudflare/d1/migrations")
    .filter((n) => n.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("cloudflare/d1/migrations/" + name, "utf8"));
  db.exec(`INSERT INTO users(id,email,password_hash,email_verified,created_at,updated_at) VALUES('manager','manager@example.test','synthetic',1,1,1);
    INSERT INTO ai_content_items(id,project_id,format,objective,channels_json,title,caption,status,approved_by,approved_at,expires_at,created_at,updated_at)
    VALUES('item','aip_avyron_web','post','visibility','["facebook","instagram"]','Test feed','Approved exact copy','approved','manager',10,1700100000000,1699999999000,12)`);
  class Statement {
    values: SQLInputValue[] = [];
    constructor(readonly sql: string) {}
    bind(...args: SQLInputValue[]) {
      this.values = args;
      return this;
    }
    async first() {
      return db.prepare(this.sql).get(...this.values) || null;
    }
    async all() {
      return { results: db.prepare(this.sql).all(...this.values) };
    }
    async run() {
      return { meta: db.prepare(this.sql).run(...this.values) };
    }
  }
  env = {
    META_SOCIAL_APP_ID: "123",
    META_SOCIAL_APP_SECRET: "test",
    META_SOCIAL_PAGE_ID: "12345",
    META_SOCIAL_INSTAGRAM_ID: "13579",
    MFA_ENCRYPTION_KEY: "test".repeat(10),
    DB: { prepare: (sql: string) => new Statement(sql) },
  } as unknown as Env;
});
afterAll(() => db.close());
beforeEach(() => {
  db.exec("BEGIN");
  vi.useFakeTimers();
  vi.setSystemTime(stamp);
  resolveAccount.mockResolvedValue({
    accountId: "12345",
    accessToken: "mock",
    graphVersion: "v25.0",
  });
});
afterEach(() => {
  db.exec("ROLLBACK");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("publishes each placement once and waits for all channels before completing the item", async () => {
  const send = vi.fn(async (url: URL, init: RequestInit) => {
    expect(init.headers).toEqual({ Authorization: "Bearer mock" });
    if (url.pathname.endsWith("/feed")) return Response.json({ id: "fb_1" });
    if (url.pathname.endsWith("/media")) return Response.json({ id: "789" });
    if (url.pathname.endsWith("/789"))
      return Response.json({ status_code: "FINISHED" });
    expect(url.pathname).toMatch(/media_publish$/);
    return Response.json({ id: "ig_2" });
  });
  vi.stubGlobal("fetch", send);
  const a = await schedule("facebook");
  expect(a.status).toBe("queued");
  expect(await schedule("facebook")).toEqual(a);
  await Promise.all([drainMetaDeliveries(env), drainMetaDeliveries(env)]);
  expect(rows()[0]).toMatchObject({ status: "published", external_id: "fb_1" });
  expect(
    db.prepare("SELECT status FROM ai_content_items WHERE id='item'").get()
      ?.status,
  ).toBe("approved");
  expect((await schedule("instagram")).error).toBe("instagram_image_required");
  expect(
    (await schedule("instagram", "https://example.test/a.jpg")).status,
  ).toBe("queued");
  await drainMetaDeliveries(env);
  expect(rows()[1]).toMatchObject({ status: "published", external_id: "ig_2" });
  expect(
    db.prepare("SELECT status FROM ai_content_items WHERE id='item'").get()
      ?.status,
  ).toBe("published");
  expect(send).toHaveBeenCalledTimes(4);
});
it("retains uncertain writes without replaying on another drain or schedule request", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("lost response")));
  await schedule("facebook");
  await drainMetaDeliveries(env);
  await drainMetaDeliveries(env);
  expect((await schedule("facebook")).status).toBe("reconcile");
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("rechecks approved revisions, account binding and cancellation before sending", async () => {
  vi.stubGlobal("fetch", vi.fn());
  const fb = await schedule("facebook");
  expect(await cancelMetaDelivery(env, project, fb.id!, "manager")).toBe(true);
  await drainMetaDeliveries(env);
  expect(rows()[0].status).toBe("cancelled");
  expect((await schedule("facebook")).error).toBe("placement_changed");
  const retry = await schedule("facebook", undefined, fb.id);
  resolveAccount.mockResolvedValue({ accountId: "wrong" });
  await drainMetaDeliveries(env);
  expect(rows()[0].error_code).toBe("meta_account_unavailable");
  resolveAccount.mockResolvedValue({ accountId: "12345" });
  await schedule("facebook", undefined, retry.id);
  db.exec("UPDATE ai_content_items SET updated_at=13 WHERE id='item'");
  await drainMetaDeliveries(env);
  expect(rows()[0].error_code).toBe("material_changed_or_ineligible");
  expect(fetch).not.toHaveBeenCalled();
});

it("waits for the existing Instagram container before publishing, and refuses unapproved drafts", async () => {
  let checks = 0;
  const graph = vi.fn(async (url: URL) => {
    if (url.pathname.endsWith("/media")) return Response.json({ id: "678" });
    if (url.pathname.endsWith("/678"))
      return Response.json({
        status_code: checks++ === 0 ? "IN_PROGRESS" : "FINISHED",
      });
    return Response.json({ id: "remote_ig" });
  });
  vi.stubGlobal("fetch", graph);
  db.exec("UPDATE ai_content_items SET status='draft' WHERE id='item'");
  expect(
    (await schedule("instagram", "https://example.test/a.jpg")).error,
  ).toBe("material_changed_or_ineligible");
  db.exec("UPDATE ai_content_items SET status='approved' WHERE id='item'");
  await schedule("instagram", "https://example.test/a.jpg");
  await drainMetaDeliveries(env);
  expect(rows()[0].status).toBe("processing");
  vi.setSystemTime(stamp + 15 * 60_000);
  await drainMetaDeliveries(env);
  expect(rows()[0].external_id).toBe("remote_ig");
  expect(
    graph.mock.calls.filter(([url]) => url.pathname.endsWith("/media")),
  ).toHaveLength(1);
});

it("requires reconfirmation after an explicit token rejection and reconciles stale claims", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ error: { code: 190 } }, { status: 400 })),
  );
  const fb = await schedule("facebook");
  await drainMetaDeliveries(env);
  expect(rows()[0]).toMatchObject({
    status: "blocked",
    error_code: "meta_publish_error_190",
  });
  expect((await schedule("facebook")).error).toBe("placement_changed");
  await schedule("facebook", undefined, fb.id);
  db.prepare(
    "UPDATE meta_social_deliveries SET status='sending',updated_at=?",
  ).run(stamp - 15 * 60000);
  await drainMetaDeliveries(env);
  expect(rows()[0]).toMatchObject({
    status: "reconcile",
    error_code: "interrupted_delivery",
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("skips D1 entirely without the required Meta bindings", async () => {
  const prepare = vi.fn();
  await drainMetaDeliveries({ DB: { prepare } } as unknown as Env);
  expect(prepare).not.toHaveBeenCalled();
});

it("checks editorial pause at scheduling, claim, and before publishing a prepared Instagram container", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => {
      if (url.pathname.endsWith("/media")) return Response.json({ id: "678" });
      if (url.pathname.endsWith("/678")) {
        db.exec("UPDATE ai_social_policies SET status='paused'");
        return Response.json({ status_code: "FINISHED" });
      }
      throw new Error("unexpected publication");
    }),
  );
  db.exec("UPDATE ai_social_policies SET status='paused'");
  expect((await schedule("facebook")).error).toBe(
    "material_changed_or_ineligible",
  );
  db.exec("UPDATE ai_social_policies SET status='active'");
  await schedule("facebook");
  db.exec("UPDATE ai_social_policies SET status='paused'");
  await drainMetaDeliveries(env);
  expect(rows()[0].status).toBe("blocked");
  expect(fetch).not.toHaveBeenCalled();
  db.exec("UPDATE ai_social_policies SET status='active'");
  await schedule("instagram", "https://example.test/a.jpg");
  await drainMetaDeliveries(env);
  expect(rows()[1].status).toBe("blocked");
  expect(fetch).toHaveBeenCalledTimes(2);
});
it("requires approval to remain valid through the next due cron and at dispatch even when cleanup has not run", async () => {
  vi.stubGlobal("fetch", vi.fn());
  const firstCron = Math.ceil(stamp / 900000) * 900000;
  db.prepare("UPDATE ai_content_items SET expires_at=? WHERE id='item'").run(
    firstCron,
  );
  expect((await schedule("facebook")).error).toBe(
    "material_changed_or_ineligible",
  );
  db.prepare(
    "UPDATE ai_content_items SET expires_at=?,created_at=? WHERE id='item'",
  ).run(firstCron + 86400000, firstCron - 3 * 86400000);
  expect((await schedule("facebook")).error).toBe(
    "material_changed_or_ineligible",
  );
  db.prepare("UPDATE ai_content_items SET created_at=? WHERE id='item'").run(
    stamp - 1000,
  );
  expect((await schedule("facebook")).status).toBe("queued");
  vi.setSystemTime(firstCron + 86400000);
  await drainMetaDeliveries(env);
  expect(rows()[0].error_code).toBe("material_changed_or_ineligible");
  expect(fetch).not.toHaveBeenCalled();
});
