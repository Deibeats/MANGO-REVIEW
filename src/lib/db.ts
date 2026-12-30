import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type {
  AiReviewRule,
  AnnotationShape,
  Asset,
  AssetStatus,
  AssetVersion,
  Client,
  CommentAttachment,
  MediaType,
  Project,
  ReviewComment,
  StorageDriver,
} from './types';
import { generateId, generateShareToken, hashPassword } from './auth';
import { buildMediaUrl } from './storage';

type Row = Record<string, unknown>;

interface SqlAdapter {
  driver: 'postgres' | 'sqlite';
  all: (sql: string, params?: unknown[]) => Promise<Row[]>;
  get: (sql: string, params?: unknown[]) => Promise<Row | undefined>;
  run: (sql: string, params?: unknown[]) => Promise<void>;
  exec: (sql: string) => Promise<void>;
}

type SqliteStatement = {
  run: (...params: unknown[]) => unknown;
  get: (...params: unknown[]) => Row | undefined;
  all: (...params: unknown[]) => Row[];
};

type SqliteDatabase = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
};

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'mango-review.sqlite');

declare global {
  // eslint-disable-next-line no-var
  var __mangoSqlAdapter: SqlAdapter | undefined;
  // eslint-disable-next-line no-var
  var __mangoDbInitPromise: Promise<SqlAdapter> | undefined;
}

export function getDatabaseDriver(): 'postgres' | 'sqlite' {
  return process.env.DATABASE_URL ? 'postgres' : 'sqlite';
}

function toPgSql(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS clients (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#FF6F57',
    notes TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    share_token TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    allow_download INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS assets (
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
  )`,
  `CREATE TABLE IF NOT EXISTS asset_versions (
    id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    label TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    storage_driver TEXT NOT NULL DEFAULT 'local',
    storage_key TEXT NOT NULL,
    duration_seconds DOUBLE PRECISION,
    fps DOUBLE PRECISION NOT NULL DEFAULT 24,
    notes TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS comments (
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
  )`,
  `CREATE TABLE IF NOT EXISTS comment_attachments (
    id TEXT PRIMARY KEY,
    comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    storage_driver TEXT NOT NULL DEFAULT 'local',
    storage_key TEXT NOT NULL,
    external_url TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS catalog_overrides (
    catalog_slug TEXT NOT NULL,
    section_id TEXT NOT NULL,
    custom_title TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (catalog_slug, section_id)
  )`,
  `CREATE TABLE IF NOT EXISTS catalog_shot_tags (
    catalog_slug TEXT NOT NULL,
    shot_key TEXT NOT NULL,
    shot_type TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (catalog_slug, shot_key)
  )`,
  `CREATE TABLE IF NOT EXISTS catalog_shot_meta (
    catalog_slug TEXT NOT NULL,
    shot_key TEXT NOT NULL,
    meta_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (catalog_slug, shot_key)
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_shot_state (
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    selected_option_idx INTEGER NOT NULL DEFAULT 0,
    approval_status TEXT NOT NULL DEFAULT 'pending',
    updated_by TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (storyboard_slug, shot_id)
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_comments (
    id TEXT PRIMARY KEY,
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_editor_notes (
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    note TEXT NOT NULL,
    updated_by TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (storyboard_slug, shot_id)
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_activity_log (
    id TEXT PRIMARY KEY,
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_shot_extras (
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    added_catalog_ids_json TEXT NOT NULL DEFAULT '[]',
    excluded_option_ids_json TEXT NOT NULL DEFAULT '[]',
    updated_by TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (storyboard_slug, shot_id)
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_shot_sequences (
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    option_ids_json TEXT NOT NULL DEFAULT '[]',
    updated_by TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (storyboard_slug, shot_id)
  )`,
  `CREATE TABLE IF NOT EXISTS storyboard_shot_overrides (
    storyboard_slug TEXT NOT NULL,
    shot_id TEXT NOT NULL,
    overrides_json TEXT NOT NULL DEFAULT '{}',
    updated_by TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (storyboard_slug, shot_id)
  )`,
  `CREATE TABLE IF NOT EXISTS ai_review_rules (
    id TEXT PRIMARY KEY,
    client_id TEXT REFERENCES clients(id) ON DELETE CASCADE,
    category TEXT NOT NULL DEFAULT 'General',
    rule_text TEXT NOT NULL,
    source_comment_id TEXT,
    created_by TEXT NOT NULL DEFAULT 'David (MANGOAMARGO)',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client_id)`,
  `CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id)`,
  `CREATE INDEX IF NOT EXISTS idx_versions_asset ON asset_versions(asset_id)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_version ON comments(version_id)`,
  `CREATE INDEX IF NOT EXISTS idx_attachments_comment ON comment_attachments(comment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sb_comments_slug ON storyboard_comments(storyboard_slug, shot_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sb_activity_slug ON storyboard_activity_log(storyboard_slug, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_ai_rules_client ON ai_review_rules(client_id)`,
];

async function initAdapter(): Promise<SqlAdapter> {
  if (globalThis.__mangoSqlAdapter) return globalThis.__mangoSqlAdapter;

  let adapter: SqlAdapter;

  if (process.env.DATABASE_URL) {
    const rawConnStr = process.env.DATABASE_URL.trim();
    const isLocalhost = /localhost|127\.0\.0\.1/.test(rawConnStr);
    // Remove sslmode query param so pg honors ssl: { rejectUnauthorized: false } cleanly with Supabase pooler
    let connStr = rawConnStr;
    try {
      const parsed = new URL(rawConnStr);
      parsed.searchParams.delete('sslmode');
      connStr = parsed.toString();
    } catch {
      connStr = rawConnStr;
    }
    const pool = new Pool({
      connectionString: connStr,
      ssl: isLocalhost ? undefined : { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 10000,
    });

    adapter = {
      driver: 'postgres',
      all: async (sql, params = []) => {
        const res = await pool.query(toPgSql(sql), params);
        return res.rows as Row[];
      },
      get: async (sql, params = []) => {
        const res = await pool.query(toPgSql(sql), params);
        return res.rows[0] as Row | undefined;
      },
      run: async (sql, params = []) => {
        await pool.query(toPgSql(sql), params);
      },
      exec: async (sql) => {
        await pool.query(sql);
      },
    };
  } else {
    if (process.env.VERCEL) {
      throw new Error(
        'Falta configurar la variable DATABASE_URL (Supabase) en Vercel → Settings → Environment Variables y hacer Redeploy.'
      );
    }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
    const sqliteMod = (getBuiltin ? getBuiltin('node:sqlite') : null) as
      | { DatabaseSync: new (p: string) => SqliteDatabase }
      | null;
    if (!sqliteMod?.DatabaseSync) {
      throw new Error('Node.js 22+ node:sqlite or DATABASE_URL (Supabase Postgres) is required.');
    }
    const db = new sqliteMod.DatabaseSync(DB_PATH);
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA journal_mode = WAL;');

    adapter = {
      driver: 'sqlite',
      all: async (sql, params = []) => db.prepare(sql).all(...params),
      get: async (sql, params = []) => db.prepare(sql).get(...params),
      run: async (sql, params = []) => {
        db.prepare(sql).run(...params);
      },
      exec: async (sql) => {
        db.exec(sql);
      },
    };
  }

  for (const stmt of SCHEMA_STATEMENTS) {
    await adapter.exec(stmt);
  }

  // Idempotent migrations for AI draft comments on existing databases
  const commentAlterStatements =
    adapter.driver === 'postgres'
      ? [
          `ALTER TABLE comments ADD COLUMN IF NOT EXISTS is_ai_draft INTEGER NOT NULL DEFAULT 0`,
          `ALTER TABLE comments ADD COLUMN IF NOT EXISTS ai_category TEXT`,
        ]
      : [
          `ALTER TABLE comments ADD COLUMN is_ai_draft INTEGER NOT NULL DEFAULT 0`,
          `ALTER TABLE comments ADD COLUMN ai_category TEXT`,
        ];
  for (const alterSql of commentAlterStatements) {
    try {
      await adapter.exec(alterSql);
    } catch {
      // Column already exists (SQLite)
    }
  }

  await seedInitialClientsIfEmpty(adapter);
  globalThis.__mangoSqlAdapter = adapter;
  return adapter;
}

async function getDb(): Promise<SqlAdapter> {
  if (globalThis.__mangoSqlAdapter) return globalThis.__mangoSqlAdapter;
  if (!globalThis.__mangoDbInitPromise) {
    globalThis.__mangoDbInitPromise = initAdapter().catch((err) => {
      globalThis.__mangoDbInitPromise = undefined;
      throw err;
    });
  }
  return globalThis.__mangoDbInitPromise;
}

async function seedInitialClientsIfEmpty(db: SqlAdapter): Promise<void> {
  const countRow = await db.get('SELECT COUNT(*) as cnt FROM clients');
  const count = Number(countRow?.cnt ?? 0);
  if (count > 0) {
    // Sync legacy default starter colors to each client's distinct brand palette (non-destructive)
    await db.run("UPDATE clients SET color = '#E30613' WHERE LOWER(name) = 'calidra' AND color = '#FFC557'");
    await db.run("UPDATE clients SET color = '#84CC16' WHERE LOWER(name) = 'red ambiental' AND color = '#10B981'");
    await db.run("UPDATE clients SET color = '#F96302' WHERE LOWER(name) LIKE '%home depot%' AND color = '#FF6F57'");
    return;
  }

  const now = new Date().toISOString();
  const starterClients = [
    { name: 'Calidra', color: '#E30613', notes: 'Videos de capacitación, onboarding y plantas' },
    { name: 'Zinc Nacional', color: '#3B82F6', notes: 'Comunicación interna, diseño y producción corporativa' },
    { name: 'Red Ambiental', color: '#84CC16', notes: 'Institucionales, animación y dron' },
    { name: 'Celestica', color: '#8B5CF6', notes: 'NDA estricto — usar contraseña y bloquear descarga' },
    { name: 'The Home Depot', color: '#F96302', notes: 'Fotografía SKU y Content Lab' },
  ];

  for (const c of starterClients) {
    await db.run(
      'INSERT INTO clients (id, name, color, notes, created_at) VALUES (?, ?, ?, ?, ?)',
      [generateId('cli'), c.name, c.color, c.notes, now]
    );
  }
}

function mapVersion(row: Row): AssetVersion {
  const storageDriver = String(row.storage_driver) as StorageDriver;
  const storageKey = String(row.storage_key);
  return {
    id: String(row.id),
    asset_id: String(row.asset_id),
    version_number: Number(row.version_number),
    label: String(row.label),
    original_filename: String(row.original_filename),
    mime_type: String(row.mime_type),
    file_size: Number(row.file_size),
    storage_driver: storageDriver,
    storage_key: storageKey,
    media_url: buildMediaUrl(storageDriver, storageKey),
    duration_seconds: row.duration_seconds != null ? Number(row.duration_seconds) : null,
    fps: row.fps != null ? Number(row.fps) : 24,
    notes: row.notes != null ? String(row.notes) : null,
    created_at: String(row.created_at),
    open_comments_count: row.open_comments_count != null ? Number(row.open_comments_count) : undefined,
    resolved_comments_count:
      row.resolved_comments_count != null ? Number(row.resolved_comments_count) : undefined,
  };
}

function mapAsset(row: Row): Asset {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    project_name: row.project_name != null ? String(row.project_name) : undefined,
    client_id: row.client_id != null ? String(row.client_id) : undefined,
    client_name: row.client_name != null ? String(row.client_name) : undefined,
    client_color: row.client_color != null ? String(row.client_color) : undefined,
    title: String(row.title),
    media_type: String(row.media_type) as MediaType,
    share_token: String(row.share_token),
    status: String(row.status) as AssetStatus,
    status_updated_by: row.status_updated_by != null ? String(row.status_updated_by) : null,
    status_updated_at: row.status_updated_at != null ? String(row.status_updated_at) : null,
    has_password: Boolean(row.password_hash),
    allow_download: Boolean(Number(row.allow_download)),
    created_at: String(row.created_at),
    open_comments_count: row.open_comments_count != null ? Number(row.open_comments_count) : undefined,
    total_comments_count: row.total_comments_count != null ? Number(row.total_comments_count) : undefined,
  };
}

// ==================== CLIENTS ====================

export async function listClients(): Promise<Client[]> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT c.*, (SELECT COUNT(*) FROM projects p WHERE p.client_id = c.id) as project_count
     FROM clients c
     ORDER BY LOWER(c.name) ASC`
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    color: String(r.color),
    notes: r.notes != null ? String(r.notes) : null,
    created_at: String(r.created_at),
    project_count: Number(r.project_count ?? 0),
  }));
}

export async function createClient(input: { name: string; color?: string; notes?: string }): Promise<Client> {
  const db = await getDb();
  const id = generateId('cli');
  const now = new Date().toISOString();
  const color = input.color || '#FF6F57';
  await db.run('INSERT INTO clients (id, name, color, notes, created_at) VALUES (?, ?, ?, ?, ?)', [
    id,
    input.name.trim(),
    color,
    input.notes?.trim() || null,
    now,
  ]);
  return {
    id,
    name: input.name.trim(),
    color,
    notes: input.notes?.trim() || null,
    created_at: now,
    project_count: 0,
  };
}

export async function deleteClient(id: string): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM clients WHERE id = ?', [id]);
}

// ==================== PROJECTS ====================

export async function listProjects(clientId?: string): Promise<Project[]> {
  const db = await getDb();
  const sql = `
    SELECT p.*, c.name as client_name, c.color as client_color,
      (SELECT COUNT(*) FROM assets a WHERE a.project_id = p.id) as asset_count,
      (SELECT a.share_token FROM assets a WHERE a.project_id = p.id ORDER BY a.created_at DESC LIMIT 1) as latest_asset_token,
      (SELECT a.title FROM assets a WHERE a.project_id = p.id ORDER BY a.created_at DESC LIMIT 1) as latest_asset_title,
      (SELECT COUNT(*) FROM comments cm
         JOIN asset_versions av ON cm.version_id = av.id
         JOIN assets a ON av.asset_id = a.id
        WHERE a.project_id = p.id AND cm.parent_id IS NULL AND cm.resolved = 0 AND COALESCE(cm.is_ai_draft, 0) = 0) as open_comments_count
    FROM projects p
    JOIN clients c ON c.id = p.client_id
    ${clientId ? 'WHERE p.client_id = ?' : ''}
    ORDER BY p.created_at DESC
  `;
  const rows = clientId ? await db.all(sql, [clientId]) : await db.all(sql);
  const allAssets = await db.all(
    'SELECT project_id, title FROM assets ORDER BY created_at ASC'
  );
  const titlesByProject = new Map<string, string[]>();
  for (const a of allAssets) {
    const pid = String(a.project_id);
    const list = titlesByProject.get(pid) || [];
    list.push(String(a.title));
    titlesByProject.set(pid, list);
  }
  return rows.map((r) => {
    const pid = String(r.id);
    return {
      id: pid,
      client_id: String(r.client_id),
      client_name: String(r.client_name),
      client_color: String(r.client_color),
      name: String(r.name),
      description: r.description != null ? String(r.description) : null,
      share_token: String(r.share_token),
      has_password: Boolean(r.password_hash),
      allow_download: Boolean(Number(r.allow_download)),
      created_at: String(r.created_at),
      asset_count: Number(r.asset_count ?? 0),
      open_comments_count: Number(r.open_comments_count ?? 0),
      latest_asset_token: r.latest_asset_token != null ? String(r.latest_asset_token) : null,
      latest_asset_title: r.latest_asset_title != null ? String(r.latest_asset_title) : null,
      asset_titles: titlesByProject.get(pid) || [],
    };
  });
}

export async function getProjectById(id: string): Promise<Project | null> {
  const db = await getDb();
  const r = await db.get(
    `SELECT p.*, c.name as client_name, c.color as client_color,
       (SELECT COUNT(*) FROM assets a WHERE a.project_id = p.id) as asset_count
     FROM projects p
     JOIN clients c ON c.id = p.client_id
     WHERE p.id = ?`,
    [id]
  );
  if (!r) return null;
  return {
    id: String(r.id),
    client_id: String(r.client_id),
    client_name: String(r.client_name),
    client_color: String(r.client_color),
    name: String(r.name),
    description: r.description != null ? String(r.description) : null,
    share_token: String(r.share_token),
    has_password: Boolean(r.password_hash),
    allow_download: Boolean(Number(r.allow_download)),
    created_at: String(r.created_at),
    asset_count: Number(r.asset_count ?? 0),
  };
}

export async function getProjectByShareToken(
  token: string
): Promise<(Project & { password_hash: string | null }) | null> {
  const db = await getDb();
  const r = await db.get(
    `SELECT p.*, c.name as client_name, c.color as client_color
     FROM projects p
     JOIN clients c ON c.id = p.client_id
     WHERE p.share_token = ?`,
    [token]
  );
  if (!r) return null;
  return {
    id: String(r.id),
    client_id: String(r.client_id),
    client_name: String(r.client_name),
    client_color: String(r.client_color),
    name: String(r.name),
    description: r.description != null ? String(r.description) : null,
    share_token: String(r.share_token),
    has_password: Boolean(r.password_hash),
    password_hash: r.password_hash != null ? String(r.password_hash) : null,
    allow_download: Boolean(Number(r.allow_download)),
    created_at: String(r.created_at),
  };
}

export async function createProject(input: {
  client_id: string;
  name: string;
  description?: string;
  password?: string;
  allow_download?: boolean;
}): Promise<Project> {
  const db = await getDb();
  const id = generateId('prj');
  const shareToken = generateShareToken(input.name);
  const now = new Date().toISOString();
  const pwdHash = input.password?.trim() ? hashPassword(input.password.trim()) : null;
  const allowDl = input.allow_download === false ? 0 : 1;

  await db.run(
    `INSERT INTO projects (id, client_id, name, description, share_token, password_hash, allow_download, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.client_id, input.name.trim(), input.description?.trim() || null, shareToken, pwdHash, allowDl, now]
  );

  return (await getProjectById(id))!;
}

export async function updateProjectSettings(
  id: string,
  input: { name?: string; description?: string; password?: string | null; allow_download?: boolean }
): Promise<Project | null> {
  const db = await getDb();
  const existing = await db.get('SELECT * FROM projects WHERE id = ?', [id]);
  if (!existing) return null;

  const name = input.name !== undefined ? input.name.trim() : String(existing.name);
  const description = input.description !== undefined ? input.description.trim() || null : existing.description;
  let passwordHash = existing.password_hash;
  if (input.password === null || input.password === '') {
    passwordHash = null;
  } else if (typeof input.password === 'string') {
    passwordHash = hashPassword(input.password.trim());
  }
  const allowDownload =
    input.allow_download !== undefined ? (input.allow_download ? 1 : 0) : Number(existing.allow_download);

  await db.run(
    'UPDATE projects SET name = ?, description = ?, password_hash = ?, allow_download = ? WHERE id = ?',
    [name, description, passwordHash, allowDownload, id]
  );

  return getProjectById(id);
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM projects WHERE id = ?', [id]);
}

// ==================== ASSETS & VERSIONS ====================

export async function listAssetVersions(assetId: string): Promise<AssetVersion[]> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT av.*,
      (SELECT COUNT(*) FROM comments cm WHERE cm.version_id = av.id AND cm.parent_id IS NULL AND cm.resolved = 0) as open_comments_count,
      (SELECT COUNT(*) FROM comments cm WHERE cm.version_id = av.id AND cm.parent_id IS NULL AND cm.resolved = 1) as resolved_comments_count
     FROM asset_versions av
     WHERE av.asset_id = ?
     ORDER BY av.version_number ASC`,
    [assetId]
  );
  return rows.map(mapVersion);
}

export async function listAssetsByProject(projectId: string): Promise<Asset[]> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT a.*, p.name as project_name, c.id as client_id, c.name as client_name, c.color as client_color,
      (SELECT COUNT(*) FROM comments cm
         JOIN asset_versions av ON cm.version_id = av.id
        WHERE av.asset_id = a.id AND cm.parent_id IS NULL AND cm.resolved = 0) as open_comments_count,
      (SELECT COUNT(*) FROM comments cm
         JOIN asset_versions av ON cm.version_id = av.id
        WHERE av.asset_id = a.id AND cm.parent_id IS NULL) as total_comments_count
     FROM assets a
     JOIN projects p ON p.id = a.project_id
     JOIN clients c ON c.id = p.client_id
     WHERE a.project_id = ?
     ORDER BY a.created_at DESC`,
    [projectId]
  );

  const result: Asset[] = [];
  for (const row of rows) {
    const asset = mapAsset(row);
    const versions = await listAssetVersions(asset.id);
    asset.versions = versions;
    asset.latest_version = versions[versions.length - 1];
    result.push(asset);
  }
  return result;
}

export async function getAssetWithVersions(
  lookup: { id?: string; shareToken?: string }
): Promise<(Asset & { password_hash: string | null }) | null> {
  const db = await getDb();
  const where = lookup.id ? 'a.id = ?' : 'a.share_token = ?';
  const param = lookup.id ?? lookup.shareToken;
  const row = await db.get(
    `SELECT a.*, p.name as project_name, c.id as client_id, c.name as client_name, c.color as client_color
     FROM assets a
     JOIN projects p ON p.id = a.project_id
     JOIN clients c ON c.id = p.client_id
     WHERE ${where}`,
    [param]
  );
  if (!row) return null;

  const asset = mapAsset(row);
  const versions = await listAssetVersions(asset.id);
  asset.versions = versions;
  asset.latest_version = versions[versions.length - 1];
  return {
    ...asset,
    password_hash: row.password_hash != null ? String(row.password_hash) : null,
  };
}

export async function createAssetWithInitialVersion(input: {
  project_id: string;
  title: string;
  media_type: MediaType;
  original_filename: string;
  mime_type: string;
  file_size: number;
  storage_driver: StorageDriver;
  storage_key: string;
  duration_seconds?: number | null;
  fps?: number;
  notes?: string;
  password?: string;
  allow_download?: boolean;
}): Promise<Asset> {
  const db = await getDb();
  const assetId = generateId('ast');
  const versionId = generateId('ver');
  const shareToken = generateShareToken(input.title);
  const now = new Date().toISOString();

  const project = await db.get('SELECT allow_download, password_hash FROM projects WHERE id = ?', [
    input.project_id,
  ]);
  const allowDl =
    input.allow_download !== undefined
      ? input.allow_download
        ? 1
        : 0
      : project
        ? Number(project.allow_download)
        : 1;
  const pwdHash = input.password?.trim() ? hashPassword(input.password.trim()) : null;

  await db.run(
    `INSERT INTO assets (id, project_id, title, media_type, share_token, status, password_hash, allow_download, created_at)
     VALUES (?, ?, ?, ?, ?, 'in_review', ?, ?, ?)`,
    [assetId, input.project_id, input.title.trim(), input.media_type, shareToken, pwdHash, allowDl, now]
  );

  await db.run(
    `INSERT INTO asset_versions (id, asset_id, version_number, label, original_filename, mime_type, file_size, storage_driver, storage_key, duration_seconds, fps, notes, created_at)
     VALUES (?, ?, 1, 'V1', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      versionId,
      assetId,
      input.original_filename,
      input.mime_type,
      input.file_size,
      input.storage_driver,
      input.storage_key,
      input.duration_seconds ?? null,
      input.fps ?? 24,
      input.notes?.trim() || null,
      now,
    ]
  );

  return (await getAssetWithVersions({ id: assetId }))!;
}

export async function addAssetVersion(input: {
  asset_id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  storage_driver: StorageDriver;
  storage_key: string;
  duration_seconds?: number | null;
  fps?: number;
  notes?: string;
}): Promise<AssetVersion> {
  const db = await getDb();
  const maxRow = await db.get(
    'SELECT MAX(version_number) as max_v FROM asset_versions WHERE asset_id = ?',
    [input.asset_id]
  );
  const nextNum = Number(maxRow?.max_v ?? 0) + 1;
  const versionId = generateId('ver');
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO asset_versions (id, asset_id, version_number, label, original_filename, mime_type, file_size, storage_driver, storage_key, duration_seconds, fps, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      versionId,
      input.asset_id,
      nextNum,
      `V${nextNum}`,
      input.original_filename,
      input.mime_type,
      input.file_size,
      input.storage_driver,
      input.storage_key,
      input.duration_seconds ?? null,
      input.fps ?? 24,
      input.notes?.trim() || null,
      now,
    ]
  );

  await db.run(
    `UPDATE assets SET status = 'in_review', status_updated_by = NULL, status_updated_at = ? WHERE id = ?`,
    [now, input.asset_id]
  );

  const row = (await db.get('SELECT * FROM asset_versions WHERE id = ?', [versionId]))!;
  return mapVersion(row);
}

export async function updateAssetStatus(
  assetId: string,
  status: AssetStatus,
  updatedBy: string
): Promise<Asset | null> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.run(
    'UPDATE assets SET status = ?, status_updated_by = ?, status_updated_at = ? WHERE id = ?',
    [status, updatedBy.trim(), now, assetId]
  );
  return getAssetWithVersions({ id: assetId });
}

export async function updateAssetSettings(
  assetId: string,
  input: { title?: string; password?: string | null; allow_download?: boolean }
): Promise<Asset | null> {
  const db = await getDb();
  const existing = await db.get('SELECT * FROM assets WHERE id = ?', [assetId]);
  if (!existing) return null;

  const title = input.title !== undefined ? input.title.trim() : String(existing.title);
  let passwordHash = existing.password_hash;
  if (input.password === null || input.password === '') {
    passwordHash = null;
  } else if (typeof input.password === 'string') {
    passwordHash = hashPassword(input.password.trim());
  }
  const allowDownload =
    input.allow_download !== undefined ? (input.allow_download ? 1 : 0) : Number(existing.allow_download);

  await db.run('UPDATE assets SET title = ?, password_hash = ?, allow_download = ? WHERE id = ?', [
    title,
    passwordHash,
    allowDownload,
    assetId,
  ]);

  return getAssetWithVersions({ id: assetId });
}

export async function deleteAsset(assetId: string): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM assets WHERE id = ?', [assetId]);
}

export async function getVersionById(versionId: string): Promise<AssetVersion | null> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM asset_versions WHERE id = ?', [versionId]);
  return row ? mapVersion(row) : null;
}

export async function updateVersionMetadata(
  versionId: string,
  fps?: number | null,
  durationSeconds?: number | null
): Promise<void> {
  const db = await getDb();
  const existing = await db.get('SELECT fps, duration_seconds FROM asset_versions WHERE id = ?', [
    versionId,
  ]);
  if (!existing) return;
  const nextFps = fps && Number.isFinite(fps) && fps > 0 ? fps : Number(existing.fps || 24);
  const nextDur =
    durationSeconds && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : existing.duration_seconds;
  await db.run('UPDATE asset_versions SET fps = ?, duration_seconds = ? WHERE id = ?', [
    nextFps,
    nextDur,
    versionId,
  ]);
}

// ==================== COMMENTS & ATTACHMENTS ====================

export async function listCommentsByVersion(
  versionId: string,
  options?: { includeAiDrafts?: boolean }
): Promise<ReviewComment[]> {
  const db = await getDb();
  const includeDrafts = Boolean(options?.includeAiDrafts);
  const rows = await db.all(
    includeDrafts
      ? `SELECT * FROM comments
         WHERE version_id = ?
         ORDER BY COALESCE(timestamp_sec, 999999) ASC, COALESCE(page_number, 999999) ASC, created_at ASC`
      : `SELECT * FROM comments
         WHERE version_id = ? AND COALESCE(is_ai_draft, 0) = 0
         ORDER BY COALESCE(timestamp_sec, 999999) ASC, COALESCE(page_number, 999999) ASC, created_at ASC`,
    [versionId]
  );

  const commentIds = rows.map((r) => String(r.id));
  const attachmentsMap = new Map<string, CommentAttachment[]>();

  if (commentIds.length > 0) {
    const placeholders = commentIds.map(() => '?').join(',');
    const attRows = await db.all(
      `SELECT * FROM comment_attachments WHERE comment_id IN (${placeholders}) ORDER BY created_at ASC`,
      commentIds
    );
    for (const a of attRows) {
      const cid = String(a.comment_id);
      const list = attachmentsMap.get(cid) ?? [];
      const driver = String(a.storage_driver) as StorageDriver;
      const key = String(a.storage_key);
      list.push({
        id: String(a.id),
        comment_id: cid,
        original_filename: String(a.original_filename),
        mime_type: String(a.mime_type),
        file_size: Number(a.file_size),
        storage_driver: driver,
        storage_key: key,
        external_url: a.external_url != null ? String(a.external_url) : null,
        url:
          driver === 'gdrive' && a.external_url
            ? `/api/attachments/${String(a.id)}`
            : buildMediaUrl(driver, key),
        created_at: String(a.created_at),
      });
      attachmentsMap.set(cid, list);
    }
  }

  const mapped: ReviewComment[] = rows.map((r) => {
    let annotations: AnnotationShape[] = [];
    if (r.annotation_json) {
      try {
        annotations = JSON.parse(String(r.annotation_json));
      } catch {
        annotations = [];
      }
    }
    const cleanDisplayName = (raw: string) =>
      raw.replace(/\s*\(\s*MANGO\s*AMARGO\s*\)\s*/gi, '').trim() || raw;
    return {
      id: String(r.id),
      version_id: String(r.version_id),
      parent_id: r.parent_id != null ? String(r.parent_id) : null,
      pin_number: r.pin_number != null ? Number(r.pin_number) : null,
      author_name: cleanDisplayName(String(r.author_name)),
      author_role: (String(r.author_role) === 'studio' ? 'studio' : 'reviewer') as 'reviewer' | 'studio',
      body: String(r.body),
      timestamp_sec: r.timestamp_sec != null ? Number(r.timestamp_sec) : null,
      page_number: r.page_number != null ? Number(r.page_number) : null,
      pin_x: r.pin_x != null ? Number(r.pin_x) : null,
      pin_y: r.pin_y != null ? Number(r.pin_y) : null,
      annotations,
      resolved: Boolean(Number(r.resolved)),
      resolved_by: r.resolved_by != null ? cleanDisplayName(String(r.resolved_by)) : null,
      resolved_at: r.resolved_at != null ? String(r.resolved_at) : null,
      is_ai_draft: Boolean(Number(r.is_ai_draft ?? 0)),
      ai_category: r.ai_category != null ? String(r.ai_category) : null,
      created_at: String(r.created_at),
      attachments: attachmentsMap.get(String(r.id)) ?? [],
      replies: [],
    };
  });

  const byId = new Map<string, ReviewComment>();
  const roots: ReviewComment[] = [];

  for (const c of mapped) {
    byId.set(c.id, c);
  }
  for (const c of mapped) {
    if (c.parent_id && byId.has(c.parent_id)) {
      byId.get(c.parent_id)!.replies!.push(c);
    } else if (!c.parent_id) {
      roots.push(c);
    }
  }

  for (const root of roots) {
    root.replies?.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  return roots;
}

export async function createComment(input: {
  version_id: string;
  parent_id?: string | null;
  author_name: string;
  author_role?: 'reviewer' | 'studio';
  body: string;
  timestamp_sec?: number | null;
  page_number?: number | null;
  pin_x?: number | null;
  pin_y?: number | null;
  annotations?: AnnotationShape[];
  is_ai_draft?: boolean;
  ai_category?: string | null;
  attachments?: Array<{
    original_filename: string;
    mime_type: string;
    file_size: number;
    storage_driver: StorageDriver;
    storage_key: string;
    external_url?: string | null;
  }>;
}): Promise<ReviewComment> {
  const db = await getDb();
  const id = generateId('cmt');
  const now = new Date().toISOString();

  let pinNumber: number | null = null;
  if (!input.parent_id) {
    const maxPin = await db.get(
      'SELECT MAX(pin_number) as max_pin FROM comments WHERE version_id = ? AND parent_id IS NULL',
      [input.version_id]
    );
    pinNumber = Number(maxPin?.max_pin ?? 0) + 1;
  }

  const annotationJson =
    input.annotations && input.annotations.length > 0 ? JSON.stringify(input.annotations) : null;

  await db.run(
    `INSERT INTO comments
      (id, version_id, parent_id, pin_number, author_name, author_role, body, timestamp_sec, page_number, pin_x, pin_y, annotation_json, resolved, is_ai_draft, ai_category, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      id,
      input.version_id,
      input.parent_id || null,
      pinNumber,
      input.author_name.trim(),
      input.author_role || 'reviewer',
      input.body.trim(),
      input.timestamp_sec ?? null,
      input.page_number ?? null,
      input.pin_x ?? null,
      input.pin_y ?? null,
      annotationJson,
      input.is_ai_draft ? 1 : 0,
      input.ai_category?.trim() || null,
      now,
    ]
  );

  if (input.attachments && input.attachments.length > 0) {
    for (const att of input.attachments) {
      await db.run(
        `INSERT INTO comment_attachments
          (id, comment_id, original_filename, mime_type, file_size, storage_driver, storage_key, external_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generateId('att'),
          id,
          att.original_filename,
          att.mime_type,
          att.file_size,
          att.storage_driver,
          att.storage_key,
          att.external_url || null,
          now,
        ]
      );
    }
  }

  const all = await listCommentsByVersion(input.version_id, { includeAiDrafts: true });
  const findComment = (list: ReviewComment[]): ReviewComment | undefined => {
    for (const c of list) {
      if (c.id === id) return c;
      if (c.replies) {
        const found = findComment(c.replies);
        if (found) return found;
      }
    }
    return undefined;
  };
  return findComment(all)!;
}

export async function toggleCommentResolved(
  commentId: string,
  resolved: boolean,
  resolvedBy: string
): Promise<{ id: string; resolved: boolean; resolved_by: string | null; resolved_at: string | null } | null> {
  const db = await getDb();
  const existing = await db.get('SELECT id FROM comments WHERE id = ?', [commentId]);
  if (!existing) return null;

  const now = resolved ? new Date().toISOString() : null;
  const by = resolved ? resolvedBy.trim() : null;
  await db.run('UPDATE comments SET resolved = ?, resolved_by = ?, resolved_at = ? WHERE id = ?', [
    resolved ? 1 : 0,
    by,
    now,
    commentId,
  ]);

  return { id: commentId, resolved, resolved_by: by, resolved_at: now };
}

export async function updateCommentBody(
  commentId: string,
  body: string
): Promise<{ id: string; body: string } | null> {
  const db = await getDb();
  const existing = await db.get('SELECT id FROM comments WHERE id = ?', [commentId]);
  if (!existing) return null;
  const clean = body.trim();
  if (!clean) return null;
  await db.run('UPDATE comments SET body = ? WHERE id = ?', [clean, commentId]);
  return { id: commentId, body: clean };
}

export async function deleteComment(commentId: string): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM comments WHERE id = ?', [commentId]);
}

// ==================== AI VIDEO REVIEW DRAFTS & LEARNING RULES ====================

export async function publishAiDraftComment(
  commentId: string,
  options?: { body?: string; authorName?: string }
): Promise<boolean> {
  const db = await getDb();
  const existing = await db.get('SELECT id, body FROM comments WHERE id = ?', [commentId]);
  if (!existing) return false;
  const nextBody = options?.body?.trim() ? options.body.trim() : String(existing.body);
  const nextAuthor = options?.authorName?.trim() || 'David';
  await db.run(
    `UPDATE comments SET is_ai_draft = 0, body = ?, author_name = ?, author_role = 'studio' WHERE id = ?`,
    [nextBody, nextAuthor, commentId]
  );
  return true;
}

export async function publishAllAiDraftsForVersion(
  versionId: string,
  authorName = 'David'
): Promise<number> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT id FROM comments WHERE version_id = ? AND COALESCE(is_ai_draft, 0) = 1`,
    [versionId]
  );
  if (rows.length === 0) return 0;
  await db.run(
    `UPDATE comments SET is_ai_draft = 0, author_name = ?, author_role = 'studio'
     WHERE version_id = ? AND COALESCE(is_ai_draft, 0) = 1`,
    [authorName.trim() || 'David', versionId]
  );
  return rows.length;
}

export async function deleteAllAiDraftsForVersion(versionId: string): Promise<number> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT id FROM comments WHERE version_id = ? AND COALESCE(is_ai_draft, 0) = 1`,
    [versionId]
  );
  if (rows.length === 0) return 0;
  await db.run(
    `DELETE FROM comments WHERE version_id = ? AND COALESCE(is_ai_draft, 0) = 1`,
    [versionId]
  );
  return rows.length;
}

export async function listAiReviewRules(clientId?: string | null): Promise<AiReviewRule[]> {
  const db = await getDb();
  const rows = clientId
    ? await db.all(
        `SELECT r.*, c.name AS client_name
         FROM ai_review_rules r
         LEFT JOIN clients c ON c.id = r.client_id
         WHERE r.client_id IS NULL OR r.client_id = ?
         ORDER BY CASE WHEN r.client_id IS NULL THEN 0 ELSE 1 END ASC, r.created_at DESC`,
        [clientId]
      )
    : await db.all(
        `SELECT r.*, c.name AS client_name
         FROM ai_review_rules r
         LEFT JOIN clients c ON c.id = r.client_id
         ORDER BY CASE WHEN r.client_id IS NULL THEN 0 ELSE 1 END ASC, r.created_at DESC`
      );

  return rows.map((r) => ({
    id: String(r.id),
    client_id: r.client_id != null ? String(r.client_id) : null,
    client_name: r.client_name != null ? String(r.client_name) : null,
    category: String(r.category || 'General'),
    rule_text: String(r.rule_text),
    source_comment_id: r.source_comment_id != null ? String(r.source_comment_id) : null,
    created_by: String(r.created_by || 'David (MANGOAMARGO)'),
    created_at: String(r.created_at),
  }));
}

export async function createAiReviewRule(input: {
  client_id?: string | null;
  category?: string;
  rule_text: string;
  source_comment_id?: string | null;
  created_by?: string;
}): Promise<AiReviewRule> {
  const db = await getDb();
  const id = generateId('airule');
  const now = new Date().toISOString();
  const clientId = input.client_id?.trim() || null;
  const category = input.category?.trim() || 'General';
  const ruleText = input.rule_text.trim();
  const createdBy = input.created_by?.trim() || 'David (MANGOAMARGO)';

  await db.run(
    `INSERT INTO ai_review_rules (id, client_id, category, rule_text, source_comment_id, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, clientId, category, ruleText, input.source_comment_id || null, createdBy, now]
  );

  const row = (await db.get(
    `SELECT r.*, c.name AS client_name
     FROM ai_review_rules r
     LEFT JOIN clients c ON c.id = r.client_id
     WHERE r.id = ?`,
    [id]
  ))!;

  return {
    id: String(row.id),
    client_id: row.client_id != null ? String(row.client_id) : null,
    client_name: row.client_name != null ? String(row.client_name) : null,
    category: String(row.category || 'General'),
    rule_text: String(row.rule_text),
    source_comment_id: row.source_comment_id != null ? String(row.source_comment_id) : null,
    created_by: String(row.created_by),
    created_at: String(row.created_at),
  };
}

export async function deleteAiReviewRule(ruleId: string): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM ai_review_rules WHERE id = ?', [ruleId]);
}

export async function listRecentStudioCalibrationComments(
  clientId?: string | null,
  limit = 14
): Promise<Array<{ client_name: string; asset_title: string; timestamp_sec: number | null; body: string }>> {
  const db = await getDb();
  const rows = await db.all(
    `SELECT c.body, c.timestamp_sec, a.title AS asset_title, cl.name AS client_name,
            CASE WHEN p.client_id = ? THEN 0 ELSE 1 END AS client_priority
     FROM comments c
     INNER JOIN asset_versions v ON v.id = c.version_id
     INNER JOIN assets a ON a.id = v.asset_id
     INNER JOIN projects p ON p.id = a.project_id
     INNER JOIN clients cl ON cl.id = p.client_id
     WHERE c.parent_id IS NULL
       AND COALESCE(c.is_ai_draft, 0) = 0
       AND c.author_role = 'studio'
       AND LENGTH(TRIM(c.body)) >= 12
     ORDER BY client_priority ASC, c.created_at DESC
     LIMIT ?`,
    [clientId || '', limit]
  );

  return rows.map((r) => ({
    client_name: String(r.client_name || ''),
    asset_title: String(r.asset_title || ''),
    timestamp_sec: r.timestamp_sec != null ? Number(r.timestamp_sec) : null,
    body: String(r.body),
  }));
}

export async function getAttachmentById(attachmentId: string): Promise<CommentAttachment | null> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM comment_attachments WHERE id = ?', [attachmentId]);
  if (!row) return null;
  const driver = String(row.storage_driver) as StorageDriver;
  const key = String(row.storage_key);
  return {
    id: String(row.id),
    comment_id: String(row.comment_id),
    original_filename: String(row.original_filename),
    mime_type: String(row.mime_type),
    file_size: Number(row.file_size),
    storage_driver: driver,
    storage_key: key,
    external_url: row.external_url != null ? String(row.external_url) : null,
    url: buildMediaUrl(driver, key),
    created_at: String(row.created_at),
  };
}

export async function getCatalogOverrides(
  catalogSlug: string
): Promise<Record<string, { title: string; updated_at: string }>> {
  const db = await getDb();
  const rows = await db.all(
    'SELECT section_id, custom_title, updated_at FROM catalog_overrides WHERE catalog_slug = ?',
    [catalogSlug]
  );
  const map: Record<string, { title: string; updated_at: string }> = {};
  for (const r of rows) {
    map[String(r.section_id)] = {
      title: String(r.custom_title),
      updated_at: String(r.updated_at),
    };
  }
  return map;
}

export async function upsertCatalogOverride(
  catalogSlug: string,
  sectionId: string,
  customTitle: string | null
): Promise<void> {
  const db = await getDb();
  const trimmed = customTitle?.trim() || '';
  if (!trimmed) {
    await db.run(
      'DELETE FROM catalog_overrides WHERE catalog_slug = ? AND section_id = ?',
      [catalogSlug, sectionId]
    );
    return;
  }
  const now = new Date().toISOString();
  const existing = await db.get(
    'SELECT section_id FROM catalog_overrides WHERE catalog_slug = ? AND section_id = ?',
    [catalogSlug, sectionId]
  );
  if (existing) {
    await db.run(
      'UPDATE catalog_overrides SET custom_title = ?, updated_at = ? WHERE catalog_slug = ? AND section_id = ?',
      [trimmed, now, catalogSlug, sectionId]
    );
  } else {
    await db.run(
      'INSERT INTO catalog_overrides (catalog_slug, section_id, custom_title, updated_at) VALUES (?, ?, ?, ?)',
      [catalogSlug, sectionId, trimmed, now]
    );
  }
}

export async function resetCatalogOverrides(catalogSlug: string): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM catalog_overrides WHERE catalog_slug = ?', [catalogSlug]);
}

export async function getCatalogShotTags(
  catalogSlug: string
): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.all(
    'SELECT shot_key, shot_type FROM catalog_shot_tags WHERE catalog_slug = ?',
    [catalogSlug]
  );
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[String(r.shot_key)] = String(r.shot_type);
  }
  return map;
}

export async function upsertCatalogShotTag(
  catalogSlug: string,
  shotKey: string,
  shotType: string | null
): Promise<void> {
  const db = await getDb();
  const trimmed = shotType?.trim() || '';
  if (!trimmed) {
    await db.run(
      'DELETE FROM catalog_shot_tags WHERE catalog_slug = ? AND shot_key = ?',
      [catalogSlug, shotKey]
    );
    return;
  }
  const now = new Date().toISOString();
  const existing = await db.get(
    'SELECT shot_key FROM catalog_shot_tags WHERE catalog_slug = ? AND shot_key = ?',
    [catalogSlug, shotKey]
  );
  if (existing) {
    await db.run(
      'UPDATE catalog_shot_tags SET shot_type = ?, updated_at = ? WHERE catalog_slug = ? AND shot_key = ?',
      [trimmed, now, catalogSlug, shotKey]
    );
  } else {
    await db.run(
      'INSERT INTO catalog_shot_tags (catalog_slug, shot_key, shot_type, updated_at) VALUES (?, ?, ?, ?)',
      [catalogSlug, shotKey, trimmed, now]
    );
  }
}

export interface CatalogShotMetaRecord {
  targetSectionId?: string;
  environment?: string;
  lighting?: string;
  tags?: string[];
  subfolder?: string;
  driveUrl?: string;
  hidden?: boolean;
  doNotUse?: boolean;
  doNotUseBy?: string;
}

export async function getCatalogShotMeta(
  catalogSlug: string
): Promise<Record<string, CatalogShotMetaRecord>> {
  const db = await getDb();
  const rows = await db.all(
    'SELECT shot_key, meta_json FROM catalog_shot_meta WHERE catalog_slug = ?',
    [catalogSlug]
  );
  const map: Record<string, CatalogShotMetaRecord> = {};
  for (const r of rows) {
    try {
      const parsed = JSON.parse(String(r.meta_json)) as CatalogShotMetaRecord;
      if (parsed && typeof parsed === 'object') {
        map[String(r.shot_key)] = parsed;
      }
    } catch {
      // Ignore malformed row
    }
  }
  return map;
}

export async function upsertCatalogShotMeta(
  catalogSlug: string,
  shotKey: string,
  meta: CatalogShotMetaRecord | null
): Promise<void> {
  const db = await getDb();
  const isEmpty =
    !meta ||
    Object.values(meta).every(
      (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0)
    );
  if (isEmpty) {
    await db.run(
      'DELETE FROM catalog_shot_meta WHERE catalog_slug = ? AND shot_key = ?',
      [catalogSlug, shotKey]
    );
    return;
  }
  const now = new Date().toISOString();
  const serialized = JSON.stringify(meta);
  const existing = await db.get(
    'SELECT shot_key FROM catalog_shot_meta WHERE catalog_slug = ? AND shot_key = ?',
    [catalogSlug, shotKey]
  );
  if (existing) {
    await db.run(
      'UPDATE catalog_shot_meta SET meta_json = ?, updated_at = ? WHERE catalog_slug = ? AND shot_key = ?',
      [serialized, now, catalogSlug, shotKey]
    );
  } else {
    await db.run(
      'INSERT INTO catalog_shot_meta (catalog_slug, shot_key, meta_json, updated_at) VALUES (?, ?, ?, ?)',
      [catalogSlug, shotKey, serialized, now]
    );
  }
}

export type StoryboardApprovalStatus = 'pending' | 'approved' | 'changes';

export interface StoryboardShotStateRecord {
  selectedOptionIdx: number;
  approvalStatus: StoryboardApprovalStatus;
  updatedBy: string | null;
  updatedAt: string;
}

export interface StoryboardCommentRecord {
  id: string;
  shotId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface StoryboardEditorNoteRecord {
  note: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface StoryboardActivityRecord {
  id: string;
  shotId: string;
  actorName: string;
  actionType: string;
  summary: string;
  createdAt: string;
}

export interface StoryboardShotExtrasRecord {
  addedCatalogIds: number[];
  excludedOptionIds: string[];
  sequenceOptionIds?: string[] | null;
  updatedBy: string | null;
  updatedAt: string;
}

export interface StoryboardShotTextOverride {
  title?: string;
  scriptLine?: string;
  visualAction?: string;
  locationName?: string;
  catalogSectionId?: string;
  updatedBy?: string | null;
  updatedAt?: string;
}

export async function getStoryboardState(storyboardSlug: string): Promise<{
  shots: Record<string, StoryboardShotStateRecord>;
  comments: Record<string, StoryboardCommentRecord[]>;
  editorNotes: Record<string, StoryboardEditorNoteRecord>;
  activity: StoryboardActivityRecord[];
  shotExtras: Record<string, StoryboardShotExtrasRecord>;
  shotOverrides: Record<string, StoryboardShotTextOverride>;
}> {
  const db = await getDb();
  const stateRows = await db.all(
    'SELECT shot_id, selected_option_idx, approval_status, updated_by, updated_at FROM storyboard_shot_state WHERE storyboard_slug = ?',
    [storyboardSlug]
  );
  const shots: Record<string, StoryboardShotStateRecord> = {};
  for (const r of stateRows) {
    const statusRaw = String(r.approval_status || 'pending');
    const approvalStatus: StoryboardApprovalStatus =
      statusRaw === 'approved' || statusRaw === 'changes' ? statusRaw : 'pending';
    shots[String(r.shot_id)] = {
      selectedOptionIdx: Number(r.selected_option_idx || 0),
      approvalStatus,
      updatedBy: r.updated_by ? String(r.updated_by) : null,
      updatedAt: String(r.updated_at || ''),
    };
  }

  const commentRows = await db.all(
    'SELECT id, shot_id, author_name, body, created_at FROM storyboard_comments WHERE storyboard_slug = ? ORDER BY created_at ASC',
    [storyboardSlug]
  );
  const comments: Record<string, StoryboardCommentRecord[]> = {};
  for (const r of commentRows) {
    const sid = String(r.shot_id);
    if (!comments[sid]) comments[sid] = [];
    comments[sid].push({
      id: String(r.id),
      shotId: sid,
      authorName: String(r.author_name),
      body: String(r.body),
      createdAt: String(r.created_at),
    });
  }

  const editorRows = await db.all(
    'SELECT shot_id, note, updated_by, updated_at FROM storyboard_editor_notes WHERE storyboard_slug = ?',
    [storyboardSlug]
  );
  const editorNotes: Record<string, StoryboardEditorNoteRecord> = {};
  for (const r of editorRows) {
    const txt = String(r.note || '').trim();
    if (!txt) continue;
    editorNotes[String(r.shot_id)] = {
      note: txt,
      updatedBy: r.updated_by ? String(r.updated_by) : null,
      updatedAt: String(r.updated_at || ''),
    };
  }

  const activityRows = await db.all(
    'SELECT id, shot_id, actor_name, action_type, summary, created_at FROM storyboard_activity_log WHERE storyboard_slug = ? ORDER BY created_at DESC LIMIT 300',
    [storyboardSlug]
  );
  const activity: StoryboardActivityRecord[] = activityRows.map((r) => ({
    id: String(r.id),
    shotId: String(r.shot_id),
    actorName: String(r.actor_name),
    actionType: String(r.action_type),
    summary: String(r.summary),
    createdAt: String(r.created_at),
  }));

  const extrasRows = await db.all(
    'SELECT shot_id, added_catalog_ids_json, excluded_option_ids_json, updated_by, updated_at FROM storyboard_shot_extras WHERE storyboard_slug = ?',
    [storyboardSlug]
  );
  const shotExtras: Record<string, StoryboardShotExtrasRecord> = {};
  for (const r of extrasRows) {
    let added: number[] = [];
    let excluded: string[] = [];
    try {
      const a = JSON.parse(String(r.added_catalog_ids_json || '[]'));
      if (Array.isArray(a)) added = a.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    } catch {}
    try {
      const e = JSON.parse(String(r.excluded_option_ids_json || '[]'));
      if (Array.isArray(e)) excluded = e.map(String).filter(Boolean);
    } catch {}
    shotExtras[String(r.shot_id)] = {
      addedCatalogIds: added,
      excludedOptionIds: excluded,
      sequenceOptionIds: null,
      updatedBy: r.updated_by ? String(r.updated_by) : null,
      updatedAt: String(r.updated_at || ''),
    };
  }

  const seqRows = await db.all(
    'SELECT shot_id, option_ids_json, updated_by, updated_at FROM storyboard_shot_sequences WHERE storyboard_slug = ?',
    [storyboardSlug]
  );
  for (const r of seqRows) {
    const sid = String(r.shot_id);
    let seqIds: string[] = [];
    try {
      const parsed = JSON.parse(String(r.option_ids_json || '[]'));
      if (Array.isArray(parsed)) seqIds = parsed.map(String).filter(Boolean).slice(0, 3);
    } catch {}
    if (!shotExtras[sid]) {
      shotExtras[sid] = {
        addedCatalogIds: [],
        excludedOptionIds: [],
        sequenceOptionIds: seqIds,
        updatedBy: r.updated_by ? String(r.updated_by) : null,
        updatedAt: String(r.updated_at || ''),
      };
    } else {
      shotExtras[sid].sequenceOptionIds = seqIds;
    }
  }

  const overrideRows = await db.all(
    'SELECT shot_id, overrides_json, updated_by, updated_at FROM storyboard_shot_overrides WHERE storyboard_slug = ?',
    [storyboardSlug]
  );
  const shotOverrides: Record<string, StoryboardShotTextOverride> = {};
  for (const r of overrideRows) {
    try {
      const parsed = JSON.parse(String(r.overrides_json || '{}')) as StoryboardShotTextOverride;
      if (parsed && typeof parsed === 'object') {
        shotOverrides[String(r.shot_id)] = {
          ...parsed,
          updatedBy: r.updated_by ? String(r.updated_by) : null,
          updatedAt: String(r.updated_at || ''),
        };
      }
    } catch {}
  }

  return { shots, comments, editorNotes, activity, shotExtras, shotOverrides };
}

export async function upsertStoryboardShotTextOverride(
  storyboardSlug: string,
  shotId: string,
  patch: {
    title?: string;
    scriptLine?: string;
    visualAction?: string;
    locationName?: string;
    catalogSectionId?: string;
  },
  updatedBy: string | null
): Promise<StoryboardShotTextOverride> {
  const db = await getDb();
  const now = new Date().toISOString();
  const cleanActor = updatedBy ? updatedBy.trim().slice(0, 80) : null;
  const clean: StoryboardShotTextOverride = {};
  if (typeof patch.title === 'string' && patch.title.trim()) {
    clean.title = patch.title.trim().slice(0, 200);
  }
  if (typeof patch.scriptLine === 'string' && patch.scriptLine.trim()) {
    clean.scriptLine = patch.scriptLine.trim().slice(0, 600);
  }
  if (typeof patch.visualAction === 'string' && patch.visualAction.trim()) {
    clean.visualAction = patch.visualAction.trim().slice(0, 1200);
  }
  if (typeof patch.locationName === 'string' && patch.locationName.trim()) {
    clean.locationName = patch.locationName.trim().slice(0, 240);
  }
  if (typeof patch.catalogSectionId === 'string' && patch.catalogSectionId.trim()) {
    clean.catalogSectionId = patch.catalogSectionId.trim().slice(0, 120);
  }

  const json = JSON.stringify(clean);
  const existing = await db.get(
    'SELECT shot_id FROM storyboard_shot_overrides WHERE storyboard_slug = ? AND shot_id = ?',
    [storyboardSlug, shotId]
  );
  if (existing) {
    await db.run(
      'UPDATE storyboard_shot_overrides SET overrides_json = ?, updated_by = ?, updated_at = ? WHERE storyboard_slug = ? AND shot_id = ?',
      [json, cleanActor, now, storyboardSlug, shotId]
    );
  } else {
    await db.run(
      'INSERT INTO storyboard_shot_overrides (storyboard_slug, shot_id, overrides_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)',
      [storyboardSlug, shotId, json, cleanActor, now]
    );
  }

  return { ...clean, updatedBy: cleanActor, updatedAt: now };
}

export async function upsertStoryboardShotExtras(
  storyboardSlug: string,
  shotId: string,
  patch: {
    addedCatalogIds?: number[];
    excludedOptionIds?: string[];
    sequenceOptionIds?: string[] | null;
    updatedBy?: string | null;
  }
): Promise<StoryboardShotExtrasRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const existing = await db.get(
    'SELECT added_catalog_ids_json, excluded_option_ids_json, updated_by FROM storyboard_shot_extras WHERE storyboard_slug = ? AND shot_id = ?',
    [storyboardSlug, shotId]
  );

  let curAdded: number[] = [];
  let curExcluded: string[] = [];
  if (existing) {
    try {
      curAdded = JSON.parse(String(existing.added_catalog_ids_json || '[]'));
    } catch {}
    try {
      curExcluded = JSON.parse(String(existing.excluded_option_ids_json || '[]'));
    } catch {}
  }

  const addedCatalogIds =
    patch.addedCatalogIds !== undefined
      ? Array.from(new Set(patch.addedCatalogIds.map(Number).filter((n) => Number.isFinite(n) && n > 0))).slice(0, 20)
      : curAdded;
  const excludedOptionIds =
    patch.excludedOptionIds !== undefined
      ? Array.from(new Set(patch.excludedOptionIds.map(String).filter(Boolean))).slice(0, 30)
      : curExcluded;
  const updatedBy =
    patch.updatedBy !== undefined
      ? patch.updatedBy
      : existing?.updated_by
        ? String(existing.updated_by)
        : null;

  const addedJson = JSON.stringify(addedCatalogIds);
  const excludedJson = JSON.stringify(excludedOptionIds);

  if (existing) {
    await db.run(
      'UPDATE storyboard_shot_extras SET added_catalog_ids_json = ?, excluded_option_ids_json = ?, updated_by = ?, updated_at = ? WHERE storyboard_slug = ? AND shot_id = ?',
      [addedJson, excludedJson, updatedBy, now, storyboardSlug, shotId]
    );
  } else {
    await db.run(
      'INSERT INTO storyboard_shot_extras (storyboard_slug, shot_id, added_catalog_ids_json, excluded_option_ids_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [storyboardSlug, shotId, addedJson, excludedJson, updatedBy, now]
    );
  }

  let sequenceOptionIds: string[] | null = null;
  if (patch.sequenceOptionIds !== undefined) {
    if (patch.sequenceOptionIds === null) {
      await db.run(
        'DELETE FROM storyboard_shot_sequences WHERE storyboard_slug = ? AND shot_id = ?',
        [storyboardSlug, shotId]
      );
      sequenceOptionIds = null;
    } else {
      sequenceOptionIds = Array.from(
        new Set(patch.sequenceOptionIds.map(String).filter(Boolean))
      ).slice(0, 3);
      const seqJson = JSON.stringify(sequenceOptionIds);
      const existingSeq = await db.get(
        'SELECT shot_id FROM storyboard_shot_sequences WHERE storyboard_slug = ? AND shot_id = ?',
        [storyboardSlug, shotId]
      );
      if (existingSeq) {
        await db.run(
          'UPDATE storyboard_shot_sequences SET option_ids_json = ?, updated_by = ?, updated_at = ? WHERE storyboard_slug = ? AND shot_id = ?',
          [seqJson, updatedBy, now, storyboardSlug, shotId]
        );
      } else {
        await db.run(
          'INSERT INTO storyboard_shot_sequences (storyboard_slug, shot_id, option_ids_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)',
          [storyboardSlug, shotId, seqJson, updatedBy, now]
        );
      }
    }
  } else {
    const existingSeq = await db.get(
      'SELECT option_ids_json FROM storyboard_shot_sequences WHERE storyboard_slug = ? AND shot_id = ?',
      [storyboardSlug, shotId]
    );
    if (existingSeq) {
      try {
        const parsed = JSON.parse(String(existingSeq.option_ids_json || '[]'));
        if (Array.isArray(parsed)) sequenceOptionIds = parsed.map(String).filter(Boolean).slice(0, 3);
      } catch {}
    }
  }

  return { addedCatalogIds, excludedOptionIds, sequenceOptionIds, updatedBy, updatedAt: now };
}

export async function logStoryboardActivity(
  storyboardSlug: string,
  shotId: string,
  actorName: string,
  actionType: string,
  summary: string
): Promise<StoryboardActivityRecord> {
  const db = await getDb();
  const id = generateId('sba');
  const now = new Date().toISOString();
  const cleanActor = actorName.trim().slice(0, 80) || 'Invitado';
  const cleanSummary = summary.trim().slice(0, 400);
  await db.run(
    'INSERT INTO storyboard_activity_log (id, storyboard_slug, shot_id, actor_name, action_type, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, storyboardSlug, shotId, cleanActor, actionType, cleanSummary, now]
  );
  return {
    id,
    shotId,
    actorName: cleanActor,
    actionType,
    summary: cleanSummary,
    createdAt: now,
  };
}

export async function upsertStoryboardEditorNote(
  storyboardSlug: string,
  shotId: string,
  note: string,
  updatedBy: string | null
): Promise<StoryboardEditorNoteRecord | null> {
  const db = await getDb();
  const cleanNote = note.trim().slice(0, 2000);
  if (!cleanNote) {
    await db.run(
      'DELETE FROM storyboard_editor_notes WHERE storyboard_slug = ? AND shot_id = ?',
      [storyboardSlug, shotId]
    );
    return null;
  }
  const now = new Date().toISOString();
  const cleanActor = updatedBy ? updatedBy.trim().slice(0, 80) : null;
  const existing = await db.get(
    'SELECT shot_id FROM storyboard_editor_notes WHERE storyboard_slug = ? AND shot_id = ?',
    [storyboardSlug, shotId]
  );
  if (existing) {
    await db.run(
      'UPDATE storyboard_editor_notes SET note = ?, updated_by = ?, updated_at = ? WHERE storyboard_slug = ? AND shot_id = ?',
      [cleanNote, cleanActor, now, storyboardSlug, shotId]
    );
  } else {
    await db.run(
      'INSERT INTO storyboard_editor_notes (storyboard_slug, shot_id, note, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)',
      [storyboardSlug, shotId, cleanNote, cleanActor, now]
    );
  }
  return { note: cleanNote, updatedBy: cleanActor, updatedAt: now };
}

export async function resetStoryboardState(
  storyboardSlug: string,
  includeEditorNotes = false
): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM storyboard_shot_state WHERE storyboard_slug = ?', [storyboardSlug]);
  await db.run('DELETE FROM storyboard_comments WHERE storyboard_slug = ?', [storyboardSlug]);
  await db.run('DELETE FROM storyboard_activity_log WHERE storyboard_slug = ?', [storyboardSlug]);
  await db.run('DELETE FROM storyboard_shot_extras WHERE storyboard_slug = ?', [storyboardSlug]);
  await db.run('DELETE FROM storyboard_shot_sequences WHERE storyboard_slug = ?', [storyboardSlug]);
  if (includeEditorNotes) {
    await db.run('DELETE FROM storyboard_editor_notes WHERE storyboard_slug = ?', [storyboardSlug]);
    await db.run('DELETE FROM storyboard_shot_overrides WHERE storyboard_slug = ?', [storyboardSlug]);
  }
}

export async function upsertStoryboardShotState(
  storyboardSlug: string,
  shotId: string,
  patch: {
    selectedOptionIdx?: number;
    approvalStatus?: StoryboardApprovalStatus;
    updatedBy?: string | null;
  }
): Promise<StoryboardShotStateRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const existing = await db.get(
    'SELECT selected_option_idx, approval_status, updated_by FROM storyboard_shot_state WHERE storyboard_slug = ? AND shot_id = ?',
    [storyboardSlug, shotId]
  );

  const selectedOptionIdx =
    patch.selectedOptionIdx !== undefined
      ? Math.max(0, Math.floor(patch.selectedOptionIdx))
      : existing
        ? Number(existing.selected_option_idx || 0)
        : 0;

  const existingStatus = existing ? String(existing.approval_status || 'pending') : 'pending';
  const approvalStatus: StoryboardApprovalStatus =
    patch.approvalStatus ??
    (existingStatus === 'approved' || existingStatus === 'changes' ? existingStatus : 'pending');

  const updatedBy =
    patch.updatedBy !== undefined
      ? patch.updatedBy
      : existing?.updated_by
        ? String(existing.updated_by)
        : null;

  if (existing) {
    await db.run(
      'UPDATE storyboard_shot_state SET selected_option_idx = ?, approval_status = ?, updated_by = ?, updated_at = ? WHERE storyboard_slug = ? AND shot_id = ?',
      [selectedOptionIdx, approvalStatus, updatedBy, now, storyboardSlug, shotId]
    );
  } else {
    await db.run(
      'INSERT INTO storyboard_shot_state (storyboard_slug, shot_id, selected_option_idx, approval_status, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [storyboardSlug, shotId, selectedOptionIdx, approvalStatus, updatedBy, now]
    );
  }

  return { selectedOptionIdx, approvalStatus, updatedBy, updatedAt: now };
}

export async function addStoryboardComment(
  storyboardSlug: string,
  shotId: string,
  authorName: string,
  body: string
): Promise<StoryboardCommentRecord> {
  const db = await getDb();
  const id = generateId('sbc');
  const now = new Date().toISOString();
  const cleanAuthor = authorName.trim().slice(0, 80) || 'Cliente';
  const cleanBody = body.trim().slice(0, 2000);
  await db.run(
    'INSERT INTO storyboard_comments (id, storyboard_slug, shot_id, author_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, storyboardSlug, shotId, cleanAuthor, cleanBody, now]
  );
  return {
    id,
    shotId,
    authorName: cleanAuthor,
    body: cleanBody,
    createdAt: now,
  };
}

export async function deleteStoryboardComment(
  storyboardSlug: string,
  commentId: string
): Promise<void> {
  const db = await getDb();
  await db.run(
    'DELETE FROM storyboard_comments WHERE storyboard_slug = ? AND id = ?',
    [storyboardSlug, commentId]
  );
}
