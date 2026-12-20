CREATE TABLE threads_social_oauth_state (
  project_id TEXT PRIMARY KEY REFERENCES ai_projects(id) ON DELETE CASCADE,
  state_hash TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE threads_social_grants (
  project_id TEXT PRIMARY KEY REFERENCES ai_projects(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  label TEXT NOT NULL,
  secret_reference TEXT NOT NULL,
  verified_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
