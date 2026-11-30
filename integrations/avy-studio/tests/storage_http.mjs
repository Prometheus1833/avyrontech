// Run only against the dedicated Studio project with two disposable AVYRON sessions.
// Requires the configured private budget and a bucket accepting text/plain.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { exchange, key, project, sessions } from './staging_http.mjs';

const bucket = 'avy-studio-clients';
const accounts = [];
for (const session of sessions) {
  const token = await exchange(session);
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  assert.match(claims.sub, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  accounts.push({ session, owner: claims.sub, id: randomUUID() });
}
assert.notEqual(accounts[0].owner, accounts[1].owner, 'Two distinct test accounts required');

async function call(account, path, method = 'GET', body, headers = {}) {
  const token = await exchange(account.session);
  const response = await fetch(project + path, {
    method, body, redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { authorization: 'Bearer ' + token, apikey: key, ...headers },
  });
  assert(response.ok, method + ' ' + path.split('?')[0] + ' returned HTTP ' + response.status);
  return response;
}
async function rpc(account, name, args) {
  const result = await (await call(account, '/rest/v1/rpc/' + name, 'POST', JSON.stringify(args),
    { 'content-type': 'application/json' })).json();
  const row = Array.isArray(result) ? result[0] : result;
  assert.equal(row?.request_id, account.id);
  return row;
}
const sync = account => rpc(account, 'avy_studio_sync_file', { p_request: account.id });
const attempted = [];
try {
  for (const account of accounts) {
    await call(account, '/rest/v1/avy_studio_workspaces?on_conflict=owner_id', 'POST',
      JSON.stringify({ owner_id: account.owner, display_name: 'Workspace' }),
      { 'content-type': 'application/json', prefer: 'resolution=ignore-duplicates,return=minimal' });
    const data = Buffer.from('Fișier de test ' + account.id);
    const args = { p_request: account.id, p_name: account.id + '.txt', p_size: data.length };
    attempted.push(account);
    const reserved = await rpc(account, 'avy_studio_reserve_file', args);
    assert.equal(reserved.state, 'reserved');
    assert.equal(reserved.object_name, account.owner + '/' + account.id);
    assert.deepEqual(await rpc(account, 'avy_studio_reserve_file', args), reserved);
    await call(account, '/storage/v1/object/' + bucket + '/' + reserved.object_name, 'POST', data,
      { 'content-type': 'text/plain', 'x-upsert': 'false' });
    const ready = await sync(account);
    assert.equal(ready.state, 'ready');
    assert.equal(ready.charged_bytes, data.length);
    const download = await call(account, '/storage/v1/object/authenticated/' + bucket + '/' + ready.object_name);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), data);
  }
  for (const account of accounts) {
    const ids = accounts.map(a => a.id).join(',');
    const rows = await (await call(account, '/rest/v1/avy_studio_files?select=request_id&request_id=in.(' + ids + ')')).json();
    assert.deepEqual(rows, [{ request_id: account.id }], 'Unexpected file visibility');
  }
} finally {
  const cleanup = await Promise.allSettled(attempted.map(async account => {
    const rows = await (await call(account, '/rest/v1/avy_studio_files?select=state&request_id=eq.' + account.id)).json();
    if (!rows.length) return;
    const row = await sync(account);
    if (row.state === 'reserved') {
      console.warn('Unconfirmed reservation; verify after expiry:', account.id);
      return;
    }
    if (row.state !== 'released') {
      await call(account, '/storage/v1/object/' + bucket, 'DELETE',
        JSON.stringify({ prefixes: [account.owner + '/' + account.id] }), { 'content-type': 'application/json' });
      assert.equal((await sync(account)).state, 'released');
    }
  }));
  const failed = cleanup.flatMap((result, i) => result.status === 'rejected' ? [attempted[i].id] : []);
  if (failed.length) throw new Error('Check cleanup of test files: ' + failed.join(', '));
}
console.log('PASS private Storage reservation, bytes, two-account visibility, deletion and quota release.');
