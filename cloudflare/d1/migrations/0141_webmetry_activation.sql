-- Only digests and opaque vault references. Credentials never enter the database.
CREATE TABLE webmetry_oauth_state(
 state_hash TEXT PRIMARY KEY, browser_hash TEXT NOT NULL, owner TEXT NOT NULL REFERENCES users(id),
 project TEXT NOT NULL REFERENCES projects(id), origin TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider IN ('google','bing')),
 expires INTEGER NOT NULL
);
CREATE INDEX webmetry_oauth_expiry ON webmetry_oauth_state(expires);
CREATE TABLE webmetry_notice_jobs(
 run TEXT PRIMARY KEY REFERENCES webmetry_runs(id) ON DELETE CASCADE,
 owner TEXT NOT NULL REFERENCES users(id), lang TEXT NOT NULL CHECK(lang IN ('ro','en')),
 source_order TEXT NOT NULL REFERENCES commerce_orders(id), created INTEGER NOT NULL
);
CREATE INDEX webmetry_notice_due ON webmetry_notice_jobs(created);
CREATE TRIGGER webmetry_notice_refund AFTER UPDATE OF refunded_at ON checkout_receipts
WHEN OLD.refunded_at IS NULL AND NEW.refunded_at IS NOT NULL
BEGIN
 DELETE FROM webmetry_notice_jobs WHERE source_order=NEW.order_id;
END;
CREATE TABLE webmetry_refresh_claims(
 handle TEXT PRIMARY KEY REFERENCES webmetry_connections(handle) ON UPDATE CASCADE ON DELETE CASCADE,
 expires INTEGER NOT NULL
);
CREATE TRIGGER webmetry_new_grant AFTER UPDATE OF handle ON webmetry_connections
WHEN NEW.handle<>OLD.handle
BEGIN
 DELETE FROM webmetry_refresh_claims WHERE handle=NEW.handle;
END;
