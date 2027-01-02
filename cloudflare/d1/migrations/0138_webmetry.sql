-- Product state only. Identity, project ACLs, receipts, subscriptions and payments stay native.
CREATE TABLE webmetry_policy(
 revision INTEGER PRIMARY KEY, actor TEXT REFERENCES users(id), reason TEXT NOT NULL,
 config TEXT NOT NULL CHECK(json_valid(config)), created INTEGER NOT NULL
);
INSERT INTO webmetry_policy VALUES(1,NULL,'Initial • off','{"engine":false,"anonymous":false,"sales":false,"pro":false,"extended":false,"sharing":false,"integrations":false,"monitoring":false,"monthly":4,"sample":25,"parallel":2,"disabled":[],"rules":{},"copy":{}}',0);

CREATE TABLE webmetry_runs(
 id TEXT PRIMARY KEY, receipt_hash TEXT UNIQUE NOT NULL, owner TEXT REFERENCES users(id),
 project TEXT REFERENCES projects(id), previous TEXT REFERENCES webmetry_runs(id),
 revision INTEGER NOT NULL REFERENCES webmetry_policy(revision), version INTEGER NOT NULL DEFAULT 1,
 plan TEXT NOT NULL CHECK(json_valid(plan)), data TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(data)),
 stage INTEGER NOT NULL DEFAULT 0 CHECK(stage BETWEEN 0 AND 4),
 state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','paused','cancelled','review','partial','ready')),
 lease TEXT, due INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, reason TEXT,
 created INTEGER NOT NULL, updated INTEGER NOT NULL, origin_hash TEXT NOT NULL,
 scheduled INTEGER NOT NULL DEFAULT 0 CHECK(scheduled IN (0,1)), scope TEXT, brand TEXT, monitor_at INTEGER, monitor_rule TEXT, alert TEXT
);
CREATE INDEX webmetry_due ON webmetry_runs(state,due);
CREATE INDEX webmetry_monitor ON webmetry_runs(monitor_at) WHERE monitor_at IS NOT NULL;
CREATE INDEX webmetry_owner ON webmetry_runs(owner,created);
CREATE INDEX webmetry_origin ON webmetry_runs(origin_hash,created);
CREATE INDEX webmetry_age ON webmetry_runs(created);
CREATE UNIQUE INDEX webmetry_one_retry ON webmetry_runs(previous) WHERE previous IS NOT NULL AND state IN ('queued','running','paused');

CREATE TABLE webmetry_log(
 id TEXT PRIMARY KEY, run TEXT NOT NULL REFERENCES webmetry_runs(id) ON DELETE CASCADE,
 stage INTEGER NOT NULL, attempt INTEGER NOT NULL, started INTEGER NOT NULL, ended INTEGER,
 state TEXT NOT NULL, provider TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, cost_minor INTEGER,
 reason TEXT, actor TEXT REFERENCES users(id)
);
CREATE INDEX webmetry_timeline ON webmetry_log(run,started);
CREATE TABLE webmetry_orders(
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id), owner TEXT NOT NULL REFERENCES users(id),
 run TEXT NOT NULL REFERENCES webmetry_runs(id), version INTEGER NOT NULL,
 sku TEXT NOT NULL CHECK(sku IN ('webmetry-report-v1','webmetry-annual-v1','webmetry-lifetime-v1')),
 lang TEXT NOT NULL CHECK(lang IN ('ro','en')), revision INTEGER NOT NULL REFERENCES webmetry_policy(revision),
 consent_at INTEGER, logical_key TEXT UNIQUE NOT NULL, created INTEGER NOT NULL,
 CHECK(sku!='webmetry-annual-v1' OR consent_at IS NOT NULL)
);
CREATE INDEX webmetry_buyer ON webmetry_orders(owner,run);
-- Annual periods are evidence of settled invoices, never inferred from subscription status.
CREATE TABLE webmetry_periods(
 invoice TEXT PRIMARY KEY, order_id TEXT UNIQUE NOT NULL REFERENCES commerce_orders(id),
 subscription TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL CHECK(end>start),
 UNIQUE(subscription,start)
);
CREATE TABLE webmetry_usage(
 run TEXT PRIMARY KEY REFERENCES webmetry_runs(id), owner TEXT NOT NULL REFERENCES users(id),
 source_order TEXT NOT NULL REFERENCES commerce_orders(id), period TEXT NOT NULL, units INTEGER NOT NULL CHECK(units IN (0,1)),
 created INTEGER NOT NULL
);
CREATE INDEX webmetry_balance ON webmetry_usage(owner,period);
CREATE TABLE webmetry_grants(
 id TEXT PRIMARY KEY, run TEXT NOT NULL REFERENCES webmetry_runs(id) ON DELETE CASCADE,
 code_hash TEXT UNIQUE, session_hash TEXT UNIQUE, expires INTEGER NOT NULL, revoked INTEGER,
 brand TEXT NOT NULL
);
-- Populated only by an authorized verified-property adapter.
CREATE TABLE webmetry_properties(
 project TEXT NOT NULL REFERENCES projects(id), owner TEXT NOT NULL REFERENCES users(id), origin TEXT NOT NULL,
 expires INTEGER NOT NULL, PRIMARY KEY(project,owner,origin)
);
