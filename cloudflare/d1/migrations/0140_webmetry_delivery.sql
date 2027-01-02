-- One transactional notice per unlocked version. The contact remains in native identity or billing.
CREATE TABLE webmetry_deliveries(
 run TEXT PRIMARY KEY REFERENCES webmetry_runs(id) ON DELETE CASCADE,
 owner TEXT NOT NULL REFERENCES users(id),
 lang TEXT NOT NULL CHECK(lang IN ('ro','en')),
 state TEXT NOT NULL CHECK(state IN ('processing','accepted','simulated','review')),
 access_hash TEXT UNIQUE, session_hash TEXT UNIQUE,
 created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX webmetry_delivery_expiry ON webmetry_deliveries(expires) WHERE access_hash IS NOT NULL OR session_hash IS NOT NULL;

-- A new purchase must never revive the previous email link or its redeemed session.
CREATE TRIGGER webmetry_revoke_delivery AFTER UPDATE OF refunded_at ON checkout_receipts
WHEN OLD.refunded_at IS NULL AND NEW.refunded_at IS NOT NULL
BEGIN
 DELETE FROM webmetry_deliveries WHERE run=(
   SELECT run FROM webmetry_orders WHERE order_id=NEW.order_id AND sku='webmetry-report-v1'
 );
END;
