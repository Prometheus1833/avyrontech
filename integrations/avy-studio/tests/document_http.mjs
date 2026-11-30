// Run with Node 22 against a local test Worker bound to a disposable auth database.
// Set STUDIO_WORKER_PORT, STUDIO_PUBLISHABLE_KEY and STUDIO_SESSION_A/B in the
// environment. Use dedicated staging accounts. First save provisions their personal workspaces.
// Generated documents are removed; personal workspaces are retained. Session values stay on loopback.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const required = name => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('Missing ' + name);
  return value;
};
const port = Number(required('STUDIO_WORKER_PORT'));
assert(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid test Worker port');
const key = required('STUDIO_PUBLISHABLE_KEY');
assert(key.startsWith('sb_publishable_'), 'Expected a publishable key');
const sessions = ['STUDIO_SESSION_A', 'STUDIO_SESSION_B'].map(required);
assert(sessions[0] !== sessions[1], 'Two distinct test sessions are required');
const endpoint = 'https://rwfnnjftbcykcapymvbu.supabase.co/rest/v1/avy_studio_client_documents';

async function request(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000), redirect: 'error' });
  if (!response.ok) throw new Error(options.method + ' ' + new URL(url).pathname + ' returned HTTP ' + response.status);
  return response.json();
}

async function exchange(session) {
  const data = await request('http://127.0.0.1:' + port + '/api/auth/studio-token', {
    method: 'POST', headers: { authorization: 'Bearer ' + session },
  });
  assert(typeof data.access_token === 'string' && data.access_token.length > 0, 'Missing Studio token');
  return data.access_token;
}

function documents(token, method, id, body, revision) {
  const url = new URL(endpoint);
  url.searchParams.set('select', 'id,owner_id,title,body,revision');
  url.searchParams.set('id', 'eq.' + id);
  if (revision !== undefined) url.searchParams.set('revision', 'eq.' + revision);
  return request(url, {
    method,
    headers: { apikey: key, authorization: 'Bearer ' + token, 'content-type': 'application/json', prefer: 'return=representation' },
    body: body && JSON.stringify(body),
  });
}

function history(token, id) {
  const url = new URL('avy_studio_document_history', endpoint);
  url.search = new URLSearchParams({
    document_id: 'eq.' + id, select: 'title,body,revision', order: 'revision.desc', limit: '3',
  });
  return request(url, { method: 'GET', headers: { apikey: key, authorization: 'Bearer ' + token } });
}

const fixtures = sessions.map(session => {
  const id = randomUUID();
  return { session, data: { id, title: 'Studio HTTP test ' + id, body: 'Document de test ' + id } };
});
const attempted = [];
try {
  for (const fixture of fixtures) {
    fixture.token = await exchange(fixture.session);
    // Supply the same account UUID as the portal. The Data API verifies the JWT.
    const claims = JSON.parse(Buffer.from(fixture.token.split('.')[1], 'base64url').toString('utf8'));
    assert.match(claims.sub, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, 'Missing Studio account UUID');
    fixture.owner = claims.sub;
  }
  assert.notEqual(fixtures[0].owner, fixtures[1].owner, 'Sessions must belong to distinct owners');
  for (const fixture of fixtures) {
    const { id, title, body } = fixture.data;
    const url = new URL('rpc/avy_studio_create_document', endpoint);
    url.searchParams.set('select', 'id,owner_id,title,body,revision');
    const options = {
      method: 'POST',
      headers: { apikey: key, authorization: 'Bearer ' + fixture.token, 'content-type': 'application/json' },
      body: JSON.stringify({ p_id: id, p_owner: fixture.owner, p_title: title, p_body: body }),
    };
    attempted.push(fixture);
    const expected = [{ ...fixture.data, owner_id: fixture.owner, revision: 1 }];
    assert.deepEqual(await request(url, options), expected, 'First save failed');
    assert.deepEqual(await request(url, options), expected, 'Retry changed the document');
  }
  for (const [index, fixture] of fixtures.entries()) {
    const { id } = fixture.data;
    const other = fixtures[1 - index];
    const visible = await documents(other.token, 'GET', id);
    assert(Array.isArray(visible) && visible.length === 0, 'Document visible to another client');
    const changed = await documents(other.token, 'PATCH', id, { body: 'Cross-account test' });
    assert(Array.isArray(changed) && changed.length === 0, 'Document writable by another client');
    const rows = await documents(fixture.token, 'GET', id);
    assert.deepEqual(rows, [{ ...fixture.data, owner_id: fixture.owner, revision: 1 }], 'Owner could not reopen original document');
    const edited = { body: 'Revizia a doua ' + id };
    const expected = [{ ...rows[0], ...edited, revision: 2 }];
    assert.deepEqual(await documents(fixture.token, 'PATCH', id, edited, 1), expected, 'Owner edit failed');
    assert.deepEqual(await documents(fixture.token, 'PATCH', id, { body: 'Stale draft' }, 1), [], 'Stale edit accepted');
    assert.deepEqual(await documents(fixture.token, 'GET', id), expected, 'Saved revision changed');
    const token = await exchange(fixture.session);
    const { title, body } = fixture.data;
    const original = { title, body, revision: 1 };
    assert.deepEqual(await history(token, id), [original], 'Original revision missing');
    assert.deepEqual(await history(await exchange(other.session), id), [], 'History visible to another client');

    const restoreUrl = new URL('rpc/avy_studio_restore_document_revision', endpoint);
    restoreUrl.searchParams.set('select', 'id,owner_id,title,body,revision');
    const restoreOptions = {
      method: 'POST',
      headers: { apikey: key, authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ p_document_id: id, p_source_revision: 1, p_expected_revision: 2 }),
    };
    const restored = [{ ...rows[0], revision: 3 }];
    assert.deepEqual(await request(restoreUrl, restoreOptions), restored, 'Restore failed');
    assert.deepEqual(await request(restoreUrl, restoreOptions), [], 'Repeated restore changed the document');
    assert.deepEqual(await documents(token, 'GET', id), restored, 'Could not reopen restored document');
    assert.deepEqual(await history(token, id), [{ title, ...edited, revision: 2 }, original], 'Restore lost history');
    assert.deepEqual(await documents(token, 'DELETE', id, undefined, 2), [], 'Stale revision was deleted');
    assert.deepEqual(await documents(token, 'GET', id), restored, 'Stale deletion changed the document');
    assert.deepEqual(await documents(token, 'DELETE', id, undefined, 3), restored, 'Current revision was not deleted');
    assert.deepEqual(await documents(token, 'GET', id), [], 'Deleted document still visible');
    assert.deepEqual(await history(token, id), [], 'Deleted document history still visible');
  }
} finally {
  const results = await Promise.allSettled(attempted.map(async ({ session, data }) => {
    const token = await exchange(session);
    await documents(token, 'DELETE', data.id);
    assert.deepEqual(await documents(token, 'GET', data.id), []);
  }));
  const failed = results.flatMap((result, index) => result.status === 'rejected' ? [attempted[index].data.id] : []);
  if (failed.length) throw new Error('Check cleanup of test documents ' + failed.join(', '));
}
console.log('PASS: first save, retry, edit, stale revision, reopen, private history, restore, revision-checked deletion, cross-account isolation and cleanup for two Studio clients.');
