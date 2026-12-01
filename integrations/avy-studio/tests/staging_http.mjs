import assert from 'node:assert/strict';

const required = name => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('Missing ' + name);
  return value;
};
const port = Number(required('STUDIO_WORKER_PORT'));
assert(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid test Worker port');
export const key = required('STUDIO_PUBLISHABLE_KEY');
assert(key.startsWith('sb_publishable_'), 'Expected a publishable key');
export const sessions = ['STUDIO_SESSION_A', 'STUDIO_SESSION_B'].map(required);
assert(sessions[0] !== sessions[1], 'Two distinct test sessions are required');
export const project = 'https://rwfnnjftbcykcapymvbu.supabase.co';

export async function request(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000), redirect: 'error' });
  if (!response.ok) throw new Error(options.method + ' ' + new URL(url).pathname + ' returned HTTP ' + response.status);
  return response.json();
}

export async function exchange(session) {
  const data = await request('http://127.0.0.1:' + port + '/api/auth/studio-token', {
    method: 'POST', headers: { authorization: 'Bearer ' + session },
  });
  assert(typeof data.access_token === 'string' && data.access_token.length > 0, 'Missing Studio token');
  return data.access_token;
}
