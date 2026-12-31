import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Banner,
  Button,
  Chip,
  FAB,
  IconButton,
  Menu,
  Searchbar,
  Snackbar,
  Text,
  useTheme,
} from '@/components/ui-app';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated';

import { DocumentCard } from '@/components/DocumentCard';
import {
  DeleteDialog,
  FolderNameDialog,
  FolderPickerDialog,
  RenameDialog,
} from '@/components/ConfirmDialogs';
import { getSetting, setSetting, type SortKey } from '@/db/database';
import {
  addFolder,
  deleteDocument,
  getFolders,
  importPdfDocument,
  listDocuments,
  mergeDocuments,
  moveToFolder,
  renameDocument,
  toggleFavorite,
  type DocumentSummary,
} from '@/services/documents';
import { pickPdfDocument } from '@/services/gallery';
import { shareBackup, shareSelectedZip } from '@/services/backup';
import { makeThumbnail } from '@/services/images';
import { scanDocument, ScannerUnavailableError } from '@/services/scanner';
import { sharePdf } from '@/services/share';
import { newSessionPage, scanSessionActions } from '@/state/scanSession';
import { defaultDocumentName } from '@/services/suggestedName';
import {
  checkForUpdate,
  dismissUpdate,
  downloadUpdateApk,
  getDownloadedUpdateUri,
  installDownloadedApk,
  openInstallPermissionSettings,
  type UpdateInfo,
} from '@/services/appUpdate';
import { spacing } from '@/theme/paperTheme';

const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  nameAsc: 'Name A–Z',
  nameDesc: 'Name Z–A',
};

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<DocumentSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentSummary | null>(null);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [favOnly, setFavOnly] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<DocumentSummary | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week'>('all');
  const [draftInfo, setDraftInfo] = useState<{ count: number } | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const updateAbortRef = useRef<AbortController | null>(null);
  const [backupReminder, setBackupReminder] = useState(false);

  // Re-check on every focus (mount and returning from other
  // screens, e.g. after a manual update check in Settings). The
  // hourly throttle inside checkForUpdate keeps this cheap.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      checkForUpdate().then((info) => {
        if (!cancelled && info) {
          setUpdateInfo(info);
        }
      });
      getDownloadedUpdateUri().then((uri) => {
        if (!cancelled && uri) {
          setDownloadedUri(uri);
        }
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const load = useCallback(async () => {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const createdAfter =
        dateFilter === 'today'
          ? todayStart.getTime()
          : dateFilter === 'week'
            ? Date.now() - 7 * 24 * 60 * 60 * 1000
            : undefined;
      const result = await listDocuments(query, sort, {
        favoriteOnly: favOnly,
        folderId,
        createdAfter,
      });
      setDocs(result);
      setFolders(await getFolders());
      const lastBackup = await getSetting('last_backup_at').catch(() => null);
      setBackupReminder(
        result.length > 0 &&
          (!lastBackup || Date.now() - Number(lastBackup) > 30 * 24 * 60 * 60 * 1000),
      );
      // Recoverable scan draft from an interrupted session?
      try {
        const raw = await getSetting('scan_draft_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as { pages?: { uri: string }[] };
          const first = parsed.pages?.[0];
          if (first && new File(first.uri).exists) {
            setDraftInfo({ count: parsed.pages?.length ?? 0 });
          }
        }
      } catch {
        setDraftInfo(null);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load documents.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, sort, favOnly, folderId, dateFilter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onScan = async () => {
    try {
      const outcome = await scanDocument();
      if (!outcome) {
        return; // cancelled in scanner — silent, per PRD
      }
      const pages = [];
      for (const uri of outcome.pages) {
        const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
        pages.push(newSessionPage(uri, thumb.uri));
      }
      scanSessionActions.setInitial(pages, outcome.scannerPdfUri, defaultDocumentName());
      router.push('/scan-session');
    } catch (e) {
      setSnackbar(
        e instanceof ScannerUnavailableError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Scanning failed.',
      );
    }
  };

  const onShare = async (doc: DocumentSummary) => {
    setBusyId(doc.id);
    try {
      await sharePdf(doc.pdfUri, `Share ${doc.name}`);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not share this PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const onRenameSave = async (name: string) => {
    if (!renameTarget) return;
    setBusyId(renameTarget.id);
    try {
      await renameDocument(renameTarget.id, name);
      setRenameTarget(null);
      setSnackbar('Renamed');
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not rename.');
    } finally {
      setBusyId(null);
    }
  };

  const onDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await deleteDocument(deleteTarget.id);
      setDeleteTarget(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      setSnackbar('Moved to Trash');
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not delete.');
    } finally {
      setBusyId(null);
    }
  };

  const onToggleFavorite = async (doc: DocumentSummary) => {
    setBusyId(doc.id);
    try {
      await toggleFavorite(doc.id, !doc.isFavorite);
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not update favorite.');
    } finally {
      setBusyId(null);
    }
  };

  const onMoveFolderSelect = async (targetFolderId: string | null) => {
    if (!moveTarget) return;
    setBusyId(moveTarget.id);
    try {
      await moveToFolder(moveTarget.id, targetFolderId);
      setMoveTarget(null);
      setSnackbar('Moved');
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not move document.');
    } finally {
      setBusyId(null);
    }
  };

  const onCreateFolder = async (name: string) => {
    setBusyId('folder');
    try {
      const id = await addFolder(name);
      setFolderDialogOpen(false);
      setFolders(await getFolders());
      setFolderId(id);
      setFavOnly(false);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not create folder.');
    } finally {
      setBusyId(null);
    }
  };

  const onImportPdf = async () => {
    try {
      const picked = await pickPdfDocument();
      if (!picked) return;
      const id = await importPdfDocument(picked.uri, picked.name);
      setSnackbar('PDF imported');
      await load();
      router.push(`/document/${id}`);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not import this PDF.');
    }
  };

  const onResumeDraft = async () => {
    try {
      const raw = await getSetting('scan_draft_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        pages?: {
          uri: string;
          thumbUri: string;
          rotation: number;
          cropPercent: number;
          filter: 'none' | 'gray' | 'bw';
          ocrText: string;
        }[];
        scannerPdfUri?: string | null;
        name?: string;
        quality?: DocumentSummary['quality'];
        pageSize?: DocumentSummary['pageSize'];
      };
      if (!parsed.pages?.length) return;
      const pages = parsed.pages.map((p) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        uri: p.uri,
        thumbUri: p.thumbUri,
        rotation: p.rotation,
        ocrText: p.ocrText,
        cropPercent: p.cropPercent,
        filter: p.filter,
      }));
      scanSessionActions.setInitial(pages, parsed.scannerPdfUri ?? null, parsed.name ?? defaultDocumentName());
      if (parsed.quality) scanSessionActions.setQuality(parsed.quality);
      if (parsed.pageSize) scanSessionActions.setPageSize(parsed.pageSize);
      setDraftInfo(null);
      router.push('/scan-session');
    } catch {
      setSnackbar('Could not recover the interrupted scan.');
    }
  };

  const onDiscardDraft = async () => {
    await setSetting('scan_draft_v1', '').catch(() => undefined);
    setDraftInfo(null);
  };

  const onDownloadUpdate = async () => {
    if (!updateInfo) return;
    const controller = new AbortController();
    updateAbortRef.current = controller;
    setDownloadProgress(0);
    try {
      const uri = await downloadUpdateApk(
        updateInfo,
        (fraction) => setDownloadProgress(fraction),
        controller.signal,
      );
      setDownloadedUri(uri);
      setSnackbar('Update downloaded. Tap Install to update.');
    } catch (e) {
      const aborted = e instanceof Error && (e.name === 'AbortError' || /abort/i.test(e.message));
      setSnackbar(aborted ? 'Download cancelled.' : e instanceof Error ? e.message : 'Download failed.');
    } finally {
      setDownloadProgress(null);
      updateAbortRef.current = null;
    }
  };

  const onInstallUpdate = async () => {
    if (!downloadedUri) return;
    try {
      await installDownloadedApk(downloadedUri);
    } catch {
      // Installer blocked (usually the per-source install
      // permission is not granted yet): take the user straight to
      // the Android settings page for it, then they can return
      // and tap Install again — the download is kept.
      setSnackbar('Allow installs from Just Scan here, then tap Install again.');
      await openInstallPermissionSettings().catch(() => undefined);
    }
  };

  const searching = query.trim().length > 0;
  const filtered = searching || favOnly || folderId !== null || dateFilter !== 'all';

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds([]);
  };

  const selectedDocs = docs.filter((d) => selectedIds.includes(d.id));

  const onBatchShareZip = async () => {
    setBusyId('batch');
    try {
      await shareSelectedZip(selectedDocs.map((d) => ({ name: d.name, pdfUri: d.pdfUri })));
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not share the ZIP.');
    } finally {
      setBusyId(null);
    }
  };

  const onBatchMerge = async () => {
    setBusyId('batch');
    try {
      const newId = await mergeDocuments(selectedIds, 'Merged documents');
      exitSelectMode();
      router.push(`/document/${newId}`);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not merge documents.');
    } finally {
      setBusyId(null);
    }
  };

  const onBatchFavorite = async () => {
    setBusyId('batch');
    try {
      for (const d of selectedDocs) {
        if (!d.isFavorite) await toggleFavorite(d.id, true);
      }
      exitSelectMode();
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not update favorites.');
    } finally {
      setBusyId(null);
    }
  };

  const onBatchDelete = async () => {
    setBusyId('batch');
    try {
      for (const d of selectedDocs) {
        await deleteDocument(d.id);
      }
      exitSelectMode();
      setSnackbar('Moved to Trash');
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not delete documents.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {draftInfo ? (
        <Banner
          visible
          icon="file-document-outline"
          actions={[
            { label: 'Resume', onPress: onResumeDraft },
            { label: 'Discard', onPress: onDiscardDraft },
          ]}>
          {`You have an interrupted scan with ${draftInfo.count} page${draftInfo.count === 1 ? '' : 's'}. Resume it?`}
        </Banner>
      ) : null}
      {backupReminder ? (
        <Banner
          visible
          icon="backup-restore"
          actions={[
            {
              label: 'Export now',
              onPress: async () => {
                try {
                  await shareBackup();
                  setBackupReminder(false);
                } catch (e) {
                  setSnackbar(e instanceof Error ? e.message : 'Backup export failed.');
                }
              },
            },
            { label: 'Later', onPress: () => setBackupReminder(false) },
          ]}>
          You have documents but no recent backup. Export one ZIP backup to keep them safe.
        </Banner>
      ) : null}
      {updateInfo || downloadedUri ? (
        <Banner
          visible
          icon="cellphone-arrow-down"
          actions={
            downloadedUri
              ? [
                  { label: 'Install', onPress: onInstallUpdate },
                  {
                    label: 'Later',
                    onPress: () => {
                      if (updateInfo) dismissUpdate(updateInfo.tag).catch(() => undefined);
                      setUpdateInfo(null);
                      setDownloadedUri(null);
                    },
                  },
                ]
              : downloadProgress !== null
                ? [
                    {
                      label: 'Cancel download',
                      onPress: () => updateAbortRef.current?.abort(),
                    },
                  ]
                : [
                    { label: 'Download', onPress: onDownloadUpdate },
                    {
                      label: 'Later',
                      onPress: () => {
                        if (updateInfo) dismissUpdate(updateInfo.tag).catch(() => undefined);
                        setUpdateInfo(null);
                      },
                    },
                  ]
          }>
          {downloadedUri
            ? `Update ${updateInfo?.tag ?? ''} downloaded. Tap Install to update — your documents stay safe.`
            : downloadProgress !== null
              ? `Downloading update… ${Math.round(downloadProgress * 100)}% (stays in the app, no browser)`
              : `Update available: Just Scan ${updateInfo?.tag}. Tap Download to update inside the app.`}
        </Banner>
      ) : null}
      {!loading && !error ? (
        <>
          <Searchbar
            placeholder="Search documents"
            icon="magnify"
            clearIcon={query.length > 0 ? 'close-circle' : undefined}
            onClearIconPress={() => setQuery('')}
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Search documents"
            accessibilityHint="Filters by document name and text inside documents"
            style={{ backgroundColor: theme.colors.surface }}
          />
          <View style={styles.sortRow}>
            <Text
              variant="bodySmall"
              style={{ color: theme.colors.onSurfaceVariant }}
              accessibilityLiveRegion="polite">
              {searching
                ? `${docs.length} result${docs.length === 1 ? '' : 's'} for “${query.trim()}”`
                : `${docs.length} document${docs.length === 1 ? '' : 's'}`}
            </Text>
            <View style={styles.sortActions}>
              <IconButton
                icon="checkbox-multiple-outline"
                size={20}
                iconColor={selectMode ? theme.colors.primary : theme.colors.onSurfaceVariant}
                accessibilityLabel={selectMode ? 'Exit selection mode' : 'Select multiple documents'}
                onPress={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
              />
            <Menu
              visible={sortOpen}
              onDismiss={() => setSortOpen(false)}
              anchorPosition="bottom"
              anchor={
                <Button
                  mode="text"
                  compact
                  icon="swap-vertical"
                  accessibilityLabel={`Sort, currently ${SORT_LABELS[sort]}`}
                  onPress={() => setSortOpen(true)}>
                  {SORT_LABELS[sort]}
                </Button>
              }
              contentStyle={{ minWidth: 200 }}>
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <Menu.Item
                  key={key}
                  leadingIcon={sort === key ? 'check' : undefined}
                  title={SORT_LABELS[key]}
                  onPress={() => {
                    setSort(key);
                    setSortOpen(false);
                  }}
                />
              ))}
            </Menu>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            <Chip
              icon="folder-open-outline"
              selected={!favOnly && folderId === null}
              onPress={() => {
                setFavOnly(false);
                setFolderId(null);
              }}
              style={styles.chip}>
              All
            </Chip>
            <Chip
              icon="star-outline"
              selected={favOnly}
              onPress={() => {
                setFavOnly((v) => !v);
                setFolderId(null);
              }}
              style={styles.chip}>
              Favorites
            </Chip>
            {folders.map((f) => (
              <Chip
                key={f.id}
                icon="folder-outline"
                selected={folderId === f.id && !favOnly}
                onPress={() => {
                  setFolderId(f.id);
                  setFavOnly(false);
                }}
                style={styles.chip}>
                {f.name}
              </Chip>
            ))}
            <Chip
              icon="calendar-outline"
              selected={dateFilter === 'today'}
              onPress={() => setDateFilter(dateFilter === 'today' ? 'all' : 'today')}
              style={styles.chip}>
              Today
            </Chip>
            <Chip
              icon="calendar-week-outline"
              selected={dateFilter === 'week'}
              onPress={() => setDateFilter(dateFilter === 'week' ? 'all' : 'week')}
              style={styles.chip}>
              This week
            </Chip>
            <Chip icon="plus" onPress={() => setFolderDialogOpen(true)} style={styles.chip}>
              New folder
            </Chip>
            <Chip icon="file-pdf-box" onPress={onImportPdf} style={styles.chip}>
              Import PDF
            </Chip>
          </ScrollView>
        </>
      ) : null}

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Loading documents…
          </Text>
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color={theme.colors.error} />
          <Text variant="titleMedium">Could not load documents</Text>
          <Text variant="bodyMedium" style={[styles.stateBody, { color: theme.colors.onSurfaceVariant }]}>
            {error}
          </Text>
          <Button mode="outlined" icon="refresh" onPress={() => { setLoading(true); load(); }}>
            Try again
          </Button>
        </View>
      ) : docs.length === 0 ? (
        <View style={styles.stateBox}>
          {filtered ? (
            <>
              <MaterialCommunityIcons name="magnify-close" size={48} color={theme.colors.onSurfaceVariant} />
              <Text variant="titleMedium">No matches</Text>
              <Text variant="bodyMedium" style={[styles.stateBody, { color: theme.colors.onSurfaceVariant }]}>
                {searching
                  ? `No documents match “${query.trim()}”.`
                  : favOnly
                    ? 'No favorites yet. Star a document to pin it here.'
                    : dateFilter !== 'all'
                      ? 'No documents in this date range.'
                      : 'This folder is empty.'}
              </Text>
              <Button
                mode="outlined"
                onPress={() => {
                  setQuery('');
                  setFavOnly(false);
                  setFolderId(null);
                  setDateFilter('all');
                }}>
                Clear filters
              </Button>
            </>
          ) : (
            <>
              <MaterialCommunityIcons name="file-document-outline" size={64} color={theme.colors.onSurfaceVariant} />
              <Text variant="titleMedium">No documents yet</Text>
              <Text variant="bodyMedium" style={[styles.stateBody, { color: theme.colors.onSurfaceVariant }]}>
                Scan your first document to see it here.
              </Text>
              <Button mode="contained" icon="camera" onPress={onScan}>
                Scan document
              </Button>
              <Button mode="outlined" icon="file-pdf-box" onPress={onImportPdf}>
                Import PDF
              </Button>
            </>
          )}
        </View>
      ) : (
        <FlatList
          data={docs}
          keyExtractor={(d) => d.id}
          keyboardDismissMode="on-drag"
          initialNumToRender={10}
          windowSize={5}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={theme.colors.primary}
            />
          }
          renderItem={({ item, index }) => (
            <DocumentCard
              doc={item}
              index={index}
              selectionMode={selectMode}
              selected={selectedIds.includes(item.id)}
              onOpen={(d) => (selectMode ? toggleSelect(d.id) : router.push(`/document/${d.id}`))}
              onShare={onShare}
              onRename={(d) => setRenameTarget(d)}
              onDelete={(d) => setDeleteTarget(d)}
              onToggleFavorite={onToggleFavorite}
              onMoveFolder={(d) => setMoveTarget(d)}
            />
          )}
        />
      )}

      {selectMode ? (
        <View
          style={[
            styles.batchBar,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.outlineVariant,
              paddingBottom: spacing.sm,
            },
          ]}>
          <Text variant="labelLarge" style={styles.batchCount}>
            {`${selectedIds.length} selected`}
          </Text>
          <Button compact icon="archive-arrow-up-outline" disabled={selectedIds.length === 0 || busyId === 'batch'} onPress={onBatchShareZip}>
            ZIP
          </Button>
          <Button compact icon="merge" disabled={selectedIds.length < 2 || busyId === 'batch'} onPress={onBatchMerge}>
            Merge
          </Button>
          <Button compact icon="star-outline" disabled={selectedIds.length === 0 || busyId === 'batch'} onPress={onBatchFavorite}>
            Favorite
          </Button>
          <Button
            compact
            icon="trash-can-outline"
            textColor={theme.colors.error}
            disabled={selectedIds.length === 0 || busyId === 'batch'}
            onPress={onBatchDelete}>
            Trash
          </Button>
        </View>
      ) : null}

      {!loading && !error && docs.length > 0 && !selectMode ? (
        <Animated.View
          entering={FadeInUp.duration(220).reduceMotion(ReduceMotion.System)}
          style={[styles.fabWrap, { bottom: spacing.lg }]}>
          <FAB
            icon="camera"
            label="Scan"
            onPress={onScan}
            accessibilityLabel="Scan a document"
            style={{ backgroundColor: theme.colors.primaryContainer }}
            color={theme.colors.onPrimaryContainer}
          />
        </Animated.View>
      ) : null}

      <RenameDialog
        key={renameTarget?.id ?? 'none'}
        visible={renameTarget !== null}
        initialName={renameTarget?.name ?? ''}
        busy={busyId !== null}
        onDismiss={() => setRenameTarget(null)}
        onSave={onRenameSave}
      />
      <DeleteDialog
        visible={deleteTarget !== null}
        documentName={deleteTarget?.name ?? ''}
        pageCount={deleteTarget?.pageCount ?? 0}
        busy={busyId !== null}
        onDismiss={() => setDeleteTarget(null)}
        onConfirm={onDeleteConfirm}
      />
      <FolderNameDialog
        visible={folderDialogOpen}
        busy={busyId === 'folder'}
        onDismiss={() => setFolderDialogOpen(false)}
        onSave={onCreateFolder}
      />
      <FolderPickerDialog
        visible={moveTarget !== null}
        folders={folders}
        currentFolderId={moveTarget?.folderId ?? null}
        onDismiss={() => setMoveTarget(null)}
        onSelect={onMoveFolderSelect}
      />
      <Snackbar visible={snackbar !== null} onDismiss={() => setSnackbar(null)} duration={6000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
  },
  sortActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  batchBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    elevation: 4,
  },
  batchCount: {
    marginLeft: spacing.sm,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingVertical: spacing.xxs,
    paddingRight: spacing.lg,
    alignItems: 'flex-start',
  },
  chip: {},
  listContent: {
    paddingBottom: 96,
  },
  stateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
  },
  stateBody: {
    textAlign: 'center',
  },
  fabWrap: {
    position: 'absolute',
    right: spacing.lg,
  },
});
