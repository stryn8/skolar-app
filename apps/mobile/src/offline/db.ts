// The phone's own copy of the teacher's work (mobile rules: expo-sqlite is the local source of truth).
//  - cache:       last server answer per key (classes on a date, timetable, attendance sheets)
//  - local_marks: marks the teacher set on this phone; 'draft' until Save, 'queued' until the server confirms
//  - outbox:      saved batches waiting to upload, each with its own idempotency key (unique)
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

let db: SQLiteDatabase | null = null;

export function database(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync('skolar.db');
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS cache (
      key TEXT PRIMARY KEY NOT NULL,
      json TEXT NOT NULL,
      savedAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_marks (
      sessionId TEXT NOT NULL,
      studentId TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('attendance', 'lab')),
      value TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('draft', 'queued')),
      PRIMARY KEY (sessionId, studentId, kind)
    );
    CREATE TABLE IF NOT EXISTS outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotencyKey TEXT NOT NULL UNIQUE,
      sessionId TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('attendance', 'lab')),
      body TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      failed INTEGER NOT NULL DEFAULT 0,
      lastError TEXT
    );
  `);
  return db;
}

/** Sign-out: nothing from one account stays on the phone for the next. */
export async function clearLocalData(): Promise<void> {
  await database().execAsync('DELETE FROM cache; DELETE FROM local_marks; DELETE FROM outbox;');
}

export async function readCache<T>(key: string): Promise<{ value: T; savedAt: number } | null> {
  const row = await database().getFirstAsync<{ json: string; savedAt: number }>('SELECT json, savedAt FROM cache WHERE key = ?', key);
  return row ? { value: JSON.parse(row.json) as T, savedAt: row.savedAt } : null;
}

export async function writeCache(key: string, value: unknown): Promise<void> {
  await database().runAsync('INSERT OR REPLACE INTO cache (key, json, savedAt) VALUES (?, ?, ?)', key, JSON.stringify(value), Date.now());
}
