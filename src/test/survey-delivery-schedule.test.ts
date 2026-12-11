import { createRequire } from "node:module";
import { expect, it } from "vitest";
import { hasDueSurveyAi, shouldQueueSurveyDelivery } from "../../cloudflare/workers/api/src/surveys/deliverySchedule";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

it("queues due events and expired leases, and preserves delivery on a database error", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const db = { prepare: (sql: string) => ({ bind: (...args: number[]) => ({
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
  }) }) } as unknown as D1Database;
  try {
    expect(await shouldQueueSurveyDelivery(db)).toBe(true);
    sqlite.exec("CREATE TABLE outbox_events(event_type TEXT,status TEXT,available_at INTEGER,locked_at INTEGER)");
    const at = 600000;
    expect(await shouldQueueSurveyDelivery(db, at)).toBe(false);
    const insert = sqlite.prepare("INSERT INTO outbox_events VALUES(?,?,?,?)");
    insert.run("other", "pending", at, null);
    insert.run("survey.completed", "pending", at + 1, null);
    insert.run("survey.completed", "processing", 0, at - 300000);
    expect(await shouldQueueSurveyDelivery(db, at)).toBe(false);
    expect(await shouldQueueSurveyDelivery(db, at + 1)).toBe(true);
    sqlite.exec("DELETE FROM outbox_events WHERE status='pending'");
    expect(await shouldQueueSurveyDelivery(db, at + 1)).toBe(true);
  } finally { sqlite.close(); }
});


it("skips disabled survey AI and recovers due work at the lease boundary", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const db = { prepare: (sql: string) => ({ bind: (...args: number[]) => ({
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
  }) }) } as unknown as D1Database;
  try {
    sqlite.exec(`CREATE TABLE survey_settings(id TEXT,ai_enabled INTEGER);
      INSERT INTO survey_settings VALUES('global',0);
      CREATE TABLE outbox_events(event_type TEXT,status TEXT,available_at INTEGER,locked_at INTEGER,attempts INTEGER);
      INSERT INTO outbox_events VALUES('survey.ai_requested','processing',0,100000,2)`);
    const at = 1_000_000;
    expect(await hasDueSurveyAi(db, at)).toBe(false);
    sqlite.exec("UPDATE survey_settings SET ai_enabled=1");
    expect(await hasDueSurveyAi(db, at - 1)).toBe(false);
    expect(await hasDueSurveyAi(db, at)).toBe(true);
    sqlite.exec("UPDATE outbox_events SET attempts=3");
    expect(await hasDueSurveyAi(db, at)).toBe(false);
  } finally { sqlite.close(); }
});
