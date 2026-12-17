-- HA*NZI accounts. Apply with: npx wrangler d1 execute hanzi --remote --file migrations/0001_init.sql
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_sub TEXT NOT NULL UNIQUE,
  name TEXT,
  username TEXT COLLATE NOCASE,
  avatar TEXT,                      -- small WebP data URL, at most about 60 KB
  username_changed_at INTEGER,      -- ms since epoch; enforces one change per 24 hours
  avatar_changed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users (username COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,      -- sha-256 of the cookie token
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS items (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  k TEXT NOT NULL,                  -- v:word, n:note key, m:bookmark, p:passage, r:story read, t:story time, s:setting
  data TEXT,                        -- JSON
  updated_at INTEGER NOT NULL,      -- client time of the change; the newest wins
  rev INTEGER NOT NULL,             -- server time of the write; used to pull changes
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, k)
);
CREATE INDEX IF NOT EXISTS idx_items_rev ON items (user_id, rev);
