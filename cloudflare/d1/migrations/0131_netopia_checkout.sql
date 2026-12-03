-- Keep the original table name for the receipt and credit fulfillment triggers.
CREATE TABLE netopia_migration_claims AS SELECT * FROM billing_order_fulfillments;
DROP TABLE billing_order_fulfillments;
CREATE TABLE billing_order_fulfillments (
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id) ON DELETE RESTRICT,
 provider TEXT NOT NULL CHECK(provider IN ('stripe','revolut','netopia')),
 provider_reference TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
INSERT INTO billing_order_fulfillments SELECT order_id,provider,provider_reference,created_at FROM netopia_migration_claims;
DROP TABLE netopia_migration_claims;
CREATE INDEX idx_billing_order_fulfillments_provider ON billing_order_fulfillments(provider,provider_reference);
ALTER TABLE financial_revenues ADD COLUMN netopia_reference TEXT;
CREATE UNIQUE INDEX financial_netopia_reference ON financial_revenues(netopia_reference) WHERE netopia_reference IS NOT NULL;
CREATE TABLE checkout_card_processors (
 order_id TEXT PRIMARY KEY REFERENCES checkout_tenders(order_id) ON DELETE CASCADE,
 card_provider TEXT NOT NULL CHECK(card_provider IN('stripe','revolut','netopia')),
 claimed_at INTEGER NOT NULL
);
