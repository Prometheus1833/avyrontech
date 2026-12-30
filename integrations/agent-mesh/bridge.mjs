import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { reviewRoute, checkReviewPolicy } from './registry.mjs';

const schema = readFileSync(new URL('./ledger.sql', import.meta.url), 'utf8');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const issue = () => randomBytes(32).toString('base64url');
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const FLOOR = 512 * 1024 * 1024;
const MAX_ATTEMPTS = 3;

function requireValue(ok, code) {
  if (!ok) throw new Error(code);
}
function key(value) {
  requireValue(
    typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(value),
    'invalid_reference',
  );
  return value;
}
function integer(value, min, max) {
  requireValue(Number.isSafeInteger(value) && value >= min && value <= max, 'invalid_number');
  return value;
}

// A trusted local host owns the admin facet and both database handles. No network listener.
export function openBridge({ enabled = false, ledger, catalog, clock = Date.now }) {
  requireValue(enabled === true, 'mesh_disabled');
  requireValue(ledger !== catalog, 'separate_ledger_required');
  const get = (sql, ...args) => ledger.prepare(sql).get(...args);
  const all = (sql, ...args) => ledger.prepare(sql).all(...args);
  const run = (sql, ...args) => ledger.prepare(sql).run(...args);
  function transaction(fn) {
    ledger.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      ledger.exec('COMMIT');
      return result;
    } catch (error) {
      ledger.exec('ROLLBACK');
      throw error;
    }
  }
  ledger.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000');
  transaction(() => {
    const id = get('PRAGMA application_id').application_id;
    if (id === 1096177997) {
      requireValue(get('PRAGMA user_version').user_version === 1, 'unsupported_ledger');
    } else {
      requireValue(id === 0 && !get('SELECT 1 FROM sqlite_master LIMIT 1'), 'empty_ledger_required');
      ledger.exec(schema);
    }
  });
  const event = (project, actor, kind, task = null) =>
    run(
      'INSERT INTO events(project,actor,kind,task,at) VALUES (?,?,?,?,?)',
      project,
      actor,
      kind,
      task,
      clock(),
    );
  const running = () => requireValue(!get('SELECT stopped FROM mesh_state').stopped, 'emergency_stop');
  function routeFor(d) {
    const route = reviewRoute(catalog, d.project, d.agent, d.operation);
    requireValue(route.client === d.client, 'scope_changed');
    return route;
  }

  function provision({ project, agent, operation, device, ttlMs = DAY }) {
    running();
    [project, agent, operation, device].forEach(key);
    const route = reviewRoute(catalog, project, agent, operation);
    integer(ttlMs, MINUTE, 7 * DAY);
    const token = issue();
    run(
      'INSERT INTO devices(id,project,client,agent,operation,secret_hash,expires) VALUES (?,?,?,?,?,?,?)',
      device,
      project,
      route.client,
      agent,
      operation,
      digest(token),
      clock() + ttlMs,
    );
    event(project, device, 'device_registered');
    return token;
  }
  function authenticate(token) {
    requireValue(typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token), 'unauthorized');
    const d = get(
      'SELECT * FROM devices WHERE secret_hash=? AND revoked=0 AND expires>?',
      digest(token),
      clock(),
    );
    requireValue(d, 'unauthorized');
    routeFor(d);
    return d;
  }
  function metered(token, fn) {
    // Commit accounting even when the subsequent operation is rejected.
    transaction(() => {
      const d = authenticate(token);
      const window = Math.floor(clock() / MINUTE);
      const calls = d.rate_window === window ? d.calls : 0;
      requireValue(calls < 60, 'rate_limited');
      run('UPDATE devices SET calls=?,rate_window=? WHERE id=?', calls + 1, window, d.id);
    });
    return transaction(() => {
      running();
      return fn(authenticate(token));
    });
  }
  function publishedSkill(slug) {
    if (slug === null) return null;
    return catalog
      .prepare(
        `SELECT s.published_version AS version FROM avy_skills s
      JOIN avy_skill_versions v ON v.skill_slug=s.slug AND v.version=s.published_version
      WHERE s.slug=? AND s.paused=0`,
      )
      .get(key(slug))?.version;
  }
  function schedule({
    project,
    device,
    origin,
    brief,
    due,
    zone = 'UTC',
    priority = 0,
    skill = null,
    dependency = null,
    count = 1,
    intervalMs = 0,
    requiresApproval = true,
  }) {
    running();
    [project, device, origin, brief].forEach(key);
    integer(priority, 0, 9);
    integer(count, 1, 31);
    integer(intervalMs, count > 1 ? MINUTE : 0, 366 * DAY);
    integer(due, 0, 8_640_000_000_000_000 - (count - 1) * intervalMs);
    requireValue(
      typeof requiresApproval === 'boolean' && typeof zone === 'string' && zone.length <= 64,
      'invalid_schedule',
    );
    new Intl.DateTimeFormat('en', { timeZone: zone });
    const d = get(
      'SELECT * FROM devices WHERE id=? AND project=? AND revoked=0 AND expires>?',
      device,
      project,
      clock(),
    );
    requireValue(d, 'device_unavailable');
    const route = routeFor(d);
    if (dependency !== null)
      requireValue(
        get('SELECT 1 FROM tasks WHERE id=? AND project=?', key(dependency), project),
        'dependency_unavailable',
      );
    const skillVersion = publishedSkill(skill);
    requireValue(skillVersion !== undefined, 'skill_unavailable');
    const spec = JSON.stringify({
      device,
      brief,
      due,
      zone,
      priority,
      skill,
      dependency,
      count,
      intervalMs,
      requiresApproval,
    });
    const existing = get('SELECT * FROM schedules WHERE project=? AND origin=?', project, origin);
    if (existing) {
      requireValue(existing.spec === spec, 'idempotency_conflict');
      return all('SELECT id FROM tasks WHERE series=? ORDER BY occurrence', existing.id).map((t) => t.id);
    }
    const series = randomUUID();
    run('INSERT INTO schedules VALUES (?,?,?,?)', series, project, origin, spec);
    const ids = [];
    for (let occurrence = 0; occurrence < count; occurrence++) {
      const id = randomUUID();
      const at = due + occurrence * intervalMs;
      const pending = requiresApproval || !!route.approval;
      run(
        `INSERT INTO tasks(id,series,occurrence,project,client,agent,device,operation,due,zone,priority,brief,skill,skill_version,
        dependency,approved,state,available) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id,
        series,
        occurrence,
        project,
        route.client,
        d.agent,
        device,
        d.operation,
        at,
        zone,
        priority,
        brief,
        skill,
        skillVersion,
        dependency,
        0,
        pending ? 'pending' : 'queued',
        at,
      );
      event(project, 'admin', pending ? 'approval_requested' : 'scheduled', id);
      ids.push(id);
    }
    return ids;
  }
  function revoke(device) {
    const d = get('SELECT project FROM devices WHERE id=? AND revoked=0', key(device));
    requireValue(d, 'device_unavailable');
    run('UPDATE devices SET revoked=1 WHERE id=?', device);
    run(
      "UPDATE tasks SET state='cancelled',lease=NULL,expires=NULL WHERE device=? AND state NOT IN ('done','cancelled','failed')",
      device,
    );
    event(d.project, device, 'device_revoked');
  }
  function control(project, id, action) {
    const t = get('SELECT * FROM tasks WHERE project=? AND id=?', key(project), key(id));
    requireValue(t, 'task_unavailable');
    const transitions = {
      approve: [['pending'], 'queued'],
      suspend: [['queued', 'leased', 'pending'], 'suspended'],
      cancel: [['pending', 'queued', 'leased', 'suspended'], 'cancelled'],
      resume: [['suspended'], 'pending'],
    };
    requireValue(Object.hasOwn(transitions, action), 'invalid_transition');
    const [from, to] = transitions[action];
    requireValue(from.includes(t.state), 'invalid_transition');
    if (action === 'approve' || action === 'resume') running();
    run(
      'UPDATE tasks SET state=?,approved=?,lease=NULL,expires=NULL WHERE id=?',
      to,
      Number(action === 'approve'),
      id,
    );
    event(project, 'admin', action, id);
  }
  function resources(d, freeBytes, { ramFree = null, cpuPercent = null } = {}) {
    integer(freeBytes, 0, Number.MAX_SAFE_INTEGER);
    if (ramFree !== null) integer(ramFree, 0, Number.MAX_SAFE_INTEGER);
    if (cpuPercent !== null) integer(cpuPercent, 0, 100);
    run(
      'UPDATE devices SET free_bytes=?,ram_free=?,cpu_percent=?,seen=? WHERE id=?',
      freeBytes,
      ramFree,
      cpuPercent,
      clock(),
      d.id,
    );
    if (freeBytes < FLOOR) suspendDevice(d, 'low_storage');
    return { available: freeBytes >= FLOOR };
  }
  function suspendDevice(d, reason) {
    for (const t of all("SELECT id FROM tasks WHERE device=? AND state IN ('leased','queued')", d.id)) {
      run("UPDATE tasks SET state='suspended',lease=NULL,expires=NULL,approved=0 WHERE id=?", t.id);
      event(d.project, d.id, reason, t.id);
    }
  }
  function disconnect(d) {
    run('UPDATE devices SET seen=NULL,free_bytes=NULL,ram_free=NULL,cpu_percent=NULL WHERE id=?', d.id);
    if (d.seen !== null) event(d.project, d.id, 'device_offline');
    suspendDevice(d, 'device_unavailable');
  }
  function claim(d) {
    requireValue(
      d.seen !== null && d.seen > clock() - 5 * MINUTE && d.free_bytes >= FLOOR,
      'heartbeat_required',
    );
    for (const t of all(
      "SELECT id,attempts FROM tasks WHERE device=? AND state='leased' AND expires<=?",
      d.id,
      clock(),
    )) {
      const exhausted = t.attempts >= MAX_ATTEMPTS;
      run(
        'UPDATE tasks SET state=?,lease=NULL,expires=NULL,available=? WHERE id=?',
        exhausted ? 'failed' : 'queued',
        clock() + t.attempts * MINUTE,
        t.id,
      );
      event(d.project, d.id, exhausted ? 'failed' : 'lease_timeout', t.id);
    }
    if (get("SELECT 1 FROM tasks WHERE device=? AND state='leased' LIMIT 1", d.id)) return null;
    const t = get(
      `SELECT t.* FROM tasks t LEFT JOIN tasks dep ON dep.id=t.dependency
      WHERE t.device=? AND t.state='queued' AND t.due<=? AND t.available<=?
      AND (t.dependency IS NULL OR dep.state='done') ORDER BY t.priority DESC,t.due,t.id LIMIT 1`,
      d.id,
      clock(),
      clock(),
    );
    if (!t) return null;
    if (publishedSkill(t.skill) !== t.skill_version) {
      run("UPDATE tasks SET state='suspended',approved=0 WHERE id=?", t.id);
      event(t.project, d.id, 'skill_changed', t.id);
      return null;
    }
    if (t.attempts >= MAX_ATTEMPTS) {
      run("UPDATE tasks SET state='failed' WHERE id=?", t.id);
      event(t.project, d.id, 'failed', t.id);
      return null;
    }
    const route = routeFor(d);
    requireValue(route.client === t.client, 'scope_changed');
    const start = Math.floor(clock() / DAY) * DAY;
    const used = get(
      `SELECT count(*) n FROM events e JOIN tasks t ON t.id=e.task
      WHERE t.agent=? AND t.operation=? AND e.kind='claimed' AND e.at>=?`,
      d.agent,
      d.operation,
      start,
    ).n;
    checkReviewPolicy(route, t.approved, used);
    const lease = issue();
    const expires = clock() + 5 * MINUTE;
    run(
      "UPDATE tasks SET state='leased',attempts=attempts+1,progress=0,lease=?,expires=? WHERE id=?",
      digest(lease),
      expires,
      t.id,
    );
    event(t.project, d.id, 'claimed', t.id);
    return {
      id: t.id,
      project: t.project,
      agent: t.agent,
      operation: t.operation,
      brief: t.brief,
      skill: t.skill,
      skillVersion: t.skill_version,
      lease,
      expires,
    };
  }
  function update(d, id, lease, action, value) {
    requireValue(typeof lease === 'string' && lease.length === 43, 'invalid_lease');
    const t = get(
      'SELECT * FROM tasks WHERE id=? AND device=? AND project=? AND lease=?',
      key(id),
      d.id,
      d.project,
      digest(lease),
    );
    requireValue(t && t.client === d.client, 'invalid_lease');
    checkReviewPolicy(routeFor(d), t.approved, 0);
    if (action === 'complete' && t.state === 'done') {
      const a = get('SELECT id,checksum FROM artifacts WHERE task=?', t.id);
      requireValue(
        typeof value === 'string' && Buffer.byteLength(value) <= 262144 && a.checksum === digest(value),
        'result_conflict',
      );
      return a.id;
    }
    requireValue(t.state === 'leased' && t.expires > clock(), 'invalid_lease');
    requireValue(publishedSkill(t.skill) === t.skill_version, 'skill_changed');
    if (action === 'progress') {
      run('UPDATE tasks SET progress=? WHERE id=?', integer(value, t.progress, 99), t.id);
    } else if (action === 'complete') {
      requireValue(
        typeof value === 'string' && Buffer.byteLength(value) > 0 && Buffer.byteLength(value) <= 262144,
        'invalid_material',
      );
      const artifact = randomUUID();
      run(
        'INSERT INTO artifacts(id,task,project,creator,bytes,checksum,created,body) VALUES (?,?,?,?,?,?,?,?)',
        artifact,
        id,
        t.project,
        t.agent,
        Buffer.byteLength(value),
        digest(value),
        clock(),
        Buffer.from(value),
      );
      run("UPDATE tasks SET state='done',progress=100,expires=NULL WHERE id=?", t.id);
      event(t.project, d.id, 'completed', t.id);
      return artifact;
    } else if (action === 'approval' || action === 'error') {
      const state = action === 'approval' ? 'pending' : t.attempts >= MAX_ATTEMPTS ? 'failed' : 'queued';
      run(
        'UPDATE tasks SET state=?,lease=NULL,expires=NULL,available=? WHERE id=?',
        state,
        clock() + t.attempts * MINUTE,
        t.id,
      );
    } else throw new Error('invalid_operation');
    event(t.project, d.id, action, t.id);
  }
  function calendar(filters = {}, view = 'master') {
    const where = [],
      values = [];
    requireValue(['master', 'project', 'content', 'agent'].includes(view), 'invalid_calendar');
    if (view === 'project') key(filters.project);
    if (view === 'agent') key(filters.agent);
    if (view === 'content') where.push("t.agent='ai-prod-content'");
    for (const [field, value] of Object.entries(filters)) {
      requireValue(
        ['project', 'agent', 'device', 'client', 'operation', 'state'].includes(field),
        'invalid_filter',
      );
      where.push('t.' + field + '=?');
      values.push(key(value));
    }
    return all(
      `SELECT t.id,t.project,t.client,t.agent,t.device,t.operation,t.brief,t.skill,t.skill_version,t.due,t.zone,t.series,
      t.occurrence,t.priority,t.dependency,t.approved,t.state,t.attempts,t.progress,a.id AS result,
      json_extract(s.spec,'$.count') AS occurrences,json_extract(s.spec,'$.intervalMs') AS interval_ms
      FROM tasks t JOIN schedules s ON s.id=t.series LEFT JOIN artifacts a ON a.task=t.id ` +
        (where.length ? 'WHERE ' + where.join(' AND ') : '') +
        ' ORDER BY t.due,t.id',
      ...values,
    );
  }
  return {
    admin: {
      provision: (spec) => transaction(() => provision(spec)),
      revoke: (device) => transaction(() => revoke(device)),
      schedule: (spec) => transaction(() => schedule(spec)),
      control: (...args) => transaction(() => control(...args)),
      emergency: (stopped) =>
        transaction(() => {
          requireValue(typeof stopped === 'boolean', 'invalid_stop');
          run('UPDATE mesh_state SET stopped=?', Number(stopped));
          if (stopped)
            run("UPDATE tasks SET state='suspended',lease=NULL,expires=NULL,approved=0 WHERE state='leased'");
          event(null, 'admin', stopped ? 'emergency_stop' : 'emergency_reset');
        }),
      calendar,
      devices: (project) =>
        all(
          'SELECT id,agent,operation,revoked,expires,seen,free_bytes,ram_free,cpu_percent FROM devices WHERE project=?',
          key(project),
        ),
      history: (project) =>
        all('SELECT sequence,task,actor,kind,at FROM events WHERE project=? ORDER BY sequence', key(project)),
      systemHistory: () => all('SELECT sequence,kind,at FROM events WHERE project IS NULL ORDER BY sequence'),
      material: (project, id) =>
        get('SELECT * FROM artifacts WHERE project=? AND id=?', key(project), key(id)) ?? null,
    },
    executor: {
      heartbeat: (token, freeBytes, metrics) => metered(token, (d) => resources(d, freeBytes, metrics)),
      unavailable: (token) => metered(token, disconnect),
      claim: (token) => metered(token, claim),
      progress: (token, id, lease, percent) =>
        metered(token, (d) => update(d, id, lease, 'progress', percent)),
      complete: (token, id, lease, text) => metered(token, (d) => update(d, id, lease, 'complete', text)),
      requestApproval: (token, id, lease) => metered(token, (d) => update(d, id, lease, 'approval')),
      reportError: (token, id, lease) => metered(token, (d) => update(d, id, lease, 'error')),
    },
  };
}
