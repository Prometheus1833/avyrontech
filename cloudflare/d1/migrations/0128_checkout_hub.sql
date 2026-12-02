CREATE TABLE checkout_order_contacts(
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id),name TEXT NOT NULL,email TEXT NOT NULL,address TEXT NOT NULL,tax_id TEXT NOT NULL
);
-- One immutable confirmation per settled order, including subscription renewals.
CREATE TABLE checkout_receipts(
  order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id),
  email TEXT NOT NULL,
  receipt_token TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(32)))),
  created_at INTEGER NOT NULL,
  next_at INTEGER NOT NULL,
  first_attempt INTEGER,
  refunded_at INTEGER,
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','accepted','review')),
  provider_id TEXT
);
CREATE INDEX checkout_receipts_due ON checkout_receipts(state,next_at);
CREATE TRIGGER checkout_receipt_paid AFTER UPDATE OF status ON commerce_orders
WHEN NEW.status='paid' AND OLD.status!='paid' AND (EXISTS(SELECT 1 FROM billing_order_fulfillments WHERE order_id=NEW.id) OR EXISTS(SELECT 1 FROM checkout_credit_payments WHERE order_id=NEW.id))
BEGIN
  INSERT INTO checkout_receipts(order_id,email,created_at,next_at)
    SELECT NEW.id,CASE WHEN u.id LIKE 'guest-%' THEN bp.invoice_email ELSE u.email END,NEW.updated_at,NEW.updated_at
    FROM users u LEFT JOIN billing_profiles bp ON bp.user_id=u.id WHERE u.id=NEW.user_id;
END;

CREATE TABLE checkout_staff_offers(
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id), issuer TEXT NOT NULL REFERENCES users(id),
 request_id TEXT NOT NULL, request_hash TEXT NOT NULL, guest_token TEXT,
 UNIQUE(issuer,request_id)
);

-- Both payment entry points claim a tender before contacting the processor or
-- debiting AVY. The old ledger remains in whole credits. Carry is in hundredths.
CREATE TABLE checkout_tenders(
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id), tender TEXT NOT NULL CHECK(tender IN('card','avy'))
);
CREATE TABLE checkout_credit_payments(
 order_id TEXT PRIMARY KEY REFERENCES commerce_orders(id),user_id TEXT NOT NULL REFERENCES users(id),
 minor INTEGER NOT NULL CHECK(minor>0),whole_debit INTEGER NOT NULL CHECK(typeof(whole_debit)='integer' AND whole_debit>=0),
 carry_after INTEGER NOT NULL CHECK(typeof(carry_after)='integer' AND carry_after BETWEEN 0 AND 99),created_at INTEGER NOT NULL
);
CREATE INDEX checkout_credit_history ON checkout_credit_payments(user_id,created_at);
CREATE TABLE checkout_credit_change(user_id TEXT PRIMARY KEY REFERENCES users(id), minor INTEGER NOT NULL CHECK(minor BETWEEN 0 AND 99));
CREATE TRIGGER checkout_credit_validate BEFORE INSERT ON checkout_credit_payments BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM commerce_orders o JOIN checkout_tenders t ON t.order_id=o.id AND t.tender='avy'
 WHERE o.id=NEW.order_id AND o.user_id=NEW.user_id AND o.currency='RON' AND o.total_cents=NEW.minor AND o.status IN('requested','quoted','accepted')
 AND o.requires_manual_quote=0 AND NOT EXISTS(SELECT 1 FROM json_each(o.items_json) j WHERE coalesce(json_extract(j.value,'$.type'),'') IN ('subscription','avy_credits') OR json_extract(j.value,'$.period') IN ('monthly','annual') OR EXISTS(SELECT 1 FROM commercial_catalog_codes c WHERE c.sku=json_extract(j.value,'$.sku') AND c.category='avy-credits'))
 AND NOT EXISTS(SELECT 1 FROM billing_checkout_sessions WHERE order_id=o.id AND status IN('created','pending','paid')))
 THEN raise(ABORT,'checkout_credit_ineligible') END;
 SELECT CASE WHEN NEW.whole_debit*100+coalesce((SELECT minor FROM checkout_credit_change WHERE user_id=NEW.user_id),0)-NEW.minor!=NEW.carry_after THEN raise(ABORT,'checkout_credit_changed') END;
END;
CREATE TRIGGER checkout_credit_settle AFTER INSERT ON checkout_credit_payments BEGIN
 INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at)
 SELECT NEW.user_id,'use',-NEW.whole_debit,NEW.order_id,NEW.created_at WHERE NEW.whole_debit>0;
 INSERT INTO checkout_credit_change VALUES(NEW.user_id,NEW.carry_after) ON CONFLICT(user_id) DO UPDATE SET minor=excluded.minor;
 UPDATE commerce_orders SET status='paid',updated_at=NEW.created_at WHERE id=NEW.order_id;
 INSERT INTO product_entitlements(id,user_id,slug,source,order_id,granted_at)
 SELECT lower(hex(randomblob(16))),NEW.user_id,CASE WHEN json_extract(j.value,'$.kind')='item' THEN json_extract(j.value,'$.id') ELSE json_extract(j.value,'$.productSlug') END,'purchase',NEW.order_id,NEW.created_at
 FROM commerce_orders o,json_each(o.items_json) j WHERE o.id=NEW.order_id AND (json_extract(j.value,'$.kind')='item' OR (json_extract(j.value,'$.type')='product' AND json_extract(j.value,'$.sku')!='custom-request' AND json_extract(j.value,'$.productSlug') IS NOT NULL)) GROUP BY 3;
 INSERT INTO product_entitlements(id,user_id,plan,source,order_id,granted_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.user_id,json_extract(j.value,'$.id'),'purchase',NEW.order_id,NEW.created_at,NEW.created_at+31536000000
 FROM commerce_orders o,json_each(o.items_json) j WHERE o.id=NEW.order_id AND json_extract(j.value,'$.kind')='plan';
END;

-- Staff receipts use the mail queue only. WhatsApp opt-in covers buyer updates.
DROP TRIGGER guest_digital_chat_queue;
CREATE TRIGGER guest_digital_chat_queue AFTER INSERT ON guest_digital_mail
WHEN NEW.stage IN('ready','received','refund') AND EXISTS(SELECT 1 FROM guest_digital_orders WHERE id=NEW.order_id AND whatsapp_opted_at IS NOT NULL AND whatsapp IS NOT NULL)
BEGIN INSERT INTO guest_digital_chat(order_id,stage,next_at) VALUES(NEW.order_id,NEW.stage,NEW.next_at); END;
