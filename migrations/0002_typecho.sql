-- Typecho-inspired extensions

-- Extend posts as unified contents (post | page)
ALTER TABLE posts ADD COLUMN type TEXT NOT NULL DEFAULT 'post';
ALTER TABLE posts ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN template TEXT DEFAULT '';
ALTER TABLE posts ADD COLUMN allow_comment INTEGER NOT NULL DEFAULT 1;
ALTER TABLE posts ADD COLUMN comments_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE posts ADD COLUMN password TEXT DEFAULT '';
ALTER TABLE posts ADD COLUMN seo_description TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_posts_type ON posts(type);

-- Hierarchical categories (Typecho metas type=category)
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  post_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS post_categories (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);

-- Comments with moderation
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  email TEXT DEFAULT '',
  url TEXT DEFAULT '',
  ip TEXT DEFAULT '',
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'approved', 'spam')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_comments_status ON comments(status);

-- Media library
CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  r2_key TEXT NOT NULL UNIQUE,
  mime_type TEXT DEFAULT '',
  size_bytes INTEGER DEFAULT 0,
  alt_text TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Custom fields per post/page
CREATE TABLE IF NOT EXISTS content_fields (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'str' CHECK (type IN ('str', 'int', 'float')),
  value TEXT DEFAULT '',
  UNIQUE(content_id, name)
);

-- New route & reading settings
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('route_category', '/category/{slug}'),
  ('route_page', '/{slug}'),
  ('route_archive', '/archives/{year}/{month}'),
  ('permalink_style', 'default'),
  ('page_suffix', ''),
  ('comment_moderation', '1'),
  ('comment_require_email', '1'),
  ('feed_full_text', '0'),
  ('date_format', 'Y-m-d'),
  ('widgets_config', '{"recent_posts":true,"recent_comments":true,"categories":true,"archives":true,"tag_cloud":true,"search":true}');

-- Default category
INSERT OR IGNORE INTO categories (name, slug, description, sort_order) VALUES
  ('默认分类', 'default', '系统默认分类', 0);
