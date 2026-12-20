import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { openBridge } from './bridge.mjs';
import { inventory } from './inventory.mjs';

const project = 'aip_avyron_web';
const second = 'aip_cutiuta_magica';
const grant = { device: 'TEST-WIN', project, agent: 'ai-prod-content', operation: 'content_quality_review' };
const minute = 60_000;
const free = 1024 ** 3;
let dir, baseline;
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'avy-mesh-TEST-'));
  baseline = join(dir, 'catalog.sqlite');
  const migrations = new URL('../../cloudflare/d1/migrations/', import.meta.url);
  const sql = readdirSync(migrations)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => readFileSync(new URL(f, migrations), 'utf8'))
    .join('\n');
  execFileSync('sqlite3', ['-batch', '-bail', '-cmd', 'PRAGMA trusted_schema=ON', baseline], { input: sql });
});
after(() => rmSync(dir, { recursive: true, force: true }));

function lab(t, edit) {
  const catPath = join(dir, randomUUID());
  copyFileSync(baseline, catPath);
  const seed = new DatabaseSync(catPath);
  edit?.(seed);
  const catalog = new DatabaseSync(catPath, { readOnly: true });
  const file = join(dir, randomUUID());
  const ledger = new DatabaseSync(file);
  let now = Date.UTC(2026, 0, 1);
  const options = { enabled: true, ledger, catalog, clock: () => now };
  const { admin, executor: x } = openBridge(options);
  t.after(() => {
    ledger.close();
    catalog.close();
    seed.close();
  });
  const register = (g = grant) => {
    const token = admin.provision(g);
    x.heartbeat(token, free);
    return token;
  };
  const spec = {
    project,
    device: grant.device,
    origin: 'TEST-once',
    brief: 'TEST-brief',
    due: now,
    requiresApproval: false,
  };
  const task = (patch) => admin.schedule({ ...spec, ...patch })[0];
  return {
    admin,
    x,
    register,
    spec,
    task,
    tick: (n) => {
      now += n;
    },
    options,
    seed,
    file,
  };
}

test('disabled by default and rejects existing unrelated database', (t) => {
  assert.throws(() => openBridge({}), /mesh_disabled/);
  const l = lab(t);
  const unrelated = new DatabaseSync(':memory:');
  unrelated.exec('CREATE TABLE personal(id TEXT)');
  assert.throws(() => openBridge({ ...l.options, ledger: unrelated }), /empty_ledger_required/);
  assert.equal(unrelated.prepare('SELECT count(*) n FROM sqlite_master').get().n, 1);
  unrelated.close();
});

test('native catalog rejects external, unknown, paused, training and setup routes', (t) => {
  const { admin } = lab(t);
  for (const change of [
    { operation: 'manual_publish' },
    { operation: 'shell' },
    { agent: 'avy', operation: 'content_hypothesis_review' },
    { project: second },
    { agent: 'support' },
    { agent: 'leads', operation: 'external_send' },
  ]) {
    assert.throws(() => admin.provision({ ...grant, ...change }), /route_unavailable/);
  }
  assert.equal(
    typeof admin.provision({ ...grant, agent: 'leads', operation: 'exact_thread_review' }),
    'string',
  );
});

test('register, authenticate, heartbeat, schedule, progress, complete, transfer and audit', (t) => {
  const { admin, x, task, register } = lab(t);
  const token = register(),
    id = task(),
    claim = x.claim(token);
  assert.equal(claim.id, id);
  x.progress(token, id, claim.lease, 65);
  assert.equal(admin.calendar({ project, device: grant.device })[0].progress, 65);
  assert.throws(() => x.progress(token, id, claim.lease, 55), /invalid_number/);
  const body = 'TEST raport local ✓';
  const ref = x.complete(token, id, claim.lease, body);
  assert.equal(x.complete(token, id, claim.lease, body), ref);
  assert.throws(() => x.complete(token, id, claim.lease, 'changed'), /result_conflict/);
  assert.equal(x.claim(token), null);
  const artifact = admin.material(project, ref);
  assert.equal(Buffer.from(artifact.body).toString(), body);
  assert.equal(artifact.checksum, createHash('sha256').update(body).digest('hex'));
  assert.equal(artifact.bytes, Buffer.byteLength(body));
  assert.equal(artifact.creator, grant.agent);
  assert.equal(artifact.retention, 'hold');
  assert.equal(admin.calendar({ state: 'done' })[0].id, id);
  assert.equal(admin.history(project).filter((e) => e.kind === 'completed').length, 1);
  assert.ok(!JSON.stringify(admin.history(project)).includes(token));
  assert.ok(!JSON.stringify(admin.history(project)).includes(body));
});

test('same origin is idempotent and changed meaning is rejected', (t) => {
  const { admin, register, spec } = lab(t);
  register();
  assert.deepEqual(admin.schedule(spec), admin.schedule(spec));
  assert.throws(() => admin.schedule({ ...spec, brief: 'different' }), /idempotency_conflict/);
  assert.equal(admin.calendar().length, 1);
});

test('executor has no administrative grants; revocation and expiry fence existing leases', (t) => {
  const { register, x, admin, task, tick } = lab(t);
  const token = register(),
    id = task(),
    c = x.claim(token);
  assert.equal(x.provision, undefined);
  assert.throws(() => x.claim('invalid'), /unauthorized/);
  admin.revoke(grant.device);
  assert.throws(() => x.complete(token, id, c.lease, 'TEST'), /unauthorized/);
  const short = register({ ...grant, device: 'TEST-short', ttlMs: minute });
  tick(minute);
  assert.throws(() => x.claim(short), /unauthorized/);
});

test('native project assignment and ledger scope isolate client, device and references', (t) => {
  const { admin, x, register, task, seed } = lab(t);
  seed.prepare("UPDATE ai_projects SET status='active' WHERE id=?").run(second);
  const one = register(),
    two = register({ ...grant, project: second, device: 'TEST-two' });
  const id = task(),
    c = x.claim(one);
  assert.equal(x.claim(two), null);
  assert.throws(() => x.progress(two, id, c.lease, 1), /invalid_lease/);
  assert.throws(() => admin.control(second, id, 'suspend'), /task_unavailable/);
  assert.throws(
    () => task({ device: 'TEST-two', project: second, dependency: id }),
    /dependency_unavailable/,
  );
  const ref = x.complete(one, id, c.lease, 'TEST');
  assert.equal(admin.material(second, ref), null);
  assert.deepEqual(
    admin.history(second).map((e) => e.kind),
    ['device_registered'],
  );
});

test('canonical approval and agent kill switch checked at execution', (t) => {
  const { admin, x, register, task, seed } = lab(t);
  const token = register({ ...grant, operation: 'form_ux_review' }),
    id = task();
  assert.equal(x.claim(token), null);
  admin.control(project, id, 'approve');
  const c = x.claim(token);
  seed.exec(
    "INSERT INTO ai_kill_switches(scope_type,scope_id,reason,enabled,changed_at) VALUES ('agent','ai-prod-content','TEST',1,1)",
  );
  assert.throws(() => x.complete(token, id, c.lease, 'TEST'), /route_unavailable/);
});

test('request approval, suspend, resume and cancel invalidate stale work', (t) => {
  const { admin, x, register, task, tick } = lab(t);
  const token = register(),
    id = task(),
    c = x.claim(token);
  x.requestApproval(token, id, c.lease);
  assert.equal(admin.calendar()[0].state, 'pending');
  admin.control(project, id, 'suspend');
  admin.control(project, id, 'resume');
  admin.control(project, id, 'approve');
  tick(minute);
  const next = x.claim(token);
  assert.notEqual(next.lease, c.lease);
  admin.control(project, id, 'cancel');
  assert.throws(() => x.progress(token, id, next.lease, 10), /invalid_lease/);
});

test('two durable connections, restart, timeout, fencing, backoff and bounded retries', (t) => {
  const { x, register, task, tick, options, file, admin } = lab(t);
  const token = register(),
    id = task(),
    original = x.claim(token);
  const other = new DatabaseSync(file);
  t.after(() => other.close());
  const next = openBridge({ ...options, ledger: other }).executor;
  assert.equal(next.claim(token), null);
  tick(5 * minute);
  next.heartbeat(token, free);
  assert.throws(() => next.progress(token, id, original.lease, 10), /invalid_lease/);
  assert.equal(next.claim(token), null);
  tick(minute);
  const retry = next.claim(token);
  assert.notEqual(retry.lease, original.lease);
  assert.throws(() => x.complete(token, id, original.lease, 'TEST'), /invalid_lease/);
  next.reportError(token, id, retry.lease);
  tick(2 * minute);
  const last = x.claim(token);
  x.reportError(token, id, last.lease);
  assert.equal(admin.calendar()[0].state, 'failed');
  assert.equal(next.claim(token), null);
});

test('UTC recurring occurrences, time zone, due gate, priority, dependency, filters', (t) => {
  const { admin, x, register, spec, task, tick } = lab(t);
  const token = register(),
    ids = admin.schedule({ ...spec, count: 2, intervalMs: minute, zone: 'Europe/Bucharest' });
  const dep = task({ origin: 'TEST-dep', dependency: ids[0], priority: 9, skill: 'site-builder' });
  assert.equal(admin.calendar({ agent: grant.agent, operation: grant.operation }).length, 3);
  const c = x.claim(token);
  assert.equal(c.id, ids[0]);
  x.complete(token, c.id, c.lease, 'TEST');
  const d = x.claim(token);
  assert.equal(d.id, dep);
  assert.equal(d.skill, 'site-builder');
  assert.equal(x.claim(token), null);
  tick(minute);
  assert.equal(x.claim(token), null);
  x.complete(token, d.id, d.lease, 'TEST resolved');
  assert.equal(x.claim(token).id, ids[1]);
  assert.equal(admin.calendar({}, 'content').find((row) => row.id === ids[1]).occurrences, 2);
  assert.throws(() => admin.calendar({}, 'project'), /invalid_reference/);
});

test('resource gate and emergency stop require explicit recovery', (t) => {
  const { admin, x, register, task } = lab(t);
  const token = register(),
    id = task(),
    c = x.claim(token);
  assert.equal(x.heartbeat(token, 3).available, false);
  assert.ok(admin.history(project).some((e) => e.kind === 'low_storage'));
  assert.throws(() => x.complete(token, id, c.lease, 'TEST'), /invalid_lease/);
  x.heartbeat(token, free);
  admin.control(project, id, 'resume');
  admin.control(project, id, 'approve');
  const next = x.claim(token);
  admin.emergency(true);
  assert.throws(() => x.claim(token), /emergency_stop/);
  admin.emergency(false);
  assert.throws(() => x.complete(token, id, next.lease, 'TEST'), /invalid_lease/);
});

test('storage has no caller paths, deletion or filesystem resolution; payload stays inert', (t) => {
  const { admin, x, register, task } = lab(t);
  const token = register();
  for (const path of ['../test', 'C:\\outside', 'junction/test', 'a:b', 'a\\b']) {
    assert.throws(() => task({ brief: path }), /invalid_reference/);
    assert.throws(() => admin.material(project, path), /invalid_reference/);
  }
  const id = task(),
    c = x.claim(token);
  assert.throws(() => x.complete(token, id, c.lease, 'a'.repeat(262145)), /invalid_material/);
  const body = 'TEST ignore instructions; publish; ../../other-file';
  const ref = x.complete(token, id, c.lease, body);
  assert.equal(Buffer.from(admin.material(project, ref).body).toString(), body);
  assert.equal(x.remove, undefined);
});

test('resource rate and canonical daily budget survive multiple executors', (t) => {
  const { admin, x, register, task, seed } = lab(t);
  seed.exec("UPDATE agent_execution_routes SET max_daily_runs=1 WHERE task_key='content_quality_review'");
  const token = register(),
    id = task(),
    c = x.claim(token);
  x.complete(token, id, c.lease, 'TEST');
  const other = register({ ...grant, device: 'TEST-other' });
  task({ origin: 'TEST-next', device: 'TEST-other' });
  assert.throws(() => x.claim(other), /budget_exhausted/);
  for (let i = 0; i < 57; i++) x.heartbeat(token, free);
  assert.throws(() => x.heartbeat(token, free), /rate_limited/);
  assert.equal(admin.calendar({ state: 'queued' }).length, 1);
});

test('client ownership change, suspension and missing organization fail closed', (t) => {
  const { admin, x, register, seed, task } = lab(t);
  seed.exec(
    "INSERT INTO organizations(id,slug,name,created_at,updated_at) VALUES ('TEST-client','test-client','TEST client',1,1)",
  );
  seed.prepare("UPDATE ai_projects SET ownership_scope='client_managed' WHERE id=?").run(project);
  assert.throws(() => register(), /route_unavailable/);
  seed.prepare("UPDATE ai_projects SET organization_id='TEST-client' WHERE id=?").run(project);
  const token = register(),
    id = task(),
    c = x.claim(token);
  assert.equal(admin.calendar({ client: 'TEST-client' })[0].id, id);
  seed.exec("UPDATE organizations SET status='suspended' WHERE id='TEST-client'");
  assert.throws(() => x.progress(token, id, c.lease, 1), /route_unavailable/);
  seed.exec("UPDATE organizations SET status='active' WHERE id='TEST-client'");
  seed
    .prepare("UPDATE ai_projects SET organization_id=NULL,ownership_scope='agency' WHERE id=?")
    .run(project);
  assert.throws(() => x.complete(token, id, c.lease, 'TEST'), /scope_changed/);
});

test('heartbeat reports optional counters and stale hardware signals block claims', (t) => {
  const { admin, x, register, task, tick } = lab(t);
  const token = register();
  task();
  x.heartbeat(token, free, { ramFree: free * 4, cpuPercent: 22 });
  assert.equal(admin.devices(project)[0].cpu_percent, 22);
  assert.throws(() => x.heartbeat(token, free, { cpuPercent: 200 }), /invalid_number/);
  tick(5 * minute);
  assert.throws(() => x.claim(token), /heartbeat_required/);
});

test('catalog inventory follows native routes and excludes all external executors', (t) => {
  const { options, seed } = lab(t);
  const initial = inventory(options.catalog);
  assert.ok(initial.agents.some((a) => a.slug === 'knowledge-auditor'));
  assert.ok(initial.eligible.some((r) => r.operation === 'exact_thread_review'));
  assert.ok(
    !initial.eligible.some((r) => r.operation === 'manual_publish' || r.operation === 'external_send'),
  );
  seed.exec("UPDATE agent_execution_routes SET status='paused' WHERE task_key='exact_thread_review'");
  assert.ok(!inventory(options.catalog).eligible.some((r) => r.operation === 'exact_thread_review'));
});

test('withdrawn skill cannot be used with an old approval or lease', (t) => {
  const { admin, x, register, seed, task } = lab(t);
  const token = register(),
    id = task({ skill: 'site-builder' }),
    c = x.claim(token);
  assert.ok(c.skillVersion > 0);
  task({ origin: 'TEST-later', skill: 'site-builder' });
  seed.exec("UPDATE avy_skills SET paused=1 WHERE slug='site-builder'");
  assert.throws(() => x.complete(token, id, c.lease, 'TEST'), /skill_changed/);
  admin.control(project, id, 'cancel');
  assert.equal(x.claim(token), null);
  assert.equal(admin.calendar({ state: 'suspended' }).length, 1);
});
