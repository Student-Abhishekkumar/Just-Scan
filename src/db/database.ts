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
  folder_id: string | null;
  is_favorite: number;
  deleted_at: number | null;
}

export interface FolderRow {
  id: string;
  name: string;
  created_at: number;
}

export interface PageRow {
  id: string;
  document_id: string;
  position: number;
  image_path: string;
  thumb_path: string;
  rotation: number;
  ocr_text: string;
  crop_percent: number;
  filter: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let dbInstance: SQLite.SQLiteDatabase | null = null;

/** Closes the cached connection (used before backup restore replaces the DB file). */
export async function closeDb(): Promise<void> {
  if (dbInstance) {
    await dbInstance.closeAsync().catch(() => undefined);
    dbInstance = null;
  }
  dbPromise = null;
}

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
      if (version < 2) {
        // Additive-only v2: folders, favorites, per-page crop.
        await db.execAsync(
          'CREATE TABLE IF NOT EXISTS folders (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);',
        );
        const docCols = await db.getAllAsync<{ name: string }>("PRAGMA table_info('documents');");
        const docColNames = new Set(docCols.map((c) => c.name));
        if (!docColNames.has('folder_id')) {
          await db.execAsync('ALTER TABLE documents ADD COLUMN folder_id TEXT;');
        }
        if (!docColNames.has('is_favorite')) {
          await db.execAsync('ALTER TABLE documents ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;');
        }
        const pageCols = await db.getAllAsync<{ name: string }>("PRAGMA table_info('pages');");
        const pageColNames = new Set(pageCols.map((c) => c.name));
        if (!pageColNames.has('crop_percent')) {
          await db.execAsync('ALTER TABLE pages ADD COLUMN crop_percent INTEGER NOT NULL DEFAULT 0;');
        }
        await db.execAsync('PRAGMA user_version = 2;');
      }
      if (version < 3) {
        // Additive-only v3: trash (soft delete) + per-page filter.
        const docCols3 = await db.getAllAsync<{ name: string }>("PRAGMA table_info('documents');");
        if (!new Set(docCols3.map((c) => c.name)).has('deleted_at')) {
          await db.execAsync('ALTER TABLE documents ADD COLUMN deleted_at INTEGER;');
        }
        const pageCols3 = await db.getAllAsync<{ name: string }>("PRAGMA table_info('pages');");
        if (!new Set(pageCols3.map((c) => c.name)).has('filter')) {
          await db.execAsync("ALTER TABLE pages ADD COLUMN filter TEXT NOT NULL DEFAULT 'none';");
        }
        await db.execAsync('PRAGMA user_version = 3;');
      }
      dbInstance = db;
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

export interface ListFilter {
  favoriteOnly?: boolean;
  folderId?: string | null;
  createdAfter?: number;
}

function filterClause(filter?: ListFilter): { clause: string; params: (string | number)[] } {
  const parts: string[] = ['deleted_at IS NULL'];
  const params: (string | number)[] = [];
  if (filter?.favoriteOnly) {
    parts.push('is_favorite = 1');
  }
  if (filter?.folderId) {
    parts.push('folder_id = ?');
    params.push(filter.folderId);
  }
  if (filter?.createdAfter) {
    parts.push('created_at >= ?');
    params.push(filter.createdAfter);
  }
  return { clause: parts.length ? ` WHERE ${parts.join(' AND ')}` : '', params };
}

export async function listDocuments(
  search: string,
  sort: SortKey,
  filter?: ListFilter,
): Promise<DocumentRow[]> {
  const db = await getDb();
  const order = SORT_SQL[sort];
  const { clause, params } = filterClause(filter);
  const q = search.trim();
  if (!q) {
    return db.getAllAsync<DocumentRow>(`SELECT * FROM documents${clause} ORDER BY ${order};`, params);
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
      const where = clause ? `${clause} AND id IN (${placeholders})` : ` WHERE id IN (${placeholders})`;
      return db.getAllAsync<DocumentRow>(
        `SELECT * FROM documents${where} ORDER BY ${order};`,
        [...params, ...ids],
      );
    }
  }
  // Fallback (also covers name-only hits FTS tokenisation misses):
  // LIKE over name + OCR text.
  const like = `%${q}%`;
  const searchClause = '(name LIKE ? OR ocr_text LIKE ?)';
  const where = clause ? `${clause} AND ${searchClause}` : ` WHERE ${searchClause}`;
  return db.getAllAsync<DocumentRow>(
    `SELECT * FROM documents${where} ORDER BY ${order};`,
    [...params, like, like],
  );
}

export async function listFolders(): Promise<FolderRow[]> {
  const db = await getDb();
  return db.getAllAsync<FolderRow>('SELECT * FROM folders ORDER BY name ASC;');
}

export async function createFolder(id: string, name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO folders(id, name, created_at) VALUES (?, ?, ?);', [
    id,
    name,
    Date.now(),
  ]);
}

export async function deleteFolder(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE documents SET folder_id = NULL WHERE folder_id = ?;', [id]);
    await db.runAsync('DELETE FROM folders WHERE id = ?;', [id]);
  });
}

export async function setDocumentFavorite(id: string, favorite: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE documents SET is_favorite = ?, updated_at = ? WHERE id = ?;', [
    favorite ? 1 : 0,
    Date.now(),
    id,
  ]);
}

export async function setDocumentFolder(id: string, folderId: string | null): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE documents SET folder_id = ?, updated_at = ? WHERE id = ?;', [
    folderId,
    Date.now(),
    id,
  ]);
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

/* ---------- Trash (soft delete) ---------- */

export async function listDeletedDocuments(): Promise<DocumentRow[]> {
  const db = await getDb();
  return db.getAllAsync<DocumentRow>(
    'SELECT * FROM documents WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC;',
  );
}

export async function softDeleteDocument(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE documents SET deleted_at = ? WHERE id = ?;', [Date.now(), id]);
}

export async function restoreDocument(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE documents SET deleted_at = NULL, updated_at = ? WHERE id = ?;', [
    Date.now(),
    id,
  ]);
}

export async function permanentlyDeleteDocument(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM documents_fts WHERE document_id = ?;', [id]);
    await db.runAsync('DELETE FROM pages WHERE document_id = ?;', [id]);
    await db.runAsync('DELETE FROM documents WHERE id = ?;', [id]);
  });
}
