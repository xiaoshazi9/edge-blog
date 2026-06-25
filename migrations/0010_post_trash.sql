-- Soft-delete (recycle bin) for posts and pages
ALTER TABLE posts ADD COLUMN deleted_at TEXT;
CREATE INDEX IF NOT EXISTS idx_posts_deleted_at ON posts(deleted_at);
