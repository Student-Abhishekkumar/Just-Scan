import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { DocumentCard } from '@/components/DocumentCard';
import { DeleteDialog, RenameDialog } from '@/components/ConfirmDialogs';
import {
  AppButton,
  AppFab,
  AppMenu,
  AppSearchField,
  AppSpinner,
  AppText,
  useAppToast,
} from '@/components/ui';
import type { SortKey } from '@/db/database';
import {
  deleteDocument,
  listDocuments,
  renameDocument,
  type DocumentSummary,
} from '@/services/documents';
import { makeThumbnail } from '@/services/images';
import { scanDocument, ScannerUnavailableError } from '@/services/scanner';
import { sharePdf } from '@/services/share';
import { defaultDocumentName } from '@/services/suggestedName';
import { newSessionPage, scanSessionActions } from '@/state/scanSession';
import { spacing } from '@/theme/paperTheme';

const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  nameAsc: 'Name A–Z',
  nameDesc: 'Name Z–A',
};

export default function HomeScreen() {
  const router = useRouter();
  const showToast = useAppToast();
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

  const load = useCallback(async () => {
    try {
      const result = await listDocuments(query, sort);
      setDocs(result);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load documents.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, sort]);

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
      showToast(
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
      showToast(e instanceof Error ? e.message : 'Could not share this PDF.');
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
      showToast('Renamed');
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not rename.');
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
      showToast('Deleted');
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not delete.');
    } finally {
      setBusyId(null);
    }
  };

  const searching = query.trim().length > 0;

  return (
    <View style={styles.container} className="bg-background">
      {!loading && !error ? (
        <>
          <AppSearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search documents"
            accessibilityLabel="Search documents"
          />
          <View style={styles.sortRow}>
            <AppText variant="bodySmall" muted accessibilityLiveRegion="polite">
              {searching
                ? `${docs.length} result${docs.length === 1 ? '' : 's'} for “${query.trim()}”`
                : `${docs.length} document${docs.length === 1 ? '' : 's'}`}
            </AppText>
            <AppMenu
              open={sortOpen}
              onOpenChange={setSortOpen}
              trigger={
                <View style={styles.sortTrigger}>
                  <MaterialCommunityIcons name="swap-vertical" size={18} color="#0C5B45" />
                  <AppText variant="labelLarge" style={styles.sortLabel}>
                    {SORT_LABELS[sort]}
                  </AppText>
                  <MaterialCommunityIcons name="chevron-down" size={18} color="#0C5B45" />
                </View>
              }
              items={(Object.keys(SORT_LABELS) as SortKey[]).map((key) => ({
                icon: sort === key ? 'check' : undefined,
                title: SORT_LABELS[key],
                onPress: () => setSort(key),
              }))}
            />
          </View>
        </>
      ) : null}

      {loading ? (
        <View style={styles.stateBox}>
          <AppSpinner size="large" />
          <AppText variant="bodyMedium" muted>
            Loading documents…
          </AppText>
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#B3261E" />
          <AppText variant="titleMedium">Could not load documents</AppText>
          <AppText variant="bodyMedium" muted style={styles.stateBody}>
            {error}
          </AppText>
          <AppButton
            variant="outlined"
            icon="refresh"
            onPress={() => {
              setLoading(true);
              load();
            }}>
            Try again
          </AppButton>
        </View>
      ) : docs.length === 0 ? (
        <View style={styles.stateBox}>
          {searching ? (
            <>
              <MaterialCommunityIcons name="magnify-close" size={48} color="#46554F" />
              <AppText variant="titleMedium">No matches</AppText>
              <AppText variant="bodyMedium" muted style={styles.stateBody}>
                {`No documents match “${query.trim()}”.`}
              </AppText>
              <AppButton variant="outlined" onPress={() => setQuery('')}>
                Clear search
              </AppButton>
            </>
          ) : (
            <>
              <MaterialCommunityIcons name="file-document-outline" size={64} color="#46554F" />
              <AppText variant="titleMedium">No documents yet</AppText>
              <AppText variant="bodyMedium" muted style={styles.stateBody}>
                Scan your first document to see it here.
              </AppText>
              <AppButton variant="contained" icon="camera" onPress={onScan}>
                Scan document
              </AppButton>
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
            />
          }
          renderItem={({ item }) => (
            <DocumentCard
              doc={item}
              onOpen={(d) => router.push(`/document/${d.id}`)}
              onShare={onShare}
              onRename={(d) => setRenameTarget(d)}
              onDelete={(d) => setDeleteTarget(d)}
            />
          )}
        />
      )}

      {!loading && !error && docs.length > 0 ? (
        <AppFab label="Scan" icon="camera" onPress={onScan} accessibilityLabel="Scan a document" />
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
  sortTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  sortLabel: {
    color: '#0C5B45',
  },
  listContent: {
    paddingVertical: spacing.md,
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
});
