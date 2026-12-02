import { constants, copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll } from "vitest";

// Each serial suite owns its template and working file. Callers close each
// connection in afterEach before the next test opens its independent copy.
export function migratedDatabaseFixture() {
  let directory: string;
  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), "avyron-d1-fixture-"));
    const source = new DatabaseSync(":memory:");
    try {
      const migrations = "cloudflare/d1/migrations";
      for (const name of readdirSync(migrations).filter(file => file.endsWith(".sql")).sort())
        source.exec(readFileSync(join(migrations, name), "utf8"));
      source.prepare("VACUUM INTO ?").run(join(directory, "template.sqlite"));
    } finally { source.close(); }
  });
  afterAll(() => { if (directory) rmSync(directory, { recursive:true, force:true }); });
  return () => {
    const path = join(directory, "case.sqlite");
    copyFileSync(join(directory, "template.sqlite"), path, constants.COPYFILE_FICLONE);
    const db = new DatabaseSync(path);
    db.exec("PRAGMA journal_mode=MEMORY; PRAGMA synchronous=OFF; PRAGMA foreign_keys=ON");
    return db;
  };
}
