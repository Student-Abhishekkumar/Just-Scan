import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import {
  getDb,
  getDocumentRow,
  getFirstThumbPath,
  getPageRows,
  listDocuments as listDocumentRows,
  upsertFts,
  type DocumentRow,
  type SortKey,
} from '@/db/database';
import { makeThumbnail, type PageSize, type PdfQuality } from '@/services/images';
import { sanitizeName } from '@/services/suggestedName';

/**
 * The only place that persists documents: files under
 * Paths.document/justscan/documents/<id>/ plus SQLite rows.
 *
 * Write order for safety: files first, DB transaction second.
 * Updates/rebuilds stage new files in a sibling directory and
 * swap directories, so a crash mid-update keeps the old version.
 * Relative paths are stored in the DB (document.pdf,
 * pages/page-001.jpg, thumbs/page-001.jpg).
 */

export interface DocumentSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  pageCount: number;
  quality: PdfQuality;
  pageSize: PageSize;
  pdfUri: string;
  thumbnailUri: string | null;
  sizeBytes: number;
}

export interface DocumentDetail extends DocumentSummary {
  pages: { id: string; position: number; uri: string; thumbUri: string; rotation: number; ocrText: string }[];
  ocrText: string;
  pdfExists: boolean;
}

export interface SavePageInput {
  /** Source image file:// URI (cache or picker staging). */
  uri: string;
  rotation: number;
  ocrText?: string;
}

export interface SaveDocumentInput {
  name: string;
  pages: SavePageInput[];
  /** PDF file URI (cache) to copy into the document folder. */
  pdfUri: string;
  quality: PdfQuality;
  pageSize: PageSize;
}

function documentsRoot(): Directory {
  return new Directory(Paths.document, 'justscan', 'documents');
}

function docDir(id: string): Directory {
  return new Directory(documentsRoot(), id);
}

function pageFileName(index: number): string {
  return `page-${String(index + 1).padStart(3, '0')}.jpg`;
}

function absUri(documentId: string, relativePath: string): string {
  return new File(docDir(documentId), relativePath).uri;
}

async function copyTo(sourceUri: string, dest: File): Promise<void> {
  await new File(sourceUri).copy(dest, { overwrite: true });
}

async function dirSize(dir: Directory): Promise<number> {
  let total = 0;
  try {
    for (const entry of dir.list()) {
      if (entry instanceof File) {
        total += entry.size;
      } else if (entry instanceof Directory) {
        total += await dirSize(entry);
      }
    }
  } catch {
    // Directory may not exist yet.
  }
  return total;
}

function assertEnoughSpace(estimatedBytes: number): void {
  const available = Paths.availableDiskSpace;
  if (available > 0 && available < estimatedBytes) {
    throw new Error('Not enough free storage to save this document. Free up space and try again.');
  }
}

/** Creates a brand-new saved document from a scan session. */
export async function saveDocument(input: SaveDocumentInput): Promise<string> {
  if (input.pages.length === 0) {
    throw new Error('No pages to save.');
  }
  const name = sanitizeName(input.name) || 'Untitled scan';
  // ~1.5 MB per page original + PDF as a conservative estimate.
  assertEnoughSpace(input.pages.length * 1_500_000 + 2_000_000);

  const id = Crypto.randomUUID();
  const dir = docDir(id);
  new Directory(dir, 'pages').create({ intermediates: true });
  new Directory(dir, 'thumbs').create({ intermediates: true });

  await copyTo(input.pdfUri, new File(dir, 'document.pdf'));

  const pageRows: { id: string; relative: string; thumbRelative: string; rotation: number; ocrText: string }[] = [];
  for (let i = 0; i < input.pages.length; i++) {
    const page = input.pages[i];
    const rel = `pages/${pageFileName(i)}`;
    await copyTo(page.uri, new File(dir, rel));
    const thumb = await makeThumbnail(page.uri, page.rotation);
    const thumbRel = `thumbs/${pageFileName(i)}`;
    await copyTo(thumb.uri, new File(dir, thumbRel));
    pageRows.push({
      id: Crypto.randomUUID(),
      relative: rel,
      thumbRelative: thumbRel,
      rotation: page.rotation,
      ocrText: page.ocrText ?? '',
    });
  }

  const now = Date.now();
  const ocrText = pageRows.map((p) => p.ocrText).filter(Boolean).join('\n');
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO documents(id, name, created_at, updated_at, pdf_path, page_count, quality, page_size, ocr_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);',
      [id, name, now, now, 'document.pdf', input.pages.length, input.quality, input.pageSize, ocrText],
    );
    for (let i = 0; i < pageRows.length; i++) {
      const p = pageRows[i];
      await db.runAsync(
        'INSERT INTO pages(id, document_id, position, image_path, thumb_path, rotation, ocr_text) VALUES (?, ?, ?, ?, ?, ?, ?);',
        [p.id, id, i, p.relative, p.thumbRelative, p.rotation, p.ocrText],
      );
    }
    await upsertFts(db, id, name, ocrText);
  });
  return id;
}

export async function listDocuments(search: string, sort: SortKey): Promise<DocumentSummary[]> {
  await sweepOrphans().catch(() => undefined);
  const rows = await listDocumentRows(search, sort);
  const summaries: DocumentSummary[] = [];
  for (const row of rows) {
    summaries.push(await toSummary(row));
  }
  return summaries;
}

async function toSummary(row: DocumentRow): Promise<DocumentSummary> {
  const thumbRel = await getFirstThumbPath(row.id);
  const pdf = new File(docDir(row.id), row.pdf_path);
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    pageCount: row.page_count,
    quality: row.quality as PdfQuality,
    pageSize: row.page_size as PageSize,
    pdfUri: pdf.uri,
    thumbnailUri: thumbRel ? absUri(row.id, thumbRel) : null,
    sizeBytes: pdf.exists ? pdf.size : 0,
  };
}

export async function getDocument(id: string): Promise<DocumentDetail | null> {
  const row = await getDocumentRow(id);
  if (!row) {
    return null;
  }
  const summary = await toSummary(row);
  const pages = await getPageRows(id);
  return {
    ...summary,
    pdfExists: new File(docDir(id), row.pdf_path).exists,
    ocrText: row.ocr_text,
    pages: pages.map((p) => ({
      id: p.id,
      position: p.position,
      uri: absUri(id, p.image_path),
      thumbUri: p.thumb_path ? absUri(id, p.thumb_path) : absUri(id, p.image_path),
      rotation: p.rotation,
      ocrText: p.ocr_text,
    })),
  };
}

export async function renameDocument(id: string, name: string): Promise<void> {
  const clean = sanitizeName(name);
  if (!clean) {
    throw new Error('Name cannot be empty.');
  }
  const db = await getDb();
  const row = await getDocumentRow(id);
  if (!row) {
    throw new Error('Document not found.');
  }
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE documents SET name = ?, updated_at = ? WHERE id = ?;', [
      clean,
      Date.now(),
      id,
    ]);
    await upsertFts(db, id, clean, row.ocr_text);
  });
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM documents_fts WHERE document_id = ?;', [id]);
    await db.runAsync('DELETE FROM pages WHERE document_id = ?;', [id]);
    await db.runAsync('DELETE FROM documents WHERE id = ?;', [id]);
  });
  try {
    docDir(id).delete();
  } catch {
    // Files may already be gone; DB is the source of truth.
  }
}

/**
 * Replaces a document's pages/PDF after editing. `pages` are final
 * ordered descriptors: `uri` may point into the existing document
 * folder or be a new cache file (retake/import).
 * New files are staged, DB updated, then directories swapped.
 */
export async function updateDocumentPages(
  id: string,
  pages: SavePageInput[],
  pdfUri: string,
  quality: PdfQuality,
  pageSize: PageSize,
): Promise<void> {
  if (pages.length === 0) {
    throw new Error('A document needs at least one page.');
  }
  const existing = await getDocumentRow(id);
  if (!existing) {
    throw new Error('Document not found.');
  }
  assertEnoughSpace(pages.length * 1_000_000 + 2_000_000);

  const stamp = Date.now();
  const staging = new Directory(documentsRoot(), `.staging-${id}-${stamp}`);
  new Directory(staging, 'pages').create({ intermediates: true });
  new Directory(staging, 'thumbs').create({ intermediates: true });
  await copyTo(pdfUri, new File(staging, 'document.pdf'));

  for (let i = 0; i < pages.length; i++) {
    await copyTo(pages[i].uri, new File(staging, `pages/${pageFileName(i)}`));
    const thumb = await makeThumbnail(pages[i].uri, pages[i].rotation);
    await copyTo(thumb.uri, new File(staging, `thumbs/${pageFileName(i)}`));
  }

  const ocrText = pages.map((p) => p.ocrText ?? '').filter(Boolean).join('\n');
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM pages WHERE document_id = ?;', [id]);
    for (let i = 0; i < pages.length; i++) {
      await db.runAsync(
        'INSERT INTO pages(id, document_id, position, image_path, thumb_path, rotation, ocr_text) VALUES (?, ?, ?, ?, ?, ?, ?);',
        [
          Crypto.randomUUID(),
          id,
          i,
          `pages/${pageFileName(i)}`,
          `thumbs/${pageFileName(i)}`,
          pages[i].rotation,
          pages[i].ocrText ?? '',
        ],
      );
    }
    await db.runAsync(
      'UPDATE documents SET updated_at = ?, page_count = ?, quality = ?, page_size = ?, ocr_text = ? WHERE id = ?;',
      [Date.now(), pages.length, quality, pageSize, ocrText, id],
    );
    await upsertFts(db, id, existing.name, ocrText);
  });

  // Swap: current -> trash, staging -> current, drop trash.
  const trash = new Directory(documentsRoot(), `.trash-${id}-${stamp}`);
  const current = docDir(id);
  try {
    current.move(trash);
    staging.move(current);
  } catch (e) {
    // Best-effort restore if the swap failed halfway.
    try {
      if (trash.exists && !current.exists) {
        trash.move(current);
      }
    } catch {}
    throw e;
  }
  try {
    trash.delete();
  } catch {}
}

/** Deletes document folders that have no DB row (crash leftovers). */
export async function sweepOrphans(): Promise<void> {
  const root = documentsRoot();
  if (!root.exists) {
    return;
  }
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM documents;');
  const known = new Set(rows.map((r) => r.id));
  for (const entry of root.list()) {
    if (entry instanceof Directory && !known.has(entry.name)) {
      try {
        entry.delete();
      } catch {}
    }
  }
}

export async function documentSizeBytes(id: string): Promise<number> {
  return dirSize(docDir(id));
}
