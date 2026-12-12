-- Keep the entitlement ID, existing invoices and commercial references for the annual plan.
UPDATE partnership_plans SET name='Avy Partner Max', updated_at=unixepoch()*1000 WHERE id='studio';
UPDATE commercial_catalog_codes SET display_name='Avy Partner Max', updated_at=unixepoch()*1000
WHERE entity_type='service' AND entity_key='studio-plan-studio';

INSERT INTO commercial_catalog_codes
  (id,entity_type,entity_key,display_name,accounting_code,sku,category,base_price_minor,currency,
   vat_basis_points,payment_route,payment_status,active,unit_label,price_model,billing_cycle,tax_status,created_at,updated_at)
VALUES
  ('growth_social-media-manager','service','social-media-manager','Social Media Manager','AVY-SMM-SVC','svc-social-media-manager','growth',NULL,'RON',
   0,'unconfigured','needs_configuration',1,'lună','quote','monthly','unverified',unixepoch()*1000,unixepoch()*1000),
  ('growth_sub-social-start','service','sub-social-start','Social Media Manager — Start','AVY-SMM-STR','sub-social-start','growth',49900,'RON',
   0,'unconfigured','needs_configuration',1,'lună','fixed','monthly','unverified',unixepoch()*1000,unixepoch()*1000),
  ('growth_sub-social-growth','service','sub-social-growth','Social Media Manager — Growth','AVY-SMM-GRW','sub-social-growth','growth',69900,'RON',
   0,'unconfigured','needs_configuration',1,'lună','fixed','monthly','unverified',unixepoch()*1000,unixepoch()*1000),
  ('growth_sub-social-max','service','sub-social-max','Social Media Manager — Max','AVY-SMM-MAX','sub-social-max','growth',99900,'RON',
   0,'unconfigured','needs_configuration',1,'lună','fixed','monthly','unverified',unixepoch()*1000,unixepoch()*1000)
ON CONFLICT(entity_type,entity_key) DO NOTHING;
