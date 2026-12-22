import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(here, '..', 'data');

fs.mkdirSync(dataDir, { recursive: true });

export const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(dataDir, 'moodly.db');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  email             TEXT NOT NULL UNIQUE,
  password_hash     TEXT NOT NULL,
  name              TEXT NOT NULL DEFAULT '',
  avatar_color      TEXT NOT NULL DEFAULT 'lavender',
  goal              TEXT,
  role              TEXT NOT NULL DEFAULT 'user',
  onboarded         INTEGER NOT NULL DEFAULT 0,
  theme             TEXT NOT NULL DEFAULT 'light',
  reminder_time     TEXT NOT NULL DEFAULT '21:00',
  reminders_enabled INTEGER NOT NULL DEFAULT 1,
  dnd               INTEGER NOT NULL DEFAULT 0,
  timezone          INTEGER NOT NULL DEFAULT 180,
  last_push_date    TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS factors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  slug       TEXT NOT NULL,
  label      TEXT NOT NULL,
  emoji      TEXT NOT NULL DEFAULT '✨',
  is_default INTEGER NOT NULL DEFAULT 0,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  active     INTEGER NOT NULL DEFAULT 1,
  sort       INTEGER NOT NULL DEFAULT 100
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_factors_unique
  ON factors (IFNULL(user_id, 0), slug);

CREATE TABLE IF NOT EXISTS entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('checkin', 'note')),
  date        TEXT NOT NULL,
  mood        INTEGER NOT NULL CHECK (mood BETWEEN 1 AND 5),
  note        TEXT NOT NULL DEFAULT '',
  photo_url   TEXT,
  photo_label TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_entries_user_date ON entries (user_id, date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_entries_checkin_day
  ON entries (user_id, date) WHERE kind = 'checkin';

CREATE TABLE IF NOT EXISTS entry_factors (
  entry_id  INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  factor_id INTEGER NOT NULL REFERENCES factors(id) ON DELETE CASCADE,
  PRIMARY KEY (entry_id, factor_id)
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  timezone   INTEGER NOT NULL DEFAULT 180,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

// Регистронезависимый поиск подстроки для заметок и названий факторов (включая кириллицу)
db.function('ci_contains', { deterministic: true }, (haystack, needle) => {
  if (haystack == null || needle == null) return 0;
  return String(haystack).toLowerCase().includes(String(needle).toLowerCase()) ? 1 : 0;
});

export function getMeta(key) {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setMeta(key, value) {
  db.prepare(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(String(key), String(value));
}

export function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
