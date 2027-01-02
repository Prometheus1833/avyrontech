-- Provider attempts are immutable per run and operation. Never store raw responses.
CREATE TABLE webmetry_measurements(
 id TEXT PRIMARY KEY, run TEXT NOT NULL REFERENCES webmetry_runs(id) ON DELETE CASCADE,
 provider TEXT NOT NULL, cache_key TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('reserved','ready','review','blocked','empty','cached')),
 units INTEGER NOT NULL DEFAULT 0, estimate_minor INTEGER, actual_minor INTEGER,
 result TEXT CHECK(result IS NULL OR json_valid(result)), simulated INTEGER NOT NULL CHECK(simulated IN (0,1))
);
CREATE INDEX webmetry_cache ON webmetry_measurements(cache_key,expires) WHERE state='ready';
CREATE INDEX webmetry_expiry ON webmetry_measurements(expires) WHERE result IS NOT NULL;
CREATE INDEX webmetry_attempt ON webmetry_measurements(run,provider);
CREATE TABLE webmetry_reviews(
 event TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES commerce_orders(id),
 kind TEXT NOT NULL, amount INTEGER, status TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX webmetry_review_order ON webmetry_reviews(order_id,created);

-- Opaque references only. The authorized provider owns all OAuth material.
CREATE TABLE webmetry_connections(
 project TEXT NOT NULL, owner TEXT NOT NULL, origin TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider IN ('google','bing')),
 handle TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL, revoked INTEGER,
 PRIMARY KEY(project,owner,origin,provider),
 FOREIGN KEY(project,owner,origin) REFERENCES webmetry_properties(project,owner,origin) ON DELETE CASCADE
);
