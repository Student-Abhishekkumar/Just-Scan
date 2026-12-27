import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeleteDialog, RenameDialog } from '@/components/ConfirmDialogs';
import { PdfViewer } from '@/components/document/PdfViewer';
import {
  AppButton,
  AppHeader,
  AppIconButton,
  AppMenu,
  AppSpinner,
  AppText,
  useAppToast,
} from '@/components/ui';
import {
  deleteDocument,
  getDocument,
  renameDocument,
  type DocumentDetail,
} from '@/services/documents';
import { shareImage, sharePdf } from '@/services/share';
import { radius, spacing } from '@/theme/paperTheme';

type LoadState = 'loading' | 'ready' | 'missing' | 'corrupt' | 'empty' | 'notfound';

function formatDate(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const showToast = useAppToast();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [retryKey, setRetryKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const detail = id ? await getDocument(id) : null;
      if (!detail) {
        setLoadState('notfound');
        return;
      }
      setDoc(detail);
      setTotalPages(detail.pageCount);
      setCurrentPage(1);
      if (!detail.pdfExists) {
        setLoadState('missing');
      } else if (detail.pageCount === 0) {
        setLoadState('empty');
      } else {
        setLoadState('ready');
      }
    } catch {
      setLoadState('missing');
    }
  }, [id]);

  useEffect(() => {
    Promise.resolve().then(() => load());
  }, [load]);

  const retry = () => {
    setRetryKey((k) => k + 1);
    setLoadState('loading');
    load();
  };

  const isReady = loadState === 'ready' && doc !== null;
  const busy = busyAction !== null;

  const onShare = async () => {
    if (!doc || busy) return;
    setBusyAction('share');
    try {
      await sharePdf(doc.pdfUri, `Share ${doc.name}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Couldn't share this PDF.");
    } finally {
      setBusyAction(null);
    }
  };

  const onExportPage = async () => {
    if (!doc || busy || !isReady) return;
    const page = doc.pages[currentPage - 1];
    if (!page) {
      showToast("This page image isn't available for export.");
      return;
    }
    setBusyAction('export');
    try {
      await shareImage(page.uri, `Page ${currentPage} image`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Couldn't export this page as an image.");
    } finally {
      setBusyAction(null);
    }
  };

  const onRename = async (name: string) => {
    if (!doc) return;
    setBusyAction('rename');
    try {
      await renameDocument(doc.id, name);
      setRenameOpen(false);
      showToast('Document renamed');
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Couldn't rename this document.");
    } finally {
      setBusyAction(null);
    }
  };

  const onDelete = async () => {
    if (!doc) return;
    setBusyAction('delete');
    try {
      await deleteDocument(doc.id);
      setDeleteOpen(false);
      router.back();
    } catch {
      showToast("Couldn't delete this document. Please try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const subtitle = doc
    ? `${formatDate(doc.createdAt)} · ${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'} · ${formatSize(doc.sizeBytes)}`
    : undefined;

  return (
    <View style={styles.root} className="bg-background">
      <AppHeader title={doc?.name ?? 'Document'} subtitle={subtitle} onBack={() => router.back()}>
        <AppIconButton
          icon="share-variant"
          accessibilityLabel="Share PDF"
          onPress={onShare}
          disabled={!isReady || busy}
          loading={busyAction === 'share'}
        />
        <AppMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          trigger={
            <AppIconButton
              icon="dots-vertical"
              accessibilityLabel="More actions"
              accessibilityState={{ expanded: menuOpen }}
              disabled={loadState === 'loading' || loadState === 'notfound'}
              onPress={() => setMenuOpen(true)}
            />
          }
          items={[
            { icon: 'pencil-outline', title: 'Rename', disabled: !isReady, onPress: () => setRenameOpen(true) },
            {
              icon: 'file-document-edit-outline',
              title: 'Edit pages',
              disabled: !isReady || (doc?.pages.length ?? 0) === 0,
              onPress: () => router.push(`/document/${doc?.id}/edit`),
            },
            {
              icon: 'delete',
              title: 'Delete',
              danger: true,
              disabled: loadState === 'loading' || loadState === 'notfound',
              onPress: () => setDeleteOpen(true),
            },
          ]}
        />
      </AppHeader>

      <View
        style={styles.viewerArea}
        accessibilityLabel={doc ? `${doc.name}, PDF, page ${currentPage} of ${totalPages}` : undefined}>
        {loadState === 'loading' ? (
          <StateView icon="file-pdf-box" title="Opening document…">
            <AppSpinner size="large" />
          </StateView>
        ) : loadState === 'missing' || loadState === 'corrupt' ? (
          <StateView
            icon={loadState === 'missing' ? 'file-pdf-box-remove' : 'alert-circle-outline'}
            title="Couldn't open this document"
            body={
              loadState === 'missing'
                ? 'The PDF file is missing. It may have been deleted or the device storage changed.'
                : "This PDF appears to be damaged and can't be displayed."
            }>
            <AppButton variant="contained" icon="refresh" onPress={retry}>
              Try again
            </AppButton>
            <AppButton variant="outlined" onPress={() => router.back()}>
              Go back
            </AppButton>
          </StateView>
        ) : loadState === 'empty' ? (
          <StateView icon="file-outline" title="No pages in this document" body="This document has no pages to show.">
            <AppButton variant="outlined" onPress={() => router.back()}>
              Go back
            </AppButton>
          </StateView>
        ) : loadState === 'notfound' ? (
          <StateView icon="file-search-outline" title="Document not found" body="It may have been deleted.">
            <AppButton variant="outlined" onPress={() => router.replace('/')}>
              Go back
            </AppButton>
          </StateView>
        ) : isReady && doc ? (
          <PdfViewer
            pdfUri={doc.pdfUri}
            retryKey={retryKey}
            onLoadComplete={(n) => {
              setTotalPages(n);
              if (n === 0) setLoadState('empty');
            }}
            onPageChanged={(page, n) => {
              setCurrentPage(page);
              setTotalPages(n);
            }}
            onError={() => setLoadState('corrupt')}
          />
        ) : null}
      </View>

      {isReady ? (
        <View
          style={[styles.bottomBar, { paddingBottom: spacing.sm + insets.bottom }]}
          className="border-border bg-surface">
          <View style={styles.pagePill} accessibilityLabel={`Page ${currentPage} of ${totalPages}`} accessibilityLiveRegion="polite">
            <AppText variant="labelMedium" style={styles.pagePillText}>
              {`Page ${currentPage} of ${totalPages}`}
            </AppText>
          </View>
          <View style={styles.exportBtn}>
            <AppButton
              variant="outlined"
              icon="image-export"
              onPress={onExportPage}
              disabled={busy}
              loading={busyAction === 'export'}
              accessibilityLabel={`Export page ${currentPage} as image`}>
              Export page
            </AppButton>
          </View>
        </View>
      ) : null}

      <RenameDialog
        key={doc?.id ?? 'none'}
        visible={renameOpen}
        initialName={doc?.name ?? ''}
        busy={busyAction === 'rename'}
        onDismiss={() => setRenameOpen(false)}
        onSave={onRename}
      />
      <DeleteDialog
        visible={deleteOpen}
        documentName={doc?.name ?? ''}
        pageCount={doc?.pageCount ?? 0}
        busy={busyAction === 'delete'}
        onDismiss={() => setDeleteOpen(false)}
        onConfirm={onDelete}
      />
    </View>
  );
}

function StateView({
  icon,
  title,
  body,
  children,
}: {
  icon: string;
  title: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.stateBox}>
      <MaterialCommunityIcons
        name={icon as never}
        size={64}
        color={icon === 'alert-circle-outline' ? '#FFB4AB' : '#A8B8B0'}
      />
      <AppText variant="titleLarge" style={styles.stateTitle}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="bodyMedium" muted style={styles.stateBody}>
          {body}
        </AppText>
      ) : null}
      {children ? <View style={styles.stateActions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  viewerArea: {
    flex: 1,
    backgroundColor: '#212121',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  pagePill: {
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: radius.round,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  pagePillText: {
    color: '#FFFFFF',
  },
  exportBtn: {
    flex: 1,
  },
  stateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
    backgroundColor: '#212121',
  },
  stateTitle: {
    color: '#FFFFFF',
    textAlign: 'center',
  },
  stateBody: {
    textAlign: 'center',
    maxWidth: 320,
  },
  stateActions: {
    gap: spacing.sm,
    alignItems: 'stretch',
    marginTop: spacing.sm,
  },
});
