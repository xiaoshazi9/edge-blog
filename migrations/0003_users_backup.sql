-- User profiles & comment auth
ALTER TABLE users ADD COLUMN email TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN display_name TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'administrator';
ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE comments ADD COLUMN author_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('comment_allow_guest', '1'),
  ('comment_require_login', '0'),
  ('allow_registration', '1');
