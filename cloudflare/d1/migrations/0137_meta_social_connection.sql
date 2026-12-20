-- Only opaque vault references and verified publishing identities are kept in D1.
CREATE TABLE meta_social_oauth_state (
  project_id TEXT PRIMARY KEY REFERENCES ai_projects(id) ON DELETE CASCADE,
  state_hash TEXT NOT NULL,
  user_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE meta_social_grants (
  project_id TEXT PRIMARY KEY REFERENCES ai_projects(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL,
  page_id TEXT NOT NULL,
  instagram_id TEXT NOT NULL,
  secret_reference TEXT NOT NULL UNIQUE,
  expires_at INTEGER,
  verified_at INTEGER NOT NULL
);
