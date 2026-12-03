// Prepare one verified configuration snapshot for a separately authorized transfer.
import { createHash, X509Certificate } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, open, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import { restoreSnapshot } from "./social-studio-archive.mjs";

const {values} = parseArgs({options:{
  archive:{type:"string"}, snapshot:{type:"string"}, certificate:{type:"string"},
  fingerprint:{type:"string"}, out:{type:"string"},
}});
if (Object.values(values).length !== 5 || !Object.values(values).every(Boolean))
  throw Error("Supply --archive, --snapshot, --certificate, --fingerprint and --out");
process.umask(0o077);
const pem = await readFile(values.certificate);
const certificate = new X509Certificate(pem);
const fingerprint = values.fingerprint.replaceAll(":", "").toLowerCase();
if (!/^[a-f0-9]{64}$/.test(fingerprint) || certificate.fingerprint256.replaceAll(":", "").toLowerCase() !== fingerprint)
  throw Error("Recipient certificate fingerprint mismatch");
if (Date.parse(certificate.validFrom) > Date.now() || Date.parse(certificate.validTo) <= Date.now()
  || certificate.publicKey.asymmetricKeyType !== "rsa" || certificate.publicKey.asymmetricKeyDetails.modulusLength < 2048)
  throw Error("A currently valid RSA certificate of at least 2048 bits is required");
const openssl = process.env.OPENSSL_BIN || "openssl";
if (!/^OpenSSL 3\./.test(execFileSync(openssl, ["version"], {encoding:"utf8"})))
  throw Error("Select an OpenSSL 3 executable with OPENSSL_BIN");
const work = await mkdtemp(join(tmpdir(), "avyron-backup-export-"));
let destination;
try {
  const snapshot = await restoreSnapshot(values.archive, values.snapshot, work);
  const db = new DatabaseSync(values.archive, {readOnly:true});
  try {
    const row = db.prepare("SELECT manifest FROM snapshots WHERE id=?").get(values.snapshot);
    await writeFile(join(snapshot, "manifest.json"), row.manifest, {flag:"wx"});
  } finally { db.close(); }
  // Serialize the same parsed certificate that was pinned, regardless of changes to its source file.
  const recipient = join(work, "recipient.pem");
  await writeFile(recipient, certificate.toString());
  const tarball = join(work, "snapshot.tar.gz");
  execFileSync("tar", ["-czf",tarball,"-C",snapshot,"."]);
  destination = await mkdtemp(join(resolve(values.out), "avyron-export-"));
  const file = join(destination, "snapshot.cms");
  execFileSync(openssl, ["cms","-encrypt","-binary","-aes-256-gcm","-outform","DER",
    "-in",tarball,"-out",file,"-recip",recipient,"-keyopt","rsa_padding_mode:oaep","-keyopt","rsa_oaep_md:sha256"]);
  const hash = createHash("sha256");
  const handle = await open(file, "r");
  try {
    for await (const chunk of handle.createReadStream({autoClose:false})) hash.update(chunk);
  } finally { await handle.close(); }
  await writeFile(join(destination,"checksums.sha256"), hash.digest("hex") + "  snapshot.cms\n", {flag:"wx"});
  console.log(destination);
} catch (error) {
  if (destination) await rm(destination, {recursive:true,force:true});
  throw error;
} finally {
  await rm(work, {recursive:true,force:true});
}
