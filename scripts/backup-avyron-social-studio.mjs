import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { values } = parseArgs({options: {
  out: {type:"string"}, incremental: {type:"boolean"}, list: {type:"boolean"},
  restore: {type:"string"}, file: {type:"string"},
}});
if ([values.incremental, values.list, values.restore].filter(Boolean).length > 1
    || (values.file !== undefined && !values.restore) || values.file === "" || values.restore === "")
  throw Error("Choose one backup or restore operation");
const outputRoot = values.out ? resolve(values.out) : join(repositoryRoot, ".backups", "avyron-social-studio");
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
process.umask(0o077);
const skillRoot = join(homedir(), ".codex", "skills", "avyron-social-studio");

const sources = [
  join(repositoryRoot, "config", "avyron-social-studio.json"),
  join(repositoryRoot, "docs", "AVYRON_SOCIAL_STUDIO_BACKUP.md"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0042_avyron_social_orchestration.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0043_social_studio_free_credit_policy.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0044_social_audience_optimizer.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0045_social_studio_library_backup.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0046_social_facebook_canonical_links.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0050_social_remote_models.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0051_social_friend_requests_admin_only.sql"),
  join(repositoryRoot, "cloudflare", "d1", "migrations", "0052_social_follow_back_admin_only.sql"),
  join(repositoryRoot, "cloudflare", "workers", "api", "src", "aiProjects.ts"),
  join(repositoryRoot, "cloudflare", "workers", "api", "src", "socialStudioScheduler.ts"),
  join(repositoryRoot, "cloudflare", "workers", "api", "src", "socialStudioBackup.ts"),
  join(repositoryRoot, "cloudflare", "workers", "api", "src", "socialAudienceOptimizer.ts"),
  join(repositoryRoot, "src", "lib", "aiProjectsApi.ts"),
  join(repositoryRoot, "src", "pages", "intern", "AiProjectPage.tsx"),
  join(repositoryRoot, "src", "test", "social-studio-scheduler.test.ts"),
  join(repositoryRoot, "src", "test", "social-studio-backup.test.ts"),
  join(repositoryRoot, "src", "test", "social-audience-optimizer.test.ts"),
  join(skillRoot, "SKILL.md"),
  join(skillRoot, "references", "platform-playbook.md"),
  join(skillRoot, "references", "avyron-os-integration.md"),
];

async function* entries() {
  for (const source of sources) {
    const path = source.startsWith(skillRoot)
      ? join("codex-skill", relative(skillRoot, source))
      : join("repository", relative(repositoryRoot, source));
    if (await realpath(source) !== source) throw Error("Backup source is a symbolic link");
    yield { path, bytes: await readFile(source) };
  }
}

const git = (...args) => spawnSync("git", args, { cwd: repositoryRoot, encoding: "utf8" }).stdout.trim();
const manifest = {
  format: "avyron-social-studio-local-backup",
  schemaVersion: 1,
  createdAt: new Date().toISOString(),
  repository: basename(repositoryRoot),
  git: { head: git("rev-parse", "HEAD"), branch: git("branch", "--show-current"), dirty: Boolean(git("status", "--porcelain")) },
  exclusions: ["access tokens", "refresh tokens", "cookies", "browser sessions", "connector secrets", "private messages"],
};
await mkdir(outputRoot, {recursive: true, mode: 0o700});
const archive = join(outputRoot, "social-studio.sqlite");
if (values.incremental) {
  const { archiveSnapshot } = await import("./social-studio-archive.mjs");
  console.log(JSON.stringify(await archiveSnapshot(archive, manifest, entries())));
} else if (values.list) {
  const { listSnapshots } = await import("./social-studio-archive.mjs");
  console.log(JSON.stringify(listSnapshots(archive), null, 2));
} else if (values.restore) {
  const { restoreSnapshot } = await import("./social-studio-archive.mjs");
  console.log(await restoreSnapshot(archive, values.restore, outputRoot, values.file));
} else {
  const staging = await mkdtemp(join(outputRoot, ".pending-"));
  const files = [];
  try {
    for await (const { path, bytes } of entries()) {
      const output = join(staging, path);
      await mkdir(dirname(output), {recursive: true});
      await writeFile(output, bytes);
      const checksum = createHash("sha256").update(bytes).digest("hex");
      if (createHash("sha256").update(await readFile(output)).digest("hex") !== checksum)
        throw Error("Backup checksum mismatch");
      files.push({path, bytes: bytes.length, sha256: checksum});
    }
    await writeFile(join(staging, "manifest.json"), JSON.stringify({...manifest, files}, null, 2) + "\n");
    await writeFile(join(staging, "checksums.sha256"), files.map(file => file.sha256 + "  " + file.path).join("\n") + "\n");
    const destination = join(outputRoot, timestamp + "-" + randomUUID());
    await rename(staging, destination);
    console.log(destination);
  } catch (error) {
    await rm(staging, {recursive: true, force: true});
    throw error;
  }
}
