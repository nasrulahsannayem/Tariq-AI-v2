-- Tariq AI — PostgreSQL Production Schema Reference
-- Normalized relational schema matching Express storage adapter entities,
-- per-user daily quotas, RBAC groups/roles, and immutable token cost ledger.

CREATE TABLE IF NOT EXISTS users (
  uid                  TEXT PRIMARY KEY,
  email                TEXT NOT NULL UNIQUE,
  name                 TEXT NOT NULL DEFAULT '',
  photo_url            TEXT NOT NULL DEFAULT '',
  role                 TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'pro', 'vip', 'admin')),
  group_name           TEXT NOT NULL DEFAULT 'general' CHECK (group_name IN ('general', 'business', 'developer', 'vip')),
  banned               BOOLEAN NOT NULL DEFAULT FALSE,
  daily_limit_override INTEGER,
  messages_today       INTEGER NOT NULL DEFAULT 0,
  images_today         INTEGER NOT NULL DEFAULT 0,
  last_message_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  total_messages       INTEGER NOT NULL DEFAULT 0,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS folders (
  id         TEXT PRIMARY KEY,
  user_uid   TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_folders_user ON folders(user_uid);

CREATE TABLE IF NOT EXISTS chats (
  id                   TEXT PRIMARY KEY,
  user_uid             TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  title                TEXT NOT NULL,
  pinned               BOOLEAN NOT NULL DEFAULT FALSE,
  folder_id            TEXT REFERENCES folders(id) ON DELETE SET NULL,
  share_id             TEXT,
  branched_from_chat   TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chats_user_updated ON chats(user_uid, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id                 TEXT PRIMARY KEY,
  chat_id            TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role               TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  text               TEXT NOT NULL,
  model              TEXT,
  mode               TEXT,
  routed_tier        TEXT,
  route_reason       TEXT,
  latency_ms         INTEGER,
  feedback           TEXT CHECK (feedback IN ('up', 'down')),
  sources_json       JSONB NOT NULL DEFAULT '[]'::jsonb,
  compare_json       JSONB,
  compare_synthesis  TEXT,
  is_research_report BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at ASC);

CREATE TABLE IF NOT EXISTS usage_ledger (
  id                 TEXT PRIMARY KEY,
  usage_date         DATE NOT NULL DEFAULT CURRENT_DATE,
  usage_month        TEXT NOT NULL, -- YYYY-MM
  actor_type         TEXT NOT NULL CHECK (actor_type IN ('guest', 'user')),
  actor_id           TEXT NOT NULL,
  kind               TEXT NOT NULL DEFAULT 'chat' CHECK (kind IN ('chat', 'image', 'tool')),
  mode               TEXT NOT NULL,
  model              TEXT NOT NULL,
  estimated_tokens   INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  latency_ms         INTEGER NOT NULL DEFAULT 0,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_usage_ledger_month ON usage_ledger(usage_month, usage_date);
CREATE INDEX IF NOT EXISTS idx_usage_ledger_actor ON usage_ledger(actor_type, actor_id, usage_date);

CREATE TABLE IF NOT EXISTS guest_usage (
  guest_id     TEXT PRIMARY KEY,
  usage_date   DATE NOT NULL,
  used         INTEGER NOT NULL DEFAULT 0,
  image_used   INTEGER NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS memories (
  id         TEXT PRIMARY KEY,
  user_uid   TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  enabled    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_memories_user ON memories(user_uid);

CREATE TABLE IF NOT EXISTS knowledge_docs (
  id         TEXT PRIMARY KEY,
  user_uid   TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  file_name  TEXT,
  content    TEXT NOT NULL,
  size_chars INTEGER NOT NULL DEFAULT 0,
  enabled    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_knowledge_user ON knowledge_docs(user_uid);

CREATE TABLE IF NOT EXISTS lookouts (
  id          TEXT PRIMARY KEY,
  user_uid    TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  topic       TEXT NOT NULL,
  scope       TEXT NOT NULL DEFAULT 'web',
  frequency   TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly')),
  enabled     BOOLEAN NOT NULL DEFAULT TRUE,
  runs_json   JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_run_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lookouts_user ON lookouts(user_uid);

CREATE TABLE IF NOT EXISTS saved_ideas (
  id         TEXT PRIMARY KEY,
  user_uid   TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT '',
  audience   TEXT NOT NULL DEFAULT '',
  budget     TEXT NOT NULL DEFAULT '',
  details    TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'thinking' CHECK (status IN ('thinking', 'doing', 'done')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ideas_user ON saved_ideas(user_uid);

CREATE TABLE IF NOT EXISTS shop_profiles (
  user_uid        TEXT PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  shop_name       TEXT NOT NULL,
  category        TEXT NOT NULL DEFAULT '',
  delivery_charge TEXT NOT NULL DEFAULT '',
  return_policy   TEXT NOT NULL DEFAULT '',
  tone            TEXT NOT NULL DEFAULT 'friendly' CHECK (tone IN ('friendly', 'formal', 'energetic')),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS message_reports (
  id             TEXT PRIMARY KEY,
  reporter_uid   TEXT REFERENCES users(uid) ON DELETE SET NULL,
  reporter_email TEXT,
  chat_id        TEXT,
  message_id     TEXT,
  reason         TEXT NOT NULL,
  snippet        TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skills (
  id              TEXT PRIMARY KEY,
  title_bn        TEXT NOT NULL,
  title_en        TEXT NOT NULL,
  desc_bn         TEXT NOT NULL,
  desc_en         TEXT NOT NULL,
  prompt_template TEXT NOT NULL,
  system_prompt   TEXT,
  category        TEXT NOT NULL,
  enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  is_custom       BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS mcp_connectors (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  url         TEXT NOT NULL,
  transport   TEXT NOT NULL CHECK (transport IN ('http', 'sse')),
  description TEXT NOT NULL DEFAULT '',
  enabled     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_settings (
  id                      SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  gateway_base_url        TEXT NOT NULL DEFAULT '',
  encrypted_api_key       TEXT NOT NULL DEFAULT '',
  api_key_last4           TEXT NOT NULL DEFAULT '',
  default_model           TEXT NOT NULL DEFAULT '',
  fast_model              TEXT NOT NULL DEFAULT '',
  deep_model              TEXT NOT NULL DEFAULT '',
  max_tokens              INTEGER NOT NULL DEFAULT 2048,
  system_prompt           TEXT NOT NULL DEFAULT '',
  guest_daily_limit       INTEGER NOT NULL DEFAULT 3,
  user_daily_limit        INTEGER NOT NULL DEFAULT 30,
  guest_daily_image_limit INTEGER NOT NULL DEFAULT 1,
  user_daily_image_limit  INTEGER NOT NULL DEFAULT 5,
  monthly_budget_messages INTEGER NOT NULL DEFAULT 10000,
  maintenance_mode        BOOLEAN NOT NULL DEFAULT FALSE,
  notice_banner_bn        TEXT NOT NULL DEFAULT '',
  notice_banner_en        TEXT NOT NULL DEFAULT '',
  features_json           JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
