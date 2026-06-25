-- Comment likes, topping, hot badge + user avatar
ALTER TABLE comments ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comments ADD COLUMN is_topping INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comments ADD COLUMN is_hot INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT '';
