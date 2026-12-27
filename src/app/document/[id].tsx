import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Divider,
  IconButton,
  Menu,
  Snackbar,
  Surface,
  Text,
  useTheme,
} from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeleteDialog, RenameDialog } from '@/components/ConfirmDialogs';
import { PdfViewer } from '@/components/document/PdfViewer';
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
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
  const [snackbar, setSnackbar] = useState<string | null>(null);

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
      setSnackbar(e instanceof Error ? e.message : "Couldn't share this PDF.");
    } finally {
      setBusyAction(null);
    }
  };

  const onExportPage = async () => {
    if (!doc || busy || !isReady) return;
    const page = doc.pages[currentPage - 1];
    if (!page) {
      setSnackbar("This page image isn't available for export.");
      return;
    }
    setBusyAction('export');
    try {
      await shareImage(page.uri, `Page ${currentPage} image`);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : "Couldn't export this page as an image.");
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
      setSnackbar('Document renamed');
      await load();
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : "Couldn't rename this document.");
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
      setSnackbar("Couldn't delete this document. Please try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const subtitle = doc
    ? `${formatDate(doc.createdAt)} · ${doc.pageCount} page${doc.pageCount === 1 ? '' : 's'} · ${formatSize(doc.sizeBytes)}`
    : '';

  const showBottomBar = isReady;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface, elevation: 2 }}>
        <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Back" />
        <View style={styles.titleCol}>
          <Text variant="titleMedium" numberOfLines={1} ellipsizeMode="tail">
            {doc?.name ?? 'Document'}
          </Text>
          {doc ? (
            <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Appbar.Action
          icon="share-variant"
          accessibilityLabel="Share PDF"
          onPress={onShare}
          disabled={!isReady || busy}
          loading={busyAction === 'share'}
        />
        <Menu
          visible={menuOpen}
          onDismiss={() => setMenuOpen(false)}
          anchor={
            <IconButton
              icon="dots-vertical"
              accessibilityLabel="More actions"
              accessibilityState={{ expanded: menuOpen }}
              disabled={loadState === 'loading' || loadState === 'notfound'}
              onPress={() => setMenuOpen(true)}
            />
          }
          anchorPosition="bottom"
          contentStyle={{ minWidth: 220 }}>
          <Menu.Item
            leadingIcon="pencil-outline"
            title="Rename"
            disabled={!isReady}
            onPress={() => {
              setMenuOpen(false);
              setRenameOpen(true);
            }}
          />
          <Menu.Item
            leadingIcon="file-document-edit-outline"
            title="Edit pages"
            disabled={!isReady || (doc?.pages.length ?? 0) === 0}
            onPress={() => {
              setMenuOpen(false);
              router.push(`/document/${doc?.id}/edit`);
            }}
          />
          <Divider />
          <Menu.Item
            leadingIcon="delete"
            title="Delete"
            titleStyle={{ color: theme.colors.error }}
            disabled={loadState === 'loading' || loadState === 'notfound'}
            onPress={() => {
              setMenuOpen(false);
              setDeleteOpen(true);
            }}
          />
        </Menu>
      </Appbar.Header>

      <View style={styles.viewerArea} accessibilityLabel={doc ? `${doc.name}, PDF, page ${currentPage} of ${totalPages}` : undefined}>
        {loadState === 'loading' ? (
          <StateView
            icon="file-pdf-box"
            title="Opening document…"
            body={<ActivityIndicator size="large" color={theme.colors.primary} />}
          />
        ) : loadState === 'missing' || loadState === 'corrupt' ? (
          <StateView
            icon={loadState === 'missing' ? 'file-document-outline' : 'alert-circle-outline'}
            title="Couldn't open this document"
            body={loadState === 'missing' ? 'The PDF file is missing. It may have been deleted or the device storage changed.' : "This PDF appears to be damaged and can't be displayed."}
            actions={
              <>
                <Button mode="contained" icon="refresh" onPress={retry}>
                  Try again
                </Button>
                <Button mode="outlined" onPress={() => router.back()}>
                  Go back
                </Button>
              </>
            }
          />
        ) : loadState === 'empty' ? (
          <StateView
            icon="file-outline"
            title="No pages in this document"
            body="This document has no pages to show."
            actions={
              <Button mode="outlined" onPress={() => router.back()}>
                Go back
              </Button>
            }
          />
        ) : loadState === 'notfound' ? (
          <StateView
            icon="file-search-outline"
            title="Document not found"
            body="It may have been deleted."
            actions={
              <Button mode="outlined" onPress={() => router.replace('/')}>
                Go back
              </Button>
            }
          />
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

      {showBottomBar ? (
        <Surface
          elevation={4}
          style={[
            styles.bottomBar,
            { backgroundColor: theme.colors.surface, paddingBottom: spacing.sm + insets.bottom },
          ]}>
          <View style={styles.pagePill} accessibilityLabel={`Page ${currentPage} of ${totalPages}`} accessibilityLiveRegion="polite">
            <Text variant="labelMedium" style={styles.pagePillText}>
              {`Page ${currentPage} of ${totalPages}`}
            </Text>
          </View>
          <Button
            mode="outlined"
            icon="image-outline"
            onPress={onExportPage}
            disabled={busy}
            loading={busyAction === 'export'}
            accessibilityLabel={`Export page ${currentPage} as image`}
            style={styles.exportBtn}>
            Export page
          </Button>
        </Surface>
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
      <Snackbar visible={snackbar !== null} onDismiss={() => setSnackbar(null)} duration={6000} style={showBottomBar ? { marginBottom: 76 } : undefined}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

function StateView({
  icon,
  title,
  body,
  actions,
}: {
  icon: string;
  title: string;
  body: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.stateBox}>
      <MaterialCommunityIcons
        name={icon as never}
        size={64}
        color={loadStateIconColor(icon, theme)}
      />
      <Text variant="titleLarge" style={styles.stateTitle}>
        {title}
      </Text>
      {typeof body === 'string' ? (
        <Text variant="bodyMedium" style={[styles.stateBody, { color: theme.colors.onSurfaceVariant }]}>
          {body}
        </Text>
      ) : (
        body
      )}
      {actions ? <View style={styles.stateActions}>{actions}</View> : null}
    </View>
  );
}

function loadStateIconColor(
  icon: string,
  theme: { colors: { error: string; onSurfaceVariant: string } },
): string {
  if (icon === 'alert-circle-outline') return theme.colors.error;
  return theme.colors.onSurfaceVariant;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  titleCol: {
    flex: 1,
    justifyContent: 'center',
    marginLeft: spacing.xs,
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
