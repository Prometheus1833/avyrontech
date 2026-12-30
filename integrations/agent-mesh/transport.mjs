import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const path = '/v1/executor';
const maxBytes = 2 * 1024 * 1024;
const hash = (token) => createHash('sha256').update(token).digest('hex');
const operations = {
  heartbeat: 2,
  unavailable: 0,
  claim: 0,
  progress: 3,
  complete: 3,
  requestApproval: 2,
  reportError: 2,
};

function check(condition) {
  if (!condition) throw Error('rejected');
}

export function accessPolicy(team, audience, grantHash) {
  check(/^[a-z0-9][a-z0-9-]{0,62}$/.test(team) && typeof team === 'string');
  check([audience, grantHash].every((value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)));
  const issuer = 'https://' + team + '.cloudflareaccess.com';
  const keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
  return async (assertion, fingerprint) => {
    check(fingerprint === grantHash && typeof assertion === 'string');
    const { payload } = await jwtVerify(assertion, keys, {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat'],
    });
    check(payload.type === 'app');
    return true;
  };
}

async function parse(stream) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    check(size <= maxBytes);
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

// The trusted coordinator supplies one Access policy per local listener. No admin RPC.
export async function listenLocal({ enabled = false, executor, authorize, port = 0 }) {
  check(enabled === true && typeof authorize === 'function' && executor);
  const server = createServer({ requestTimeout: 15000, headersTimeout: 8000 }, async (req, res) => {
    res.setHeader('content-type', 'application/json');
    res.setHeader('cache-control', 'no-store');
    try {
      check(req.method === 'POST' && req.url === path && !req.headers.origin);
      check(
        req.headers['content-type'] === 'application/json' &&
          Number(req.headers['content-length']) <= maxBytes,
      );
      const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization)?.[1];
      check(token && req.headers['cf-access-jwt-assertion']);
      check((await authorize(req.headers['cf-access-jwt-assertion'], hash(token))) === true);
      const { operation, args } = await parse(req);
      check(typeof operation === 'string' && Object.hasOwn(operations, operation));
      check(Array.isArray(args) && args.length === operations[operation]);
      if (operation === 'heartbeat') {
        check(args[1] && Object.keys(args[1]).every((k) => k === 'ramFree' || k === 'cpuPercent'));
      }
      const result = executor[operation](token, ...args);
      res.end(JSON.stringify({ result: result ?? null }));
    } catch {
      res.writeHead(403, { connection: 'close' });
      res.end('{"error":"rejected"}');
    }
  });
  server.maxConnections = 12;
  server.setTimeout(20000, (socket) => socket.destroy());
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

// The destination and Access credentials only come from the trusted local operator.
export function remoteExecutor({ origin, clientId, clientSecret }) {
  const url = new URL(origin);
  check(url.protocol === 'https:' && url.origin === origin && clientId && clientSecret);
  async function send(operation, token, ...args) {
    if (operation === 'heartbeat' && args.length === 1) args.push({});
    const response = await fetch(origin + path, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer ' + token,
        'CF-Access-Client-Id': clientId,
        'CF-Access-Client-Secret': clientSecret,
      },
      body: JSON.stringify({ operation, args }),
    });
    if (!response.ok || response.headers.get('content-type') !== 'application/json') {
      await response.body?.cancel();
      throw Error('bridge_rejected');
    }
    const body = await parse(response.body);
    check(Object.hasOwn(body, 'result'));
    return body.result;
  }
  return Object.fromEntries(Object.keys(operations).map((op) => [op, send.bind(null, op)]));
}
