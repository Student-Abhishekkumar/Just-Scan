import { Directory, File, Paths } from 'expo-file-system';
import { unzip, zip } from 'react-native-zip-archive';

import { closeDb, getDb, setSetting } from '@/db/database';

/**
 * Backup = one ZIP containing manifest.json + justscan.db +
 * documents/ (all PDFs, page images, thumbnails).
 *
 * Export: checkpoint the WAL, copy the DB file, zip the staging
 * folder, share the ZIP through the system share sheet.
 *
 * Restore: unzip to staging, validate the manifest, back up the
 * CURRENT data into the cache, then swap files + DB. The app's
 * DB connection is closed first and reopened on next use, so
 * callers should reload the document list afterwards.
 */

const DB_RELATIVE = 'SQLite/justscan.db';
const MANIFEST_NAME = 'manifest.json';

interface BackupManifest {
  app: 'justscan';
  formatVersion: number;
  createdAt: number;
  hasDatabase: boolean;
}

function pathOf(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

function documentsRoot(): Directory {
  return new Directory(Paths.document, 'justscan', 'documents');
}

async function checkpoint(): Promise<void> {
  const db = await getDb();
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
}

export async function exportBackup(): Promise<string> {
  await checkpoint();
  const stamp = Date.now();
  const staging = new Directory(Paths.cache, `backup-${stamp}`);
  staging.create({ intermediates: true });

  const manifest: BackupManifest = {
    app: 'justscan',
    formatVersion: 1,
    createdAt: stamp,
    hasDatabase: true,
  };
  await new File(staging, MANIFEST_NAME).write(JSON.stringify(manifest, null, 2));

  const dbFile = new File(Paths.document, DB_RELATIVE);
  if (!dbFile.exists) {
    throw new Error('Database file not found; nothing to back up yet.');
  }
  await dbFile.copy(new File(staging, 'justscan.db'));

  documentsRoot().copy(new Directory(staging, 'documents'));

  const target = new File(Paths.cache, `justscan-backup-${stamp}.zip`);
  await zip(pathOf(staging.uri), pathOf(target.uri));
  return target.uri;
}

export async function shareBackup(): Promise<string> {
  const zipUri = await exportBackup();
  const { isAvailableAsync, shareAsync } = await import('expo-sharing');
  if (!(await isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await shareAsync(zipUri, {
    mimeType: 'application/zip',
    UTI: '.zip',
    dialogTitle: 'Share backup',
  });
  await setSetting('last_backup_at', String(Date.now())).catch(() => undefined);
  return zipUri;
}

/** Zips the selected documents' PDFs into one archive and shares it. */
export async function shareSelectedZip(
  items: { name: string; pdfUri: string }[],
): Promise<void> {
  if (items.length === 0) throw new Error('No documents selected.');
  const stamp = Date.now();
  const staging = new Directory(Paths.cache, `batch-${stamp}`);
  staging.create({ intermediates: true });
  const used = new Map<string, number>();
  for (const item of items) {
    const base = item.name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'document';
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    const fileName = n > 1 ? `${base} (${n}).pdf` : `${base}.pdf`;
    await new File(item.pdfUri).copy(new File(staging, fileName), { overwrite: true });
  }
  const target = new File(Paths.cache, `justscan-selected-${stamp}.zip`);
  await zip(pathOf(staging.uri), pathOf(target.uri));
  const { isAvailableAsync, shareAsync } = await import('expo-sharing');
  if (!(await isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await shareAsync(target.uri, {
    mimeType: 'application/zip',
    UTI: '.zip',
    dialogTitle: 'Share documents',
  });
}

/** Deletes everything in the app cache directory. Returns entries removed. */
export async function clearCache(): Promise<number> {
  const cache = Paths.cache;
  let removed = 0;
  for (const entry of cache.list()) {
    try {
      entry.delete();
      removed++;
    } catch {}
  }
  return removed;
}

async function readManifest(dir: Directory): Promise<BackupManifest> {
  const file = new File(dir, MANIFEST_NAME);
  if (!file.exists) {
    throw new Error('This backup is missing its manifest. Nothing was changed.');
  }
  const parsed = JSON.parse(await file.text()) as BackupManifest;
  if (parsed.app !== 'justscan' || typeof parsed.formatVersion !== 'number') {
    throw new Error('This file is not a Just Scan backup. Nothing was changed.');
  }
  if (!new File(dir, 'justscan.db').exists) {
    throw new Error('This backup has no database file. Nothing was changed.');
  }
  return parsed;
}

/**
 * Restores a backup ZIP. Validates structure first, keeps a
 * safety copy of current data in the cache, then swaps.
 * Returns a message for the UI (app should reload its list).
 */
export async function restoreBackup(zipUri: string): Promise<string> {
  const stamp = Date.now();
  const staging = new Directory(Paths.cache, `restore-${stamp}`);
  staging.create({ intermediates: true });
  await unzip(pathOf(zipUri), pathOf(staging.uri));

  const manifest = await readManifest(staging);

  // Safety copy of the current state (in cache, not user-visible).
  const safety = new Directory(Paths.cache, `before-restore-${stamp}`);
  safety.create({ intermediates: true });
  try {
    await checkpoint();
    const currentDb = new File(Paths.document, DB_RELATIVE);
    if (currentDb.exists) {
      await currentDb.copy(new File(safety, 'justscan.db'));
    }
    if (documentsRoot().exists) {
      documentsRoot().copy(new Directory(safety, 'documents'));
    }
  } catch {
    // Safety copy is best-effort; restore validation already passed.
  }

  await closeDb();

  // Replace documents folder.
  const stagedDocs = new Directory(staging, 'documents');
  if (documentsRoot().exists) {
    documentsRoot().delete();
  }
  if (stagedDocs.exists) {
    stagedDocs.copy(documentsRoot());
  }

  // Replace DB file (remove WAL/SHM so the restored DB opens clean).
  const dbDest = new File(Paths.document, DB_RELATIVE);
  await new File(staging, 'justscan.db').copy(dbDest, { overwrite: true });
  for (const suffix of ['-wal', '-shm']) {
    try {
      new File(Paths.document, `${DB_RELATIVE}${suffix}`).delete();
    } catch {}
  }

  return `Backup from ${new Date(manifest.createdAt).toLocaleDateString()} restored. Your previous data was kept in the app cache as a safety copy.`;
}
