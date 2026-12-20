-- Preserve existing feed approvals and receipts while enabling native media and Threads.
CREATE TABLE meta_social_deliveries_next (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES ai_projects(id) ON DELETE CASCADE,
  content_id TEXT NOT NULL REFERENCES ai_content_items(id) ON DELETE CASCADE,
  content_revision INTEGER NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('facebook','instagram','threads')),
  account_id TEXT NOT NULL,
  caption TEXT NOT NULL,
  image_url TEXT,
  video_url TEXT,
  alt_text TEXT CHECK(alt_text IS NULL OR length(alt_text) BETWEEN 1 AND 1000),
  reply_control TEXT CHECK(reply_control IS NULL OR (channel='threads' AND reply_control IN ('everyone','accounts_you_follow','mentioned_only','followers_only'))),
  placement TEXT NOT NULL DEFAULT 'feed' CHECK(placement IN ('feed','reel','story')),
  scheduled_at INTEGER NOT NULL,
  next_check_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued','processing','sending','verifying','published','blocked','reconcile','cancelled')),
  approved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  approval_reference TEXT,
  cancelled_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  container_id TEXT,
  submitted_at INTEGER,
  external_id TEXT,
  error_code TEXT,
  updated_at INTEGER NOT NULL,
  CHECK(image_url IS NULL OR video_url IS NULL),
  UNIQUE(project_id,content_id,channel)
);
INSERT INTO meta_social_deliveries_next(id,project_id,content_id,content_revision,channel,account_id,caption,image_url,scheduled_at,next_check_at,status,approved_by,approval_reference,cancelled_by,container_id,external_id,error_code,updated_at) SELECT id,project_id,content_id,content_revision,channel,account_id,caption,image_url,scheduled_at,next_check_at,status,approved_by,approval_reference,cancelled_by,container_id,external_id,error_code,updated_at FROM meta_social_deliveries;
DROP TABLE meta_social_deliveries;
ALTER TABLE meta_social_deliveries_next RENAME TO meta_social_deliveries;
CREATE INDEX idx_meta_deliveries_due ON meta_social_deliveries(next_check_at) WHERE status IN ('queued','processing','verifying');
CREATE INDEX idx_meta_deliveries_sending ON meta_social_deliveries(updated_at) WHERE status='sending';
CREATE INDEX idx_meta_deliveries_project ON meta_social_deliveries(project_id,scheduled_at DESC);
CREATE INDEX idx_meta_deliveries_content ON meta_social_deliveries(content_id);

-- Complete the whole material only after all of its requested channels have a receipt.
CREATE TRIGGER meta_social_delivery_complete AFTER UPDATE OF status ON meta_social_deliveries
WHEN NEW.status='published' AND NEW.external_id IS NOT NULL
BEGIN
  UPDATE ai_content_items SET status='published',published_at=NEW.updated_at,updated_at=MAX(updated_at+1,NEW.updated_at)
  WHERE id=NEW.content_id AND project_id=NEW.project_id AND updated_at=NEW.content_revision AND status='approved'
    AND NOT EXISTS (
      SELECT 1 FROM json_each(channels_json) channel WHERE NOT EXISTS (
        SELECT 1 FROM meta_social_deliveries d WHERE d.project_id=NEW.project_id AND d.content_id=NEW.content_id
          AND d.content_revision=NEW.content_revision AND d.channel=channel.value AND d.status='published' AND d.external_id IS NOT NULL
      )
    );
  UPDATE ai_social_jobs SET status='completed',updated_at=NEW.updated_at
  WHERE content_id=NEW.content_id AND project_id=NEW.project_id AND status='approved' AND EXISTS (
    SELECT 1 FROM ai_content_items WHERE id=NEW.content_id AND project_id=NEW.project_id AND status='published'
  );
END;
