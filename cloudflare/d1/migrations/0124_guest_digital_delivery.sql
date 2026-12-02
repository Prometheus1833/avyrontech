-- Generated formats use the existing commercial review and activation controls.
WITH generators(key,name) AS (VALUES ('logo-profesional','Logotip tipografic SVG'),('identitate-documentara','Semnătură profesională pentru e-mail'),('carte-de-vizita','Carte de vizită digitală'),('meniu-digital','Meniu digital imprimabil'),('evenimente-digitale','Invitație pentru calendar'),('studio-produse','Catalog de produse'))
INSERT INTO commercial_catalog_codes(id,entity_type,entity_key,display_name,accounting_code,sku,category,currency,payment_status,active,created_at,updated_at,price_model,billing_cycle,unit_label)
SELECT 'export-'||key,'service','export-'||key,name,'EXP-'||upper(key),'AVY-EXPORT-'||upper(key),'studio-export','RON','needs_configuration',1,unixepoch()*1000,unixepoch()*1000,'fixed','one_time','export' FROM generators;
CREATE TABLE guest_digital_orders(
 id TEXT PRIMARY KEY, request_hash TEXT NOT NULL, item_key TEXT NOT NULL, product_name TEXT NOT NULL, sku TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>0),lang TEXT NOT NULL CHECK(lang IN ('ro','en')), fields_json TEXT NOT NULL CHECK(json_valid(fields_json)),file_key TEXT,
 license_terms TEXT NOT NULL, stripe_session TEXT UNIQUE, checkout_url TEXT, paid_at INTEGER,email TEXT,created_at INTEGER NOT NULL,
 invoice_provider TEXT NOT NULL,accounting_code TEXT NOT NULL,vat_basis_points INTEGER NOT NULL,
 assisted INTEGER NOT NULL DEFAULT 0 CHECK(assisted IN(0,1)),ready_at INTEGER,delivered_by TEXT REFERENCES users(id),billing_json TEXT,revoked_at INTEGER
);
CREATE INDEX guest_digital_pending ON guest_digital_orders(created_at) WHERE paid_at IS NULL;
CREATE TABLE guest_digital_mail(order_id TEXT NOT NULL REFERENCES guest_digital_orders(id),stage TEXT NOT NULL DEFAULT 'ready',state TEXT NOT NULL DEFAULT 'queued',next_at INTEGER NOT NULL,first_attempt INTEGER,provider_id TEXT UNIQUE,last_error TEXT,PRIMARY KEY(order_id,stage));
CREATE INDEX guest_digital_due ON guest_digital_mail(state,next_at);
CREATE TABLE guest_digital_mail_attempts(id INTEGER PRIMARY KEY,stamp INTEGER NOT NULL);
CREATE INDEX guest_digital_attempt_time ON guest_digital_mail_attempts(stamp);
ALTER TABLE guest_digital_orders ADD COLUMN whatsapp TEXT;
ALTER TABLE guest_digital_orders ADD COLUMN whatsapp_opted_at INTEGER;
CREATE TABLE guest_digital_chat(
 order_id TEXT NOT NULL REFERENCES guest_digital_orders(id),stage TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'queued',next_at INTEGER NOT NULL, provider_id TEXT UNIQUE,
 PRIMARY KEY(order_id,stage)
);
CREATE INDEX guest_digital_chat_due ON guest_digital_chat(state,next_at);
CREATE TRIGGER guest_digital_chat_queue AFTER INSERT ON guest_digital_mail
WHEN EXISTS(SELECT 1 FROM guest_digital_orders WHERE id=NEW.order_id AND whatsapp_opted_at IS NOT NULL AND whatsapp IS NOT NULL)
BEGIN INSERT INTO guest_digital_chat(order_id,stage,next_at) VALUES(NEW.order_id,NEW.stage,NEW.next_at); END;
CREATE TABLE guest_digital_exports(
 order_id TEXT NOT NULL REFERENCES guest_digital_orders(id),format TEXT NOT NULL,
 mime TEXT NOT NULL,content TEXT NOT NULL,PRIMARY KEY(order_id,format)
);
