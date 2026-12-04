-- Private operational decisions; never enables public orders or dispatch.
CREATE TABLE studio_physical_qualifications (
  supplier TEXT NOT NULL CHECK(supplier IN ('gelato','printcom','printoteca','printurionline')),
  scope TEXT NOT NULL CHECK(scope IN ('supplier','division','service','variant')),
  scope_key TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  decision TEXT NOT NULL CHECK(decision IN ('approved','suspended')),
  evidence TEXT NOT NULL CHECK(length(trim(evidence)) BETWEEN 4 AND 240),
  actor_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY(supplier,scope,scope_key,revision)
);
