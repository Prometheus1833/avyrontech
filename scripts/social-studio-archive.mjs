import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gzipSync, gunzipSync } from "node:zlib";

export const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const maxFileBytes = 32 * 1024 * 1024;

function validPath(path) {
  return typeof path === "string" && /^(repository|codex-skill)\//.test(path)
    && path === posix.normalize(path) && !path.includes("\\") && !path.includes("\0")
    && !path.endsWith("/");
}

function unpack(row, entry) {
  if (!row || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || entry.bytes > maxFileBytes)
    throw Error("Invalid archive entry");
  const bytes = gunzipSync(row.payload, { maxOutputLength: maxFileBytes });
  if (bytes.length !== entry.bytes || digest(bytes) !== entry.sha256)
    throw Error("Backup checksum mismatch");
  return bytes;
}

// One transaction makes a snapshot visible only after every payload passes readback.
export async function archiveSnapshot(filename, metadata, entries) {
  const db = new DatabaseSync(filename);
  try {
    db.exec("PRAGMA busy_timeout=10000; BEGIN IMMEDIATE");
    db.exec(`CREATE TABLE IF NOT EXISTS blobs (sha256 TEXT PRIMARY KEY, payload BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, manifest TEXT NOT NULL)`);
    const lookup = db.prepare("SELECT payload FROM blobs WHERE sha256=?");
    const insert = db.prepare("INSERT INTO blobs VALUES (?,?)");
    const files = [];
    let added = 0;
    for await (const { path, bytes } of entries) {
      if (!validPath(path) || bytes.length > maxFileBytes) throw Error("Invalid source file");
      const sha256 = digest(bytes);
      const entry = {path, bytes: bytes.length, sha256};
      if (!lookup.get(sha256)) {
        insert.run(sha256, gzipSync(bytes));
        added++;
      }
      unpack(lookup.get(sha256), entry);
      files.push(entry);
    }
    const paths = new Set(files.map(entry => entry.path));
    if (paths.size !== files.length) throw Error("Duplicate source path");
    for (const path of paths) {
      let parent = posix.dirname(path);
      while (parent !== ".") {
        if (paths.has(parent)) throw Error("File conflicts with source directory");
        parent = posix.dirname(parent);
      }
    }
    const id = randomUUID();
    db.prepare("INSERT INTO snapshots VALUES (?,?)").run(id, JSON.stringify({...metadata, files}));
    db.exec("COMMIT");
    return {snapshot: id, files: files.length, newBlobs: added};
  } finally {
    db.close();
  }
}

export function listSnapshots(filename) {
  const db = new DatabaseSync(filename, {readOnly: true});
  try {
    return db.prepare(`SELECT id, json_extract(manifest,'$.createdAt') AS createdAt,
      json_extract(manifest,'$.git.head') AS commitHash, json_array_length(manifest,'$.files') AS files
      FROM snapshots ORDER BY createdAt DESC, id`).all();
  } finally {
    db.close();
  }
}

export async function restoreSnapshot(filename, id, parent, selected) {
  const db = new DatabaseSync(filename, {readOnly: true});
  let target;
  try {
    const row = db.prepare("SELECT manifest FROM snapshots WHERE id=?").get(id);
    if (!row) throw Error("Unknown snapshot");
    const manifest = JSON.parse(row.manifest);
    if (manifest.schemaVersion !== 1 || manifest.format !== "avyron-social-studio-local-backup")
      throw Error("Unsupported backup format");
    const files = selected ? manifest.files.filter(entry => entry.path === selected) : manifest.files;
    if (!files.length) throw Error("No matching files");
    target = await mkdtemp(join(parent, "avyron-restore-"));
    const lookup = db.prepare("SELECT payload FROM blobs WHERE sha256=?");
    for (const entry of files) {
      if (!validPath(entry.path)) throw Error("Invalid restore path");
      const output = join(target, entry.path);
      const bytes = unpack(lookup.get(entry.sha256), entry);
      await mkdir(dirname(output), {recursive: true, mode: 0o700});
      await writeFile(output, bytes, {flag: "wx", mode: 0o600});
    }
    return target;
  } catch (error) {
    if (target) await rm(target, {recursive: true, force: true});
    throw error;
  } finally {
    db.close();
  }
}
