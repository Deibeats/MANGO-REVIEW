-- MANGOAMARGO Review — Supabase Postgres Schema
-- Nota: la aplicación crea estas tablas automáticamente al iniciar si no existen.
-- También puedes pegarlo manualmente en Supabase → SQL Editor si lo prefieres.

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#FF6F57',
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  share_token TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  allow_download INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  media_type TEXT NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'in_review',
  status_updated_by TEXT,
  status_updated_at TEXT,
  password_hash TEXT,
  allow_download INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS asset_versions (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  label TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  storage_driver TEXT NOT NULL DEFAULT 'r2',
  storage_key TEXT NOT NULL,
  duration_seconds DOUBLE PRECISION,
  fps DOUBLE PRECISION NOT NULL DEFAULT 24,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES asset_versions(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  pin_number INTEGER,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT 'reviewer',
  body TEXT NOT NULL,
  timestamp_sec DOUBLE PRECISION,
  page_number INTEGER,
  pin_x DOUBLE PRECISION,
  pin_y DOUBLE PRECISION,
  annotation_json TEXT,
  resolved INTEGER NOT NULL DEFAULT 0,
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comment_attachments (
  id TEXT PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  storage_driver TEXT NOT NULL DEFAULT 'r2',
  storage_key TEXT NOT NULL,
  external_url TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client_id);
CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_versions_asset ON asset_versions(asset_id);
CREATE INDEX IF NOT EXISTS idx_comments_version ON comments(version_id);
CREATE INDEX IF NOT EXISTS idx_attachments_comment ON comment_attachments(comment_id);
