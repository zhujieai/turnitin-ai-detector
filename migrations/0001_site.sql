-- Sessions, entitlements, metering, scan metadata, contact messages and events.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS entitlements (
  account_id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  limit_monthly INTEGER NOT NULL,
  period_end INTEGER,
  pack_credits INTEGER NOT NULL DEFAULT 0,
  stripe_customer_id TEXT
);
CREATE TABLE IF NOT EXISTS metering_counts (
  account_id TEXT NOT NULL,
  period TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, period)
);
CREATE INDEX IF NOT EXISTS idx_metering_period ON metering_counts (period);
CREATE TABLE IF NOT EXISTS scan_meta (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  score REAL NOT NULL,
  chars INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT DEFAULT ''
);
