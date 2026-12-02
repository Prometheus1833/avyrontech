-- Staff-only synthetic estimates. No payment, address, artwork or supplier order.
CREATE TABLE studio_physical_rehearsals (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES users(id),
  service TEXT NOT NULL,
  supplier TEXT NOT NULL CHECK(supplier IN ('gelato','printcom','printoteca','printurionline')),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100000),
  input_json TEXT NOT NULL CHECK(json_valid(input_json)),
  result_json TEXT NOT NULL CHECK(json_valid(result_json)),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at)
);
CREATE INDEX studio_physical_rehearsal_expiry ON studio_physical_rehearsals(expires_at);
ALTER TABLE studio_physical_rehearsals ADD COLUMN state TEXT NOT NULL DEFAULT 'quoted';
ALTER TABLE studio_physical_rehearsals ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
CREATE TABLE studio_physical_rehearsal_events (
  rehearsal_id TEXT NOT NULL REFERENCES studio_physical_rehearsals(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  state TEXT NOT NULL,
  PRIMARY KEY(rehearsal_id,revision)
);
CREATE TRIGGER studio_physical_rehearsal_audit AFTER UPDATE OF state ON studio_physical_rehearsals
BEGIN
  INSERT INTO studio_physical_rehearsal_events VALUES(NEW.id,NEW.revision,NEW.state);
END;
ALTER TABLE studio_physical_rehearsals ADD COLUMN routing_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(routing_json));
ALTER TABLE studio_physical_rehearsals ADD COLUMN collaborator_id TEXT REFERENCES agency_collaborators(id) ON DELETE RESTRICT;
ALTER TABLE studio_physical_rehearsals ADD COLUMN assigned_account_id TEXT REFERENCES users(id) ON DELETE RESTRICT;
CREATE INDEX studio_physical_rehearsal_partner ON studio_physical_rehearsals(assigned_account_id,collaborator_id,expires_at);
CREATE TABLE studio_physical_rehearsal_actuals (
 rehearsal_id TEXT PRIMARY KEY REFERENCES studio_physical_rehearsals(id) ON DELETE CASCADE,
 currency TEXT NOT NULL CHECK(currency IN ('RON','EUR')),
 actual_minor INTEGER NOT NULL CHECK(actual_minor>=0),
 ron_per_unit_micros INTEGER NOT NULL CHECK(ron_per_unit_micros>0),
 landed_ron_minor INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);

-- Immutable private technical mappings. Revision history survives rehearsal expiry.
CREATE TABLE studio_physical_variant_revisions (
 catalog_id TEXT NOT NULL REFERENCES commercial_catalog_codes(id) ON DELETE RESTRICT,
 supplier TEXT NOT NULL CHECK(supplier IN ('gelato','printcom','printoteca','printurionline')),
 variant_key TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision>0),
 service TEXT NOT NULL,
 supplier_sku TEXT NOT NULL,
 material TEXT NOT NULL,
 finish TEXT NOT NULL,
 dimensions TEXT NOT NULL,
 preset TEXT NOT NULL,
 evidence TEXT NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('documented','sandbox_verified','sample_verified','suspended')),
 actor_id TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL,
 PRIMARY KEY(catalog_id,supplier,variant_key,revision)
);
