-- Post like count for article footer actions
ALTER TABLE posts ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0;
