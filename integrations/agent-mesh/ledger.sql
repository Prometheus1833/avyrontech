-- Private local ledger, initialized only on an empty SQLite database.
CREATE TABLE mesh_state (stopped INTEGER NOT NULL);
INSERT INTO mesh_state VALUES (0);
CREATE TABLE devices (
 id TEXT PRIMARY KEY, project TEXT NOT NULL, client TEXT, agent TEXT NOT NULL, operation TEXT NOT NULL,
 secret_hash TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0,
 seen INTEGER, free_bytes INTEGER, ram_free INTEGER, cpu_percent INTEGER, rate_window INTEGER, calls INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE schedules (
 id TEXT PRIMARY KEY, project TEXT NOT NULL, origin TEXT NOT NULL, spec TEXT NOT NULL, UNIQUE(project,origin)
);
CREATE TABLE tasks (
 id TEXT PRIMARY KEY, series TEXT NOT NULL REFERENCES schedules(id), occurrence INTEGER NOT NULL,
 project TEXT NOT NULL, client TEXT, agent TEXT NOT NULL, device TEXT NOT NULL REFERENCES devices(id),
 operation TEXT NOT NULL, due INTEGER NOT NULL, zone TEXT NOT NULL, priority INTEGER NOT NULL,
 brief TEXT NOT NULL, skill TEXT, skill_version INTEGER, dependency TEXT REFERENCES tasks(id), approved INTEGER NOT NULL,
 state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, progress INTEGER NOT NULL DEFAULT 0,
 lease TEXT, expires INTEGER, available INTEGER NOT NULL, UNIQUE(series,occurrence)
);
CREATE INDEX tasks_due ON tasks(device,state,available,due);
CREATE TABLE events (
 sequence INTEGER PRIMARY KEY, task TEXT REFERENCES tasks(id), project TEXT, actor TEXT NOT NULL,
 kind TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX events_by_task ON events(task,sequence);
CREATE TABLE artifacts (
 id TEXT PRIMARY KEY, task TEXT UNIQUE NOT NULL REFERENCES tasks(id), project TEXT NOT NULL,
 creator TEXT NOT NULL, bytes INTEGER NOT NULL, checksum TEXT NOT NULL, created INTEGER NOT NULL,
 version INTEGER NOT NULL DEFAULT 1, state TEXT NOT NULL DEFAULT 'review',
 retention TEXT NOT NULL DEFAULT 'hold', permissions TEXT NOT NULL DEFAULT 'project-review',
 body BLOB NOT NULL
);
PRAGMA application_id=1096177997;
PRAGMA user_version=1;
