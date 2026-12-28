import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Checkbox,
  Dialog,
  Divider,
  IconButton,
  Menu,
  Portal,
  SegmentedButtons,
  Snackbar,
  Surface,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import * as Clipboard from 'expo-clipboard';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeleteDialog, FolderPickerDialog, RenameDialog } from '@/components/ConfirmDialogs';
import { PdfViewer } from '@/components/document/PdfViewer';
import {
  compressDocument,
  deleteDocument,
  duplicateDocument,
  getDocument,
  getFolders,
  listDocuments,
  mergeDocuments,
  moveToFolder,
  renameDocument,
  replaceDocumentPdf,
  splitDocument,
  toggleFavorite,
  type DocumentDetail,
  type DocumentSummary,
} from '@/services/documents';
import {
  addTextAnnotation,
  addWatermark,
  isPdfEncrypted,
  makeSearchable,
  protectPdf,
  rotateAllPages,
} from '@/services/pdfTools';
import { printPdf, shareImage, sharePdf } from '@/services/share';
import { summarizeText } from '@/services/summarize';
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
  const [pdfPassword, setPdfPassword] = useState('');
  const [passwordDialog, setPasswordDialog] = useState<'unlock' | 'protect' | null>(null);
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeCandidates, setMergeCandidates] = useState<DocumentSummary[]>([]);
  const [mergeSelected, setMergeSelected] = useState<string[]>([]);
  const [textDialog, setTextDialog] = useState<'annotate' | 'watermark' | 'read' | null>(null);
  const [annotationText, setAnnotationText] = useState('');
  const [annotationPlacement, setAnnotationPlacement] = useState<'bottom-center' | 'top-center'>('bottom-center');
  const [annotationScope, setAnnotationScope] = useState<'current' | 'all'>('current');
  const [showSummary, setShowSummary] = useState(false);
  const [pageJumpOpen, setPageJumpOpen] = useState(false);
  const [pageJumpText, setPageJumpText] = useState('');
  const pdfRef = useRef<{ setPage?: (page: number) => void } | null>(null);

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

  const runBusy = async (action: string, fn: () => Promise<void>, okMsg?: string) => {
    setBusyAction(action);
    try {
      await fn();
      if (okMsg) setSnackbar(okMsg);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusyAction(null);
    }
  };

  const onToggleFavorite = () =>
    runBusy('favorite', async () => {
      if (!doc) return;
      await toggleFavorite(doc.id, !doc.isFavorite);
      await load();
    });

  const onMoveFolderSelect = (targetFolderId: string | null) => {
    setFolderPickerOpen(false);
    if (!doc) return;
    runBusy('folder', async () => {
      await moveToFolder(doc.id, targetFolderId);
      await load();
    }, 'Moved');
  };

  const onCompress = () =>
    runBusy('compress', async () => {
      if (!doc) return;
      await compressDocument(doc.id);
      setRetryKey((k) => k + 1);
      await load();
    }, 'Compressed to a smaller PDF');

  const onSplit = () =>
    runBusy('split', async () => {
      if (!doc) return;
      const ids = await splitDocument(doc.id);
      setSnackbar(`Split into ${ids.length} documents`);
      router.back();
    });

  const onMakeSearchable = () =>
    runBusy('searchable', async () => {
      if (!doc) return;
      const perPage = doc.pages.length
        ? doc.pages.map((p) => p.ocrText)
        : [doc.ocrText];
      const uri = await makeSearchable(doc.pdfUri, perPage);
      await replaceDocumentPdf(doc.id, uri);
      setRetryKey((k) => k + 1);
    }, 'Searchable text layer added (English)');

  const openMerge = async () => {
    setMenuOpen(false);
    try {
      const all = await listDocuments('', 'newest');
      setMergeCandidates(all.filter((d) => d.id !== doc?.id));
      setMergeSelected([]);
      setMergeOpen(true);
    } catch (e) {
      setSnackbar(e instanceof Error ? e.message : 'Could not load documents.');
    }
  };

  const onMergeConfirm = () =>
    runBusy('merge', async () => {
      if (!doc || mergeSelected.length === 0) return;
      const newId = await mergeDocuments(
        [doc.id, ...mergeSelected],
        `${doc.name} merged`,
      );
      setMergeOpen(false);
      router.replace(`/document/${newId}`);
    });

  const onProtectConfirm = () =>
    runBusy('protect', async () => {
      if (!doc) return;
      if (pw1.length < 4) throw new Error('Password must be at least 4 characters.');
      if (pw1 !== pw2) throw new Error('Passwords do not match.');
      const uri = await protectPdf(doc.pdfUri, pw1);
      await replaceDocumentPdf(doc.id, uri);
      setPdfPassword(pw1);
      setPasswordDialog(null);
      setPw1('');
      setPw2('');
      setRetryKey((k) => k + 1);
      setSnackbar('PDF protected with a password');
    });

  const onUnlockConfirm = () => {
    setPdfPassword(pw1);
    setPasswordDialog(null);
    setPw1('');
    setRetryKey((k) => k + 1);
    setLoadState('ready');
  };

  const onDuplicate = () =>
    runBusy('duplicate', async () => {
      if (!doc) return;
      const newId = await duplicateDocument(doc.id);
      router.replace(`/document/${newId}`);
    }, 'Document duplicated');

  const onPrint = () =>
    runBusy('print', async () => {
      if (!doc) return;
      await printPdf(doc.pdfUri);
    });

  const onRotateAll = () =>
    runBusy('rotate', async () => {
      if (!doc) return;
      const uri = await rotateAllPages(doc.pdfUri);
      await replaceDocumentPdf(doc.id, uri);
      setRetryKey((k) => k + 1);
    }, 'All pages rotated 90°');

  const onAnnotateConfirm = () =>
    runBusy('annotate', async () => {
      if (!doc) return;
      const uri = await addTextAnnotation(doc.pdfUri, annotationText, {
        placement: annotationPlacement,
        pages: annotationScope === 'current' ? [currentPage] : [],
      });
      await replaceDocumentPdf(doc.id, uri);
      setTextDialog(null);
      setAnnotationText('');
      setRetryKey((k) => k + 1);
    }, 'Text added to PDF');

  const onWatermarkConfirm = () =>
    runBusy('watermark', async () => {
      if (!doc) return;
      const uri = await addWatermark(doc.pdfUri, annotationText);
      await replaceDocumentPdf(doc.id, uri);
      setTextDialog(null);
      setAnnotationText('');
      setRetryKey((k) => k + 1);
    }, 'Watermark added');

  const onCopyOcrText = async () => {
    const text = doc?.pages.length
      ? doc.pages.map((p) => p.ocrText).filter(Boolean).join('\n\n')
      : (doc?.ocrText ?? '');
    if (!text.trim()) {
      setSnackbar('No extracted text for this document yet.');
      return;
    }
    await Clipboard.setStringAsync(text);
    setSnackbar('Text copied');
  };

  const handlePdfError = async () => {
    if (doc && !pdfPassword) {
      const encrypted = await isPdfEncrypted(doc.pdfUri).catch(() => false);
      if (encrypted) {
        setPasswordDialog('unlock');
        return;
      }
    }
    setLoadState('corrupt');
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
          <Menu.Item
            leadingIcon={doc?.isFavorite ? 'star' : 'star-outline'}
            title={doc?.isFavorite ? 'Remove favorite' : 'Favorite'}
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              onToggleFavorite();
            }}
          />
          <Menu.Item
            leadingIcon="folder-outline"
            title="Move to folder…"
            disabled={!isReady || busy}
            onPress={async () => {
              setMenuOpen(false);
              setFolders(await getFolders().catch(() => []));
              setFolderPickerOpen(true);
            }}
          />
          <Menu.Item
            leadingIcon="file-document-arrow-right-outline"
            title="Compress PDF"
            disabled={!isReady || busy || (doc?.pages.length ?? 0) === 0}
            onPress={() => {
              setMenuOpen(false);
              onCompress();
            }}
          />
          <Menu.Item
            leadingIcon="call-split"
            title="Split PDF"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              onSplit();
            }}
          />
          <Menu.Item
            leadingIcon="merge"
            title="Merge with another…"
            disabled={!isReady || busy}
            onPress={openMerge}
          />
          <Menu.Item
            leadingIcon="text-search"
            title="Make searchable (English)"
            disabled={!isReady || busy || !(doc?.ocrText?.trim())}
            onPress={() => {
              setMenuOpen(false);
              onMakeSearchable();
            }}
          />
          <Menu.Item
            leadingIcon="pen-plus"
            title="Add signature"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              router.push(`/document/${doc?.id}/signature?page=${currentPage}`);
            }}
          />
          <Menu.Item
            leadingIcon="lock-outline"
            title="Protect with password"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              setPw1('');
              setPw2('');
              setPasswordDialog('protect');
            }}
          />
          <Menu.Item
            leadingIcon="content-copy"
            title="Duplicate"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              onDuplicate();
            }}
          />
          <Menu.Item
            leadingIcon="printer"
            title="Print"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              onPrint();
            }}
          />
          <Menu.Item
            leadingIcon="rotate-right"
            title="Rotate all pages 90°"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              onRotateAll();
            }}
          />
          <Menu.Item
            leadingIcon="note-text-outline"
            title="Read extracted text"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              setShowSummary(false);
              setTextDialog('read');
            }}
          />
          <Menu.Item
            leadingIcon="alpha-a-box-outline"
            title="Add text"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              setAnnotationText('');
              setTextDialog('annotate');
            }}
          />
          <Menu.Item
            leadingIcon="watermark"
            title="Add watermark"
            disabled={!isReady || busy}
            onPress={() => {
              setMenuOpen(false);
              setAnnotationText('');
              setTextDialog('watermark');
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
            password={pdfPassword || undefined}
            pdfRef={pdfRef}
            retryKey={retryKey}
            onLoadComplete={(n) => {
              setTotalPages(n);
              if (n === 0) setLoadState('empty');
            }}
            onPageChanged={(page, n) => {
              setCurrentPage(page);
              setTotalPages(n);
            }}
            onError={handlePdfError}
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
          <Pressable
            style={styles.pagePill}
            accessibilityLabel={`Page ${currentPage} of ${totalPages}. Tap to go to a page.`}
            accessibilityLiveRegion="polite"
            accessibilityRole="button"
            onPress={() => {
              setPageJumpText(String(currentPage));
              setPageJumpOpen(true);
            }}>
            <Text variant="labelMedium" style={styles.pagePillText}>
              {`Page ${currentPage} of ${totalPages}`}
            </Text>
          </Pressable>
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

      <FolderPickerDialog
        visible={folderPickerOpen}
        folders={folders}
        currentFolderId={doc?.folderId ?? null}
        onDismiss={() => setFolderPickerOpen(false)}
        onSelect={onMoveFolderSelect}
      />

      <Portal>
        <Dialog visible={mergeOpen} onDismiss={() => setMergeOpen(false)}>
          <Dialog.Title>Merge with another document</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodySmall" style={{ marginBottom: 8 }}>
              This document stays first; selected documents are appended in the order shown.
            </Text>
            {mergeCandidates.length === 0 ? (
              <Text variant="bodyMedium">No other documents to merge.</Text>
            ) : (
              mergeCandidates.map((c) => (
                <Checkbox.Item
                  key={c.id}
                  label={`${c.name} (${c.pageCount} page${c.pageCount === 1 ? '' : 's'})`}
                  status={mergeSelected.includes(c.id) ? 'checked' : 'unchecked'}
                  onPress={() =>
                    setMergeSelected((prev) =>
                      prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                    )
                  }
                />
              ))
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setMergeOpen(false)}>Cancel</Button>
            <Button
              mode="contained"
              disabled={mergeSelected.length === 0}
              loading={busyAction === 'merge'}
              onPress={onMergeConfirm}>
              Merge
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Portal>
        <Dialog
          visible={passwordDialog !== null}
          onDismiss={() => setPasswordDialog(null)}>
          <Dialog.Title>
            {passwordDialog === 'protect' ? 'Protect with password' : 'Enter PDF password'}
          </Dialog.Title>
          <Dialog.Content>
            {passwordDialog === 'protect' ? (
              <Text variant="bodySmall" style={{ marginBottom: 8 }}>
                Anyone opening this PDF will need this password. Keep it somewhere safe — there is no recovery.
              </Text>
            ) : null}
            <TextInput
              mode="outlined"
              label={passwordDialog === 'protect' ? 'New password' : 'Password'}
              value={pw1}
              onChangeText={setPw1}
              secureTextEntry
              autoFocus
              accessibilityLabel="PDF password"
            />
            {passwordDialog === 'protect' ? (
              <TextInput
                mode="outlined"
                label="Confirm password"
                value={pw2}
                onChangeText={setPw2}
                secureTextEntry
                style={{ marginTop: 8 }}
                accessibilityLabel="Confirm PDF password"
              />
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPasswordDialog(null)}>Cancel</Button>
            <Button
              mode="contained"
              disabled={!pw1}
              loading={busyAction === 'protect'}
              onPress={passwordDialog === 'protect' ? onProtectConfirm : onUnlockConfirm}>
              {passwordDialog === 'protect' ? 'Protect' : 'Unlock'}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Portal>
        <Dialog visible={textDialog !== null} onDismiss={() => setTextDialog(null)}>
          <Dialog.Title>
            {textDialog === 'annotate'
              ? 'Add text to PDF'
              : textDialog === 'watermark'
                ? 'Add watermark'
                : 'Extracted text'}
          </Dialog.Title>
          <Dialog.Content>
            {textDialog === 'read' ? (
              <Text variant="bodyMedium" style={styles.readText}>
                {(() => {
                  const full = doc?.pages.length
                    ? doc.pages.map((p) => p.ocrText).filter(Boolean).join('\n\n')
                    : (doc?.ocrText ?? '');
                  if (!full.trim()) {
                    return 'No extracted text yet. Scanned documents get text automatically after saving.';
                  }
                  return showSummary ? summarizeText(full, 5) : full;
                })()}
              </Text>
            ) : (
              <>
                <TextInput
                  mode="outlined"
                  label={textDialog === 'watermark' ? 'Watermark text' : 'Text to add'}
                  value={annotationText}
                  onChangeText={setAnnotationText}
                  autoFocus
                  accessibilityLabel={textDialog === 'watermark' ? 'Watermark text' : 'Annotation text'}
                />
                {textDialog === 'annotate' ? (
                  <>
                    <Text variant="titleSmall" style={{ marginTop: 12 }}>
                      Position
                    </Text>
                    <SegmentedButtons
                      value={annotationPlacement}
                      onValueChange={(v) => setAnnotationPlacement(v as 'bottom-center' | 'top-center')}
                      buttons={[
                        { value: 'bottom-center', label: 'Bottom' },
                        { value: 'top-center', label: 'Top' },
                      ]}
                    />
                    <Text variant="titleSmall" style={{ marginTop: 12 }}>
                      Pages
                    </Text>
                    <SegmentedButtons
                      value={annotationScope}
                      onValueChange={(v) => setAnnotationScope(v as 'current' | 'all')}
                      buttons={[
                        { value: 'current', label: `Page ${currentPage}` },
                        { value: 'all', label: 'All pages' },
                      ]}
                    />
                    <Text variant="bodySmall" style={{ opacity: 0.7, marginTop: 8 }}>
                      Latin letters only for stamped text. Hindi remains searchable inside the app.
                    </Text>
                  </>
                ) : (
                  <Text variant="bodySmall" style={{ opacity: 0.7, marginTop: 8 }}>
                    Printed diagonally across every page.
                  </Text>
                )}
              </>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setTextDialog(null)}>Close</Button>
            {textDialog === 'read' ? (
              <>
                <Button onPress={() => setShowSummary((v) => !v)}>{showSummary ? 'Show full text' : 'Summarize'}</Button>
                <Button mode="contained" icon="content-copy" onPress={onCopyOcrText}>
                  Copy text
                </Button>
              </>
            ) : (
              <Button
                mode="contained"
                disabled={!annotationText.trim()}
                loading={busyAction === 'annotate' || busyAction === 'watermark'}
                onPress={textDialog === 'annotate' ? onAnnotateConfirm : onWatermarkConfirm}>
                {textDialog === 'annotate' ? 'Add text' : 'Add watermark'}
              </Button>
            )}
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Portal>
        <Dialog visible={pageJumpOpen} onDismiss={() => setPageJumpOpen(false)}>
          <Dialog.Title>Go to page</Dialog.Title>
          <Dialog.Content>
            <TextInput
              mode="outlined"
              label={`Page number (1–${totalPages})`}
              value={pageJumpText}
              onChangeText={setPageJumpText}
              keyboardType="number-pad"
              autoFocus
              accessibilityLabel="Page number"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPageJumpOpen(false)}>Cancel</Button>
            <Button
              mode="contained"
              disabled={!pageJumpText.trim()}
              onPress={() => {
                const n = Number.parseInt(pageJumpText, 10);
                if (Number.isFinite(n) && n >= 1 && n <= totalPages) {
                  pdfRef.current?.setPage?.(n);
                }
                setPageJumpOpen(false);
              }}>
              Go
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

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
  readText: {
    maxHeight: 320,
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
