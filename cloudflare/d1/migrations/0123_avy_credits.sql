-- Prices and quantities from the approved Studio specification. Commercial readiness is reviewed separately.
CREATE TABLE avy_credit_packs (
 catalog_id TEXT PRIMARY KEY REFERENCES commercial_catalog_codes(id),
 units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 1000000)
);
WITH packs(units,price) AS (VALUES(100,1000),(525,5000),(1100,10000),(2875,25000),(6000,50000),(12500,100000))
INSERT INTO commercial_catalog_codes(id,entity_type,entity_key,display_name,accounting_code,sku,category,base_price_minor,currency,payment_status,active,created_at,updated_at,price_model,billing_cycle,unit_label)
SELECT 'avy-credit-'||units,'product','avy-credit-'||units,'AVY Credits · '||units,'AVYCR'||units,'AVY-CREDIT-'||units,'avy-credits',price,'RON','needs_configuration',1,unixepoch()*1000,unixepoch()*1000,'fixed','one_time','pachet' FROM packs;
INSERT INTO avy_credit_packs SELECT id,CAST(substr(id,12) AS INTEGER) FROM commercial_catalog_codes WHERE category='avy-credits';

CREATE TABLE avy_credit_reward_rules (
 channel TEXT PRIMARY KEY CHECK(channel IN ('referral','partner')),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),
 eligible_pack TEXT REFERENCES avy_credit_packs(catalog_id),
 sponsor_units INTEGER NOT NULL DEFAULT 0 CHECK(sponsor_units BETWEEN 0 AND 10000),
 buyer_units INTEGER NOT NULL DEFAULT 0 CHECK(buyer_units BETWEEN 0 AND 10000),
 min_minor INTEGER NOT NULL DEFAULT 0 CHECK(min_minor BETWEEN 0 AND 10000000),
 sponsor_limit INTEGER NOT NULL DEFAULT 1 CHECK(sponsor_limit BETWEEN 1 AND 10000),
 revision INTEGER NOT NULL DEFAULT 1,
 CHECK(enabled=0 OR sponsor_units+buyer_units>0)
);
INSERT INTO avy_credit_reward_rules(channel) VALUES('referral'),('partner');
CREATE TABLE avy_credit_codes(user_id TEXT PRIMARY KEY REFERENCES users(id),code TEXT NOT NULL UNIQUE COLLATE NOCASE);
CREATE TABLE avy_credit_orders(
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id),pack_id TEXT NOT NULL REFERENCES avy_credit_packs(catalog_id),
 units INTEGER NOT NULL CHECK(units>0),price_minor INTEGER NOT NULL CHECK(price_minor>0),
 user_id TEXT NOT NULL REFERENCES users(id),request_key TEXT NOT NULL,
 code TEXT NOT NULL,channel TEXT REFERENCES avy_credit_reward_rules(channel),sponsor_id TEXT REFERENCES users(id),
 sponsor_units INTEGER NOT NULL,buyer_units INTEGER NOT NULL,sponsor_limit INTEGER NOT NULL,UNIQUE(user_id,request_key)
);
CREATE TABLE avy_credit_awards(
 buyer_id TEXT PRIMARY KEY REFERENCES users(id),order_id TEXT NOT NULL UNIQUE REFERENCES avy_credit_orders(order_id),
 sponsor_id TEXT NOT NULL REFERENCES users(id),channel TEXT NOT NULL,
 CHECK(buyer_id<>sponsor_id)
);
CREATE INDEX avy_credit_award_limit ON avy_credit_awards(sponsor_id,channel);
CREATE TABLE avy_credit_plan_rules(catalog_id TEXT PRIMARY KEY REFERENCES commercial_catalog_codes(id),units INTEGER NOT NULL CHECK(units BETWEEN 0 AND 1000000));
CREATE TABLE avy_credit_plan_orders(order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id),units INTEGER NOT NULL CHECK(units>0));
CREATE TABLE avy_credit_ledger (
 id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN('purchase','plan','referral','partner','use','restore')),
 delta INTEGER NOT NULL CHECK(delta<>0 AND (kind='use')=(delta<0)),reference TEXT NOT NULL,created_at INTEGER NOT NULL,
 UNIQUE(user_id,kind,reference)
);
CREATE INDEX avy_credit_user_history ON avy_credit_ledger(user_id,id DESC);
CREATE TRIGGER avy_credit_immutable_update BEFORE UPDATE ON avy_credit_ledger BEGIN SELECT raise(ABORT,'immutable credit ledger'); END;
CREATE TRIGGER avy_credit_immutable_delete BEFORE DELETE ON avy_credit_ledger BEGIN SELECT raise(ABORT,'immutable credit ledger'); END;
CREATE TRIGGER avy_credit_nonnegative BEFORE INSERT ON avy_credit_ledger WHEN NEW.delta<0 AND
 (SELECT coalesce(sum(delta),0) FROM avy_credit_ledger WHERE user_id=NEW.user_id)+NEW.delta<0
BEGIN SELECT raise(ABORT,'insufficient_credits'); END;

-- Snapshot recurring entitlements at order creation. Renewal orders inherit the original contract below.
CREATE TRIGGER avy_credit_plan_snapshot AFTER INSERT ON commerce_orders
WHEN NEW.id NOT LIKE 'stripe-invoice-%' AND json_array_length(NEW.items_json)=1 AND (json_extract(NEW.items_json,'$[0].type')='subscription' OR json_extract(NEW.items_json,'$[0].kind')='plan')
BEGIN
 INSERT INTO avy_credit_plan_orders SELECT NEW.id,r.units FROM avy_credit_plan_rules r JOIN commercial_catalog_codes c ON c.id=r.catalog_id
 WHERE c.sku=json_extract(NEW.items_json,'$[0].sku') AND c.active=1 AND r.units>0 AND c.billing_cycle IN('monthly','annual');
END;
CREATE TRIGGER avy_credit_award_post AFTER INSERT ON avy_credit_awards BEGIN
 INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at) SELECT NEW.sponsor_id,NEW.channel,sponsor_units,order_id,unixepoch()*1000 FROM avy_credit_orders WHERE order_id=NEW.order_id AND sponsor_units>0;
 INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at) SELECT NEW.buyer_id,NEW.channel,buyer_units,order_id,unixepoch()*1000 FROM avy_credit_orders WHERE order_id=NEW.order_id AND buyer_units>0;
END;
CREATE TRIGGER avy_credit_settle AFTER UPDATE OF status ON commerce_orders
WHEN NEW.status='paid' AND OLD.status<>'paid' AND EXISTS(SELECT 1 FROM billing_order_fulfillments WHERE order_id=NEW.id)
BEGIN
 INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at)
 SELECT NEW.user_id,'purchase',units,NEW.id,NEW.updated_at FROM avy_credit_orders WHERE order_id=NEW.id AND price_minor=NEW.total_cents AND NEW.currency='RON';
 INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at)
 SELECT NEW.user_id,'plan',units,NEW.id,NEW.updated_at FROM avy_credit_plan_orders WHERE order_id=NEW.id AND NEW.total_cents>0;
 INSERT INTO avy_credit_awards(buyer_id,order_id,sponsor_id,channel)
 SELECT NEW.user_id,p.order_id,p.sponsor_id,p.channel FROM avy_credit_orders p WHERE p.order_id=NEW.id AND p.sponsor_id IS NOT NULL AND p.sponsor_id<>NEW.user_id
 AND EXISTS(SELECT 1 FROM avy_credit_ledger WHERE user_id=NEW.user_id AND kind='purchase' AND reference=NEW.id)
 AND NOT EXISTS(SELECT 1 FROM avy_credit_ledger WHERE user_id=NEW.user_id AND kind='purchase' AND reference<>NEW.id)
 AND (SELECT count(*) FROM avy_credit_awards a WHERE a.sponsor_id=p.sponsor_id AND a.channel=p.channel)<p.sponsor_limit;
END;
CREATE TABLE avy_credit_product_rates(slug TEXT PRIMARY KEY REFERENCES product_items(slug),units INTEGER NOT NULL CHECK(units BETWEEN 0 AND 1000000));

CREATE VIEW avy_credit_catalog AS SELECT p.catalog_id,p.units,c.display_name,c.base_price_minor,c.sku,c.accounting_code,c.vat_basis_points,c.invoice_provider,c.unit_label,
 CASE WHEN c.active=1 AND c.tax_status='verified' AND c.payment_status='active' AND c.price_model='fixed' AND c.billing_cycle='one_time'
 AND c.currency='RON' AND c.base_price_minor>0 AND c.sku IS NOT NULL AND c.accounting_code IS NOT NULL THEN 1 ELSE 0 END ready
 FROM avy_credit_packs p JOIN commercial_catalog_codes c ON c.id=p.catalog_id WHERE c.active=1;
CREATE VIEW avy_credit_redeemable AS SELECT r.slug,r.units,p.name_ro FROM avy_credit_product_rates r
 JOIN product_items p ON p.slug=r.slug AND p.status='live'
 JOIN product_sales_profiles s ON s.slug=p.slug AND s.license_approved=1
 JOIN commercial_catalog_codes c ON c.entity_type='product' AND c.entity_key=p.slug AND c.active=1 AND c.tax_status='verified' AND c.payment_status='active'
 WHERE r.units>0 AND c.price_model='fixed' AND c.billing_cycle='one_time' AND c.base_price_minor=p.price_ron_cents AND c.currency='RON' AND c.base_price_minor>0;
CREATE TABLE avy_credit_redemptions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),slug TEXT NOT NULL REFERENCES product_items(slug),units INTEGER NOT NULL CHECK(units>0),created_at INTEGER NOT NULL,UNIQUE(user_id,slug));
CREATE TRIGGER avy_credit_redeem BEFORE INSERT ON avy_credit_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM avy_credit_redeemable WHERE slug=NEW.slug AND units=NEW.units)
 OR EXISTS(SELECT 1 FROM product_entitlements WHERE user_id=NEW.user_id AND slug=NEW.slug AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>NEW.created_at))
 THEN raise(ABORT,'product_unavailable') END;
END;
CREATE TRIGGER avy_credit_deliver AFTER INSERT ON avy_credit_redemptions BEGIN
 INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at) VALUES(NEW.user_id,'use',-NEW.units,NEW.id,NEW.created_at);
 INSERT INTO product_entitlements(id,user_id,slug,source,granted_at) VALUES(NEW.id,NEW.user_id,NEW.slug,'grant',NEW.created_at);
END;

CREATE VIEW avy_credit_invites AS
 SELECT r.code,u.id sponsor_id,'referral' channel FROM avy_credit_codes r JOIN users u ON u.id=r.user_id WHERE u.disabled_at IS NULL AND u.email_verified=1
 UNION ALL SELECT a.code,u.id,'partner' FROM agency_collaborators a JOIN users u ON u.id=a.account_user_id
 WHERE a.status='active' AND a.relationship='partner' AND a.archived_at IS NULL AND u.disabled_at IS NULL AND u.email_verified=1
 AND (a.starts_on='' OR a.starts_on<=date('now')) AND (a.ends_on='' OR a.ends_on>=date('now'));
CREATE TRIGGER avy_credit_order_terms BEFORE INSERT ON avy_credit_orders BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM commerce_orders WHERE id=NEW.order_id AND user_id=NEW.user_id) THEN raise(ABORT,'credit_terms_changed') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM avy_credit_catalog p WHERE p.catalog_id=NEW.pack_id AND p.units=NEW.units AND p.base_price_minor=NEW.price_minor AND ready=1) THEN raise(ABORT,'credit_terms_changed') END;
 SELECT CASE WHEN NEW.code<>'' AND NOT EXISTS(SELECT 1 FROM avy_credit_invites i JOIN avy_credit_reward_rules r ON r.channel=i.channel JOIN commerce_orders o ON o.id=NEW.order_id
 WHERE i.code=NEW.code COLLATE NOCASE AND i.sponsor_id=NEW.sponsor_id AND i.channel=NEW.channel AND i.sponsor_id<>o.user_id
 AND r.enabled=1 AND (r.eligible_pack IS NULL OR r.eligible_pack=NEW.pack_id) AND r.sponsor_units=NEW.sponsor_units AND r.buyer_units=NEW.buyer_units AND r.sponsor_limit=NEW.sponsor_limit AND NEW.price_minor>=r.min_minor
 AND NOT EXISTS(SELECT 1 FROM avy_credit_ledger l WHERE l.user_id=o.user_id AND l.kind='purchase')
 AND (SELECT count(*) FROM avy_credit_awards a WHERE a.sponsor_id=i.sponsor_id AND a.channel=i.channel)<r.sponsor_limit) THEN raise(ABORT,'credit_code_unavailable') END;
END;

-- Both the plan selector and its checkout read the same approved annual offer.
CREATE VIEW avy_product_plan_offers AS
 SELECT p.id,p.name,p.price_ron_cents,c.sku,c.accounting_code,c.invoice_provider,c.vat_basis_points,c.unit_label
 FROM partnership_plans p JOIN commercial_catalog_codes c ON c.entity_type='service' AND c.entity_key='studio-plan-'||p.id
 WHERE p.price_ron_cents>0 AND c.active=1 AND c.base_price_minor=p.price_ron_cents AND c.currency='RON'
 AND c.payment_status='active' AND c.tax_status='verified' AND c.billing_cycle='annual' AND c.price_model='fixed';
