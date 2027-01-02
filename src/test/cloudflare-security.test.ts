import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../cloudflare/workers/api/src/security";

describe("Cloudflare password hashing", () => {
  it("uses a versioned memory-hard format and verifies round trips", async () => {
    const legacy = await hashPassword("parolă de test 123");
    expect(legacy.startsWith("scrypt$16384$8$1$")).toBe(true);
    await expect(verifyPassword("parolă de test 123", legacy)).resolves.toBe(true);
    const hash = await hashPassword("parolă de test 123", "p5");

    expect(hash.split("$")).toHaveLength(6);
    expect(hash).toMatch(/^scrypt\$16384\$8\$5\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    await expect(verifyPassword("parolă de test 123", hash)).resolves.toBe(true);
    await expect(verifyPassword("altă parolă", hash)).resolves.toBe(false);
  });

  it("rejects malformed or intentionally weak stored hashes", async () => {
    await expect(verifyPassword("test", "invalid")).resolves.toBe(false);
    await expect(verifyPassword("test", "99999$c2FsdA==$aGFzaA==")).resolves.toBe(false);
    await expect(verifyPassword("test", "210000$c2FsdA==$aGFzaA==")).resolves.toBe(false);
  });
});

describe("Profile privilege escalation guard", () => {
  const source = readFileSync(resolve(process.cwd(), "cloudflare/workers/api/src/index.ts"), "utf8");

  it("keeps staff_role out of the patchable profile allowlist", () => {
    const allowlist = source.match(/const PROFILE_FIELDS = \[(.*?)\] as const;/s)?.[1] ?? "";
    expect(allowlist).not.toContain("staff_role");
    expect(allowlist).toContain("display_name");
  });

  it("rejects privileged fields on PUT /api/profile", () => {
    expect(source).toContain("PRIVILEGED_PROFILE_FIELDS");
    expect(source).toMatch(/PRIVILEGED_PROFILE_FIELDS\.some\(\(field\) => field in body\)/);
    expect(source).toContain("forbidden_field");
  });

  it("never lets the client send staff_role from the profile form", () => {
    const form = readFileSync(resolve(process.cwd(), "src/components/dashboard/ProfileTab.tsx"), "utf8");
    expect(form).toMatch(/const \{ staff_role: _ignoredRole, phone, \.\.\.details \} = form;/);
    expect(form).toContain('const safeForm = phone === (profile?.phone ?? "") ? details : { ...details, phone };');
    expect(form).toContain("cfAuth.updateProfile(safeForm");
    expect(form).not.toMatch(/updateProfile\(\s*form\s*\)/);
  });
});
