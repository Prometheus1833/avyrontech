CREATE TABLE compliance_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  daily_limit INTEGER NOT NULL CHECK(daily_limit BETWEEN 1 AND 100),
  max_pages INTEGER NOT NULL CHECK(max_pages BETWEEN 1 AND 3),
  ai INTEGER NOT NULL CHECK(ai IN(0,1)),
  price INTEGER NOT NULL CHECK(price BETWEEN 0 AND 1000000),
  revision INTEGER NOT NULL DEFAULT 0
);
INSERT INTO compliance_settings VALUES (1,20,3,1,19900,0);
CREATE TABLE compliance_reports (
  id TEXT PRIMARY KEY, receipt_hash TEXT NOT NULL, owner TEXT REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT UNIQUE REFERENCES commerce_orders(id), report TEXT NOT NULL CHECK(json_valid(report)),
  prepared INTEGER NOT NULL DEFAULT 0 CHECK(prepared IN(0,1)),
  created_at INTEGER NOT NULL, sellable INTEGER NOT NULL CHECK(sellable IN (0,1))
);
CREATE INDEX compliance_report_age ON compliance_reports(created_at) WHERE owner IS NULL;
CREATE INDEX compliance_report_owner ON compliance_reports(owner, created_at);
