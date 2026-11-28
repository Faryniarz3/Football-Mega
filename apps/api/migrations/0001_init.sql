-- Foundation schema. Multi-user from day one (friends later = no migration of existing data).
-- Bet tables are intentionally NOT here yet: they get designed from real bet-slip samples (Phase 3).

CREATE TABLE users (
  id           TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Bearer tokens used by the phone app and the iOS Shortcut. Only the SHA-256 hash is stored.
CREATE TABLE api_tokens (
  token_hash   TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label        TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_used_at TEXT
);
CREATE INDEX idx_api_tokens_user ON api_tokens(user_id);

-- One row per linked platform account/league (e.g. "ESPN - Work League").
-- config_json: non-secret settings (username, league IDs).
-- credentials_enc: AES-GCM encrypted secrets (ESPN cookies, Yahoo tokens, Kalshi key). NULL if none.
CREATE TABLE connections (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider        TEXT NOT NULL,
  label           TEXT NOT NULL,
  config_json     TEXT NOT NULL DEFAULT '{}',
  credentials_enc TEXT,
  status          TEXT NOT NULL DEFAULT 'active', -- active | auth_expired | disabled
  last_error      TEXT,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_connections_user ON connections(user_id);
