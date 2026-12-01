import { describe, expect, it } from "vitest";
import {
  buildSocialBackupDocument,
  SOCIAL_BACKUP_SCHEMA_VERSION,
  socialBackupObjectKey,
} from "../../cloudflare/workers/api/src/socialStudioBackup";

describe("Social Studio backup", () => {
  it("creates deterministic private object keys", () => {
    expect(socialBackupObjectKey("aip_avyron_web", "asb_123", Date.UTC(2026, 9, 3)))
      .toBe("ai-projects/aip_avyron_web/social-studio/backups/2026-10-03/asb_123.json");
  });

  it("records schema, row counts and sensitive-data exclusions", () => {
    const document = buildSocialBackupDocument("aip_avyron_web", "configuration", Date.UTC(2026, 9, 3), {
      project: [{ id: "aip_avyron_web" }],
      channels: [{ provider: "instagram", connection_status: "disconnected" }],
      designProfiles: [{ version: 3 }],
    });
    expect(document.schemaVersion).toBe(SOCIAL_BACKUP_SCHEMA_VERSION);
    expect(document.rowCounts).toEqual({ project: 1, channels: 1, designProfiles: 1 });
    expect(document.exclusions).toEqual(expect.arrayContaining(["connector_secrets", "connection_ids", "private_messages"]));
    expect(JSON.stringify(document.data)).not.toContain("access_token");
  });
});

it("validates R2 checksums and rechecks the version of historical downloads", async () => {
  const { verifiedSocialBackupObject } = await import("../../cloudflare/workers/api/src/socialStudioBackup");
  const { createHash } = await import("node:crypto");
  const bytes = new TextEncoder().encode("configuration");
  const digest = createHash("sha256").update(bytes).digest();
  const sum = digest.toString("base64url");
  function entry(version: string, contents = bytes, sha256?: Uint8Array) {
    return {version,size:contents.length,checksums:{sha256},body:new ReadableStream({start(controller){
      controller.enqueue(contents); controller.close();
    }})};
  }
  async function check(objects: ReturnType<typeof entry>[], expected = sum) {
    return verifiedSocialBackupObject({get:async()=>objects.shift() ?? null} as unknown as R2Bucket,"backup",expected,bytes.length);
  }
  expect(await check([entry("v1",bytes,digest)])).toBeTruthy();
  expect(await check([entry("v1",bytes,digest)],"wrong")).toBeNull();
  expect(await check([entry("old"),entry("old")])).toBeTruthy();
  expect(await check([entry("old"),entry("new")])).toBeNull();
  expect(await check([entry("old",new Uint8Array(bytes.length))])).toBeNull();
});
