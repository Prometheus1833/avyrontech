-- Both stale-generation recovery statements only inspect generating jobs.
CREATE INDEX idx_ai_social_jobs_generating_updated
  ON ai_social_jobs(updated_at)
  WHERE status = 'generating';
