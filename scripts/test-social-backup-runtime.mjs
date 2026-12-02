import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

// Exercise the native R2 binding offline. Project rows and D1 status updates use a synthetic database.
const worker = `
import {createSocialStudioBackup, verifiedSocialBackupObject} from './cloudflare/workers/api/src/socialStudioBackup';
export default {async fetch(request, env) {
  const DB = {prepare:()=>({bind:()=>({run:async()=>({}), all:async()=>({results:[]})})})};
  const backup = await createSocialStudioBackup({DB, FILES:env.FILES}, 'synthetic', 'test', 'configuration');
  const {objects} = await env.FILES.list();
  const file = await verifiedSocialBackupObject(env.FILES, objects[0].key, backup.sha256, backup.byteSize);
  const document = await file.json();
  return Response.json({status:backup.status, project:document.projectId, format:document.format});
}};`;
const {outputFiles} = await build({stdin:{resolveDir:process.cwd(), contents:worker},
  platform:"browser", format:"esm", bundle:true, external:["node:*"], write:false});
const runtime = new Miniflare(convertV4MiniflareOptions({workers:[{name:"backup-test", modules:true, script:outputFiles[0].text,
  compatibilityDate:"2026-10-09", compatibilityFlags:["nodejs_compat"], r2Buckets:["FILES"]}]}));
try {
  const response = await runtime.dispatchFetch("http://localhost/");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {status:"verified", project:"synthetic", format:"avyron-social-studio-backup"});
  console.log("Local workerd/R2 creation, HEAD checksum, version and JSON recovery passed.");
} finally {
  await runtime.dispose();
}
