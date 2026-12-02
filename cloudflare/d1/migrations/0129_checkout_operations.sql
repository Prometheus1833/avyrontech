CREATE TABLE checkout_operations (
 id INTEGER PRIMARY KEY CHECK(id=1), settings TEXT NOT NULL CHECK(json_valid(settings)), revision INTEGER NOT NULL
);
INSERT INTO checkout_operations VALUES(1,'{"title":"Finalizează comanda","intro":"Configurează serviciile și verifică suma înainte de plată. Poți comanda și fără cont.","recommendations":true,"stripe":true,"review":false,"language":"RO","mentions":"","email":true}',1);

CREATE INDEX checkout_orders_created ON commerce_orders(created_at DESC,id);
CREATE INDEX checkout_studio_created ON guest_digital_orders(created_at DESC,id);
CREATE VIEW checkout_invoice_sources AS
 SELECT o.id,CASE WHEN r.refunded_at IS NOT NULL THEN 'cancelled' ELSE o.status END AS status FROM commerce_orders o LEFT JOIN checkout_receipts r ON r.order_id=o.id
 UNION ALL SELECT 'studio:'||id, CASE WHEN revoked_at IS NOT NULL THEN 'cancelled' WHEN paid_at IS NOT NULL THEN 'paid' ELSE 'requested' END FROM guest_digital_orders;

CREATE TABLE checkout_invoice_drafts (
 order_id TEXT PRIMARY KEY, draft TEXT NOT NULL CHECK(json_valid(draft)), revision INTEGER NOT NULL
);
-- Freeze the exact fiscal payload before any external issue request, including retries.
CREATE TABLE checkout_invoice_submissions (
 order_id TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK(json_valid(payload)),
 state TEXT NOT NULL CHECK(state IN ('submitting','issued','review')), series TEXT, number TEXT, document_url TEXT, email_requested INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);
