-- HA*NZI's data in the shared Forever Accounts database ("wikinova"), keyed by the Forever user id. Run once:
--   npx wrangler d1 execute wikinova --remote --file migrations/0002_forever.sql
-- Forever Hub empties this table for a user when they delete their account (src/apps.js there).
CREATE TABLE IF NOT EXISTS hanzi_items (
  user_id TEXT NOT NULL,
  k TEXT NOT NULL,                  -- see functions/api/sync.js for the key types
  data TEXT,                        -- JSON
  updated_at INTEGER NOT NULL,      -- client time of the change; the newest wins
  rev INTEGER NOT NULL,             -- server time of the write; used to pull changes
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, k)
);
CREATE INDEX IF NOT EXISTS idx_hanzi_items_rev ON hanzi_items (user_id, rev);
