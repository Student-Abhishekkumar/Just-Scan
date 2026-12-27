import * as SQLite from 'expo-sqlite';
import type { PageSize, PdfQuality } from '@/services/images';

/**
 * SQLite layer — the only place that runs SQL.
 *
 * Schema v1:
 * - documents: metadata + PDF location (relative paths under the
 *   document's folder, resolved by services/documents.ts)
 * - pages:     ordered page images per document
 * - documents_fts: FTS5 index over name + OCR text (search inside)
 * - settings:  key/value (quality, page size defaults)
 *
 * Migrations are additive-only via PRAGMA user_version so
 * upgrading the app can never drop user documents.
 */

export interface DocumentRow {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
  pdf_path: string;
  page_count: number;
  quality: PdfQuality;
  page_size: PageSize;
  ocr_text: string;
}

export interface PageRow {
  id: string;
  document_id: string;
  position: number;
  image_path: string;
  thumb_path: string;
  rotation: number;
  ocr_text: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  pdf_path TEXT NOT NULL,
  page_count INTEGER NOT NULL,
  quality TEXT NOT NULL DEFAULT 'original',
  page_size TEXT NOT NULL DEFAULT 'a4',
  ocr_text TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  image_path TEXT NOT NULL,
  thumb_path TEXT NOT NULL DEFAULT '',
  rotation INTEGER NOT NULL DEFAULT 0,
  ocr_text TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_pages_doc_pos ON pages(document_id, position);
CREATE INDEX IF NOT EXISTS idx_documents_created ON documents(created_at DESC);
CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
  document_id UNINDEXED, name, ocr_text, tokenize = 'unicode61'
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('justscan.db');
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await db.execAsync('PRAGMA foreign_keys = ON;');
      const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
      const version = row?.user_version ?? 0;
      if (version < 1) {
        await db.execAsync(SCHEMA_V1);
        await db.execAsync('PRAGMA user_version = 1;');
      }
      return db;
    })();
  }
  return dbPromise;
}

export type SortKey = 'newest' | 'oldest' | 'nameAsc' | 'nameDesc';

const SORT_SQL: Record<SortKey, string> = {
  newest: 'created_at DESC, name ASC',
  oldest: 'created_at ASC, name ASC',
  nameAsc: 'LOWER(name) ASC, created_at DESC',
  nameDesc: 'LOWER(name) DESC, created_at DESC',
};

/** Sanitises a user query into a safe FTS5 MATCH expression. */
export function toFtsMatch(query: string): string | null {
  const terms = query
    .replace(/["*()\-:]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => `"${t}"`);
  return terms.length ? terms.join(' ') : null;
}

export async function listDocuments(search: string, sort: SortKey): Promise<DocumentRow[]> {
  const db = await getDb();
  const order = SORT_SQL[sort];
  const q = search.trim();
  if (!q) {
    return db.getAllAsync<DocumentRow>(`SELECT * FROM documents ORDER BY ${order};`);
  }
  const match = toFtsMatch(q);
  if (match) {
    const hits = await db.getAllAsync<{ document_id: string }>(
      'SELECT document_id FROM documents_fts WHERE documents_fts MATCH ?;',
      match,
    );
    if (hits.length > 0) {
      const ids = hits.map((h) => h.document_id);
      const placeholders = ids.map(() => '?').join(',');
      return db.getAllAsync<DocumentRow>(
        `SELECT * FROM documents WHERE id IN (${placeholders}) ORDER BY ${order};`,
        ids,
      );
    }
  }
  // Fallback (also covers name-only hits FTS tokenisation misses):
  // LIKE over name + OCR text.
  const like = `%${q}%`;
  return db.getAllAsync<DocumentRow>(
    `SELECT * FROM documents WHERE name LIKE ? OR ocr_text LIKE ? ORDER BY ${order};`,
    [like, like],
  );
}

export async function getDocumentRow(id: string): Promise<DocumentRow | null> {
  const db = await getDb();
  return db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?;', [id]);
}

export async function getPageRows(documentId: string): Promise<PageRow[]> {
  const db = await getDb();
  return db.getAllAsync<PageRow>(
    'SELECT * FROM pages WHERE document_id = ? ORDER BY position ASC;',
    [documentId],
  );
}

export async function getFirstThumbPath(documentId: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ thumb_path: string }>(
    'SELECT thumb_path FROM pages WHERE document_id = ? ORDER BY position ASC LIMIT 1;',
    [documentId],
  );
  return row?.thumb_path || null;
}

export async function upsertFts(
  db: SQLite.SQLiteDatabase,
  documentId: string,
  name: string,
  ocrText: string,
): Promise<void> {
  await db.runAsync('DELETE FROM documents_fts WHERE document_id = ?;', [documentId]);
  await db.runAsync(
    'INSERT INTO documents_fts(document_id, name, ocr_text) VALUES (?, ?, ?);',
    [documentId, name, ocrText],
  );
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?;',
    [key],
  );
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    [key, value],
  );
}
