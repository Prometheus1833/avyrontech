// Run with Node 22 against a local test Worker bound to a disposable auth database.
// Set STUDIO_WORKER_PORT, STUDIO_PUBLISHABLE_KEY and STUDIO_SESSION_A/B in the
// environment. Each test account must already have its own empty or populated workspace.
// Only generated documents are written and removed. Session values stay on loopback.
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

function documents(token, method, id, body) {
  const url = new URL(endpoint);
  url.searchParams.set('select', 'id,owner_id,title,body,revision');
  if (id) url.searchParams.set('id', 'eq.' + id);
  return request(url, {
    method,
    headers: { apikey: key, authorization: 'Bearer ' + token, 'content-type': 'application/json', prefer: 'return=representation' },
    body: body && JSON.stringify(body),
  });
}

const fixtures = sessions.map(session => {
  const id = randomUUID();
  return { session, data: { id, title: 'Studio HTTP test ' + id, body: 'Document de test ' + id } };
});
const attempted = [];
try {
  for (const fixture of fixtures) {
    fixture.token = await exchange(fixture.session);
    attempted.push(fixture);
    const rows = await documents(fixture.token, 'POST', null, fixture.data);
    assert.equal(rows.length, 1, 'Expected one new document');
    fixture.owner = rows[0].owner_id;
    assert(typeof fixture.owner === 'string' && fixture.owner.length > 0, 'Missing document owner');
  }
  assert(fixtures[0].owner !== fixtures[1].owner, 'Sessions must belong to distinct owners');
  for (const [index, fixture] of fixtures.entries()) {
    const { id } = fixture.data;
    const other = fixtures[1 - index];
    const visible = await documents(other.token, 'GET', id);
    assert(Array.isArray(visible) && visible.length === 0, 'Document visible to another client');
    const changed = await documents(other.token, 'PATCH', id, { body: 'Cross-account test' });
    assert(Array.isArray(changed) && changed.length === 0, 'Document writable by another client');
    const rows = await documents(fixture.token, 'GET', id);
    assert.deepEqual(rows, [{ ...fixture.data, owner_id: fixture.owner, revision: 1 }], 'Owner could not reopen original document');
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
console.log('PASS: save, reopen, cross-account isolation and cleanup for two Studio clients.');
