// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { normalizeLoginPhone, loginPhoneMatch } from "../../cloudflare/workers/api/src/authPolicy";

describe("customer and staff phone identifiers", () => {
  it("treats Romanian local and international formats as the same number", () => {
    expect(normalizeLoginPhone("0722 123 456")).toBe("40722123456");
    expect(normalizeLoginPhone("+40 (722) 123-456")).toBe("40722123456");
    expect(normalizeLoginPhone("0040 722 123 456")).toBe("40722123456");
    expect(normalizeLoginPhone("0044 20 7946 0958")).toBe("442079460958");
  });

  it("rejects malformed input", () => {
    expect(normalizeLoginPhone("admin@example.com")).toBeNull();
    expect(normalizeLoginPhone("123")).toBeNull();
    expect(normalizeLoginPhone("++40722123456")).toBeNull();
    expect(normalizeLoginPhone("+0722123456")).toBeNull();
    expect(normalizeLoginPhone("0000000000")).toBeNull();
  });

  it("finds all exact profile matches across display formats without a suffix match", () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec("CREATE TABLE profiles(phone TEXT)");
      const insert = db.prepare("INSERT INTO profiles VALUES (?)");
      for (const phone of ["+40 (722) 123-456", "0040 722 123 456", "0722 123 456", "40722123456",
        "+44 20 7946 0958", "10722123456", "0722 123 456 ext 9", null]) insert.run(phone);
      const find = (input: string) => {
        const match = loginPhoneMatch(normalizeLoginPhone(input)!);
        return db.prepare(`SELECT rowid AS id FROM profiles WHERE ${match.sql} ORDER BY id`)
          .all(...match.numbers).map(row => row.id);
      };
      expect(find("0722123456")).toEqual([1, 2, 3, 4]);
      expect(find("00442079460958")).toEqual([5]);
      expect(find("0722123457")).toEqual([]);
    } finally {
      db.close();
    }
  });
});
