// SQLite via Node's built-in `node:sqlite` (no native deps → installs anywhere).
// Server-only. Both the Next.js server and the worker process open the same file (WAL mode).
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { phantomHome } from "./paths";

let _db: DatabaseSync | null = null;

const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, label TEXT NOT NULL, api_key TEXT NOT NULL,
  base_url TEXT, capabilities TEXT NOT NULL DEFAULT '[]', notes TEXT, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, logo_asset_id TEXT,
  colors TEXT NOT NULL DEFAULT '[]', fonts TEXT NOT NULL DEFAULT '[]', website TEXT, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS brain_items (
  id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, section TEXT NOT NULL, title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}', source TEXT NOT NULL DEFAULT 'manual',
  source_url TEXT, pinned INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS brain_items_brand ON brain_items(brand_id, section);

CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, title TEXT NOT NULL, stage TEXT NOT NULL, status TEXT NOT NULL,
  attention INTEGER NOT NULL DEFAULT 0, brief TEXT NOT NULL, storyboard TEXT, output_asset_id TEXT, thumb_asset_id TEXT,
  cost_estimate TEXT, cost_actual_usd REAL NOT NULL DEFAULT 0, batch_id TEXT, error TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS videos_brand ON videos(brand_id, updated_at);

CREATE TABLE IF NOT EXISTS video_versions (
  id TEXT PRIMARY KEY, video_id TEXT NOT NULL, storyboard TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS video_versions_video ON video_versions(video_id, created_at);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, kind TEXT NOT NULL, source TEXT NOT NULL, name TEXT NOT NULL,
  path TEXT NOT NULL, thumb_path TEXT, mime TEXT NOT NULL, bytes INTEGER NOT NULL DEFAULT 0,
  duration_sec REAL, width INTEGER, height INTEGER, folder TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL DEFAULT '', video_id TEXT, source_url TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS assets_brand ON assets(brand_id, created_at);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, brand_id TEXT, video_id TEXT, payload TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '', result TEXT, error TEXT,
  created_at INTEGER NOT NULL, started_at INTEGER, finished_at INTEGER
);
CREATE INDEX IF NOT EXISTS jobs_status ON jobs(status, created_at);
CREATE INDEX IF NOT EXISTS jobs_video ON jobs(video_id);

CREATE TABLE IF NOT EXISTS job_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, job_id TEXT NOT NULL, video_id TEXT, ts INTEGER NOT NULL,
  stream TEXT NOT NULL, line TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS job_logs_job ON job_logs(job_id, id);
CREATE INDEX IF NOT EXISTS job_logs_video ON job_logs(video_id, id);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, type TEXT NOT NULL, brand_id TEXT, video_id TEXT,
  data TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS costs (
  id TEXT PRIMARY KEY, brand_id TEXT, video_id TEXT, provider_id TEXT, model TEXT NOT NULL, what TEXT NOT NULL,
  usd REAL, credits REAL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS costs_brand ON costs(brand_id, created_at);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY, brand_id TEXT, role TEXT NOT NULL, content TEXT NOT NULL, job_id TEXT, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ads (
  id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, product_id TEXT, angle_id TEXT, title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'idea', source TEXT NOT NULL DEFAULT 'idea', format TEXT NOT NULL DEFAULT '',
  hook TEXT NOT NULL DEFAULT '', script TEXT NOT NULL DEFAULT '', outline TEXT NOT NULL DEFAULT '',
  asset_id TEXT, video_id TEXT, library_url TEXT, start_date TEXT, days_running INTEGER,
  reference TEXT, metrics TEXT, data TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ads_brand ON ads(brand_id, created_at);

CREATE TABLE IF NOT EXISTS competitor_ads (
  id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, competitor_id TEXT NOT NULL, library_url TEXT, start_date TEXT,
  days_running INTEGER, active INTEGER NOT NULL DEFAULT 1, format TEXT NOT NULL DEFAULT '', hook TEXT NOT NULL DEFAULT '',
  copy TEXT NOT NULL DEFAULT '', platforms TEXT NOT NULL DEFAULT '[]', screenshot_path TEXT, video_path TEXT,
  notes TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS competitor_ads_brand ON competitor_ads(brand_id, competitor_id);

CREATE TABLE IF NOT EXISTS integrations (
  kind TEXT NOT NULL, brand_id TEXT NOT NULL, config TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL,
  PRIMARY KEY (kind, brand_id)
);
`;

export function db(): DatabaseSync {
  if (_db) return _db;
  const home = phantomHome();
  fs.mkdirSync(home, { recursive: true });
  const d = new DatabaseSync(path.join(home, "studio.db"));
  d.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  d.exec(SCHEMA);
  _db = d;
  return d;
}

export type Row = Record<string, unknown>;

export function all<T = Row>(sql: string, ...params: unknown[]): T[] {
  return db().prepare(sql).all(...(params as never[])) as T[];
}
export function get<T = Row>(sql: string, ...params: unknown[]): T | undefined {
  return db().prepare(sql).get(...(params as never[])) as T | undefined;
}
export function run(sql: string, ...params: unknown[]) {
  return db().prepare(sql).run(...(params as never[]));
}
export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

export const j = {
  parse<T>(s: unknown, fallback: T): T {
    if (typeof s !== "string" || !s) return fallback;
    try {
      return JSON.parse(s) as T;
    } catch {
      return fallback;
    }
  },
  str(v: unknown): string {
    return JSON.stringify(v ?? null);
  },
};
