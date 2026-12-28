import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Dialog,
  Portal,
  ProgressBar,
  Snackbar,
  Surface,
  Text,
  TextInput,
  useTheme,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { PageCard } from '@/components/PageCard';
import { PdfOptions } from '@/components/PdfOptions';
import * as Haptics from 'expo-haptics';

import { setSetting } from '@/db/database';
import { saveDocument } from '@/services/documents';
import { pickGalleryImages } from '@/services/gallery';
import { makeThumbnail } from '@/services/images';
import { recognizePage } from '@/services/ocr';
import { resolveScanPdf } from '@/services/pdf';
import { scanDocument, ScannerUnavailableError } from '@/services/scanner';
import { suggestNameFromText } from '@/services/suggestedName';
import { newSessionPage, scanSessionActions, useScanSession, type SessionPage } from '@/state/scanSession';
import { radius, spacing } from '@/theme/paperTheme';

export default function ScanSessionScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useScanSession();
  const [error, setError] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [undoPage, setUndoPage] = useState<{ page: SessionPage; index: number } | null>(null);
  const savingRef = useRef(false);
  const nameTouchedRef = useRef(false);
  const ocrRunningRef = useRef(false);

  const busy = session.status !== 'editing';

  useEffect(() => {
    if (session.pages.length === 0 && session.status === 'editing') {
      const t = setTimeout(() => router.replace('/'), 0);
      return () => clearTimeout(t);
    }
  }, [session.pages.length, session.status, router]);

  // OCR every page that has no text yet (new scans/imports/retakes).
  useEffect(() => {
    if (ocrRunningRef.current) return;
    const pending = session.pages.filter((p) => !p.ocrText);
    if (pending.length === 0) return;
    ocrRunningRef.current = true;
    scanSessionActions.setStatus('ocr', 'Reading text…');
    (async () => {
      try {
        for (const page of pending) {
          try {
            const result = await recognizePage(page.uri);
            scanSessionActions.setPageOcr(page.id, result.combinedText);
            if (!nameTouchedRef.current && page === pending[0]) {
              const suggested = suggestNameFromText(result.combinedText);
              if (suggested) {
                scanSessionActions.setName(suggested);
              }
            }
          } catch {
            // OCR is best-effort: never block saving.
          }
        }
      } finally {
        ocrRunningRef.current = false;
        scanSessionActions.setStatus('editing');
      }
    })();
  }, [session.pages]);

  // Persist an interrupted-scan draft so a crash/close can resume it.
  useEffect(() => {
    if (session.pages.length === 0) return;
    setSetting(
      'scan_draft_v1',
      JSON.stringify({
        pages: session.pages.map((p) => ({
          uri: p.uri,
          thumbUri: p.thumbUri,
          rotation: p.rotation,
          cropPercent: p.cropPercent,
          filter: p.filter,
          ocrText: p.ocrText,
        })),
        scannerPdfUri: session.scannerPdfUri,
        name: session.name,
        quality: session.quality,
        pageSize: session.pageSize,
        savedAt: Date.now(),
      }),
    ).catch(() => undefined);
  }, [session.pages, session.name, session.quality, session.pageSize, session.scannerPdfUri]);

  const handleBack = useCallback(() => {
    if (session.status === 'saving') return;
    if (session.pages.length > 0) {
      setDiscardOpen(true);
    } else {
      router.back();
    }
  }, [session.pages.length, session.status, router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  const appendFromScanner = async () => {
    scanSessionActions.setStatus('adding');
    try {
      const outcome = await scanDocument();
      if (!outcome) return;
      const pages: SessionPage[] = [];
      for (const uri of outcome.pages) {
        const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
        pages.push(newSessionPage(uri, thumb.uri));
      }
      scanSessionActions.appendPages(pages);
    } catch (e) {
      setError(
        e instanceof ScannerUnavailableError ? e.message : e instanceof Error ? e.message : 'Scanning failed.',
      );
    } finally {
      scanSessionActions.setStatus('editing');
    }
  };

  const appendFromGallery = async () => {
    scanSessionActions.setStatus('importing');
    try {
      const uris = await pickGalleryImages();
      if (!uris) return;
      const pages: SessionPage[] = [];
      for (const uri of uris) {
        const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
        pages.push(newSessionPage(uri, thumb.uri));
      }
      scanSessionActions.appendPages(pages);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import images.');
    } finally {
      scanSessionActions.setStatus('editing');
    }
  };

  const onRetake = async (id: string) => {
    scanSessionActions.setStatus('retaking');
    try {
      const outcome = await scanDocument();
      if (!outcome || outcome.pages.length === 0) return;
      const uri = outcome.pages[0];
      const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
      scanSessionActions.replacePage(id, uri, thumb.uri);
    } catch (e) {
      setError(e instanceof ScannerUnavailableError ? e.message : 'Retake failed.');
    } finally {
      scanSessionActions.setStatus('editing');
    }
  };

  const onDelete = (id: string) => {
    const index = session.pages.findIndex((p) => p.id === id);
    const removed = scanSessionActions.removePage(id);
    if (removed && index >= 0) {
      setUndoPage({ page: removed, index });
    }
  };

  const onSave = async () => {
    if (savingRef.current) return;
    if (session.pages.length === 0 || session.name.trim().length === 0) return;
    savingRef.current = true;
    scanSessionActions.setStatus('saving', 'Creating PDF…');
    setError(null);
    try {
      const pdfUri = await resolveScanPdf(
        session.pages.map((p) => p.uri),
        session.scannerPdfUri,
        {
          quality: session.quality,
          pageSize: session.pageSize,
          rotations: session.pages.map((p) => p.rotation),
          cropPercents: session.pages.map((p) => p.cropPercent),
          filters: session.pages.map((p) => p.filter),
          edited: session.edited,
          onProgress: (current, total) =>
            scanSessionActions.setProgress(`Creating PDF — page ${current} of ${total}`),
        },
      );
      scanSessionActions.setProgress('Saving…');
      const id = await saveDocument({
        name: session.name,
        pages: session.pages.map((p) => ({
          uri: p.uri,
          rotation: p.rotation,
          ocrText: p.ocrText,
          cropPercent: p.cropPercent,
          filter: p.filter,
        })),
        pdfUri,
        quality: session.quality,
        pageSize: session.pageSize,
      });
      await setSetting('scan_draft_v1', '').catch(() => undefined);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      scanSessionActions.clear();
      savingRef.current = false;
      router.replace(`/document/${id}`);
    } catch (e) {
      savingRef.current = false;
      scanSessionActions.setStatus('editing');
      setError(e instanceof Error ? e.message : 'Could not save this document.');
    }
  };

  const nameValid = session.name.trim().length > 0;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }}>
        <Appbar.BackAction onPress={handleBack} accessibilityLabel="Back" disabled={session.status === 'saving'} />
        <Appbar.Content title="Review pages" />
      </Appbar.Header>
      {busy ? <ProgressBar indeterminate color={theme.colors.primary} /> : null}

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.headerBlock}>
          <Text variant="titleMedium">
            {`${session.pages.length} page${session.pages.length === 1 ? '' : 's'}`}
          </Text>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            Reorder, rotate or remove pages before saving.
          </Text>
        </View>

        <TextInput
          mode="outlined"
          label="Document name"
          placeholder="e.g. Receipt — December"
          value={session.name}
          onChangeText={(v) => {
            nameTouchedRef.current = true;
            scanSessionActions.setName(v);
          }}
          maxLength={80}
          error={!nameValid}
          disabled={session.status === 'saving'}
          accessibilityLabel="Document name"
          style={styles.nameField}
          returnKeyType="done"
          blurOnSubmit
        />
        {!nameValid ? (
          <Text variant="bodySmall" style={[styles.nameHint, { color: theme.colors.error }]}>
            Enter a name for this document.
          </Text>
        ) : null}

        <FlatList
          data={session.pages}
          keyExtractor={(p) => p.id}
          initialNumToRender={8}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons name="file-outline" size={48} color={theme.colors.onSurfaceVariant} />
              <Text variant="titleMedium">No pages yet</Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                Add a page to create a PDF.
              </Text>
            </View>
          }
          ListFooterComponent={
            <View style={styles.footerExtra}>
              <View style={styles.addRow}>
                <Button
                  mode="outlined"
                  icon="plus"
                  onPress={appendFromScanner}
                  disabled={busy}
                  contentStyle={styles.rowButtonContent}
                  style={styles.rowButton}>
                  Add pages
                </Button>
                <Button
                  mode="outlined"
                  icon="image-multiple"
                  onPress={appendFromGallery}
                  disabled={busy}
                  contentStyle={styles.rowButtonContent}
                  style={styles.rowButton}>
                  Import images
                </Button>
              </View>
              <Text variant="bodySmall" style={[styles.importHint, { color: theme.colors.onSurfaceVariant }]}>
                Imported photos are used as-is, without edge detection.
              </Text>
              <PdfOptions
                quality={session.quality}
                pageSize={session.pageSize}
                disabled={busy}
                onQualityChange={scanSessionActions.setQuality}
                onPageSizeChange={scanSessionActions.setPageSize}
              />
            </View>
          }
          renderItem={({ item, index }) => (
            <PageCard
              page={item}
              index={index}
              count={session.pages.length}
              busy={busy}
              onMove={scanSessionActions.movePage}
              onRotate={scanSessionActions.rotatePage}
              onCrop={scanSessionActions.cycleCropPage}
              onFilter={scanSessionActions.cycleFilterPage}
              onRetake={onRetake}
              onDelete={onDelete}
            />
          )}
        />

        {session.announcement ? (
          <Text accessibilityLiveRegion="polite" style={styles.liveRegion}>
            {session.announcement}
          </Text>
        ) : null}

        <Surface
          elevation={3}
          style={[
            styles.saveBar,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.outlineVariant,
              paddingBottom: spacing.md + insets.bottom,
            },
          ]}>
          <Text
            variant="bodySmall"
            style={[styles.statusLine, { color: theme.colors.onSurfaceVariant }]}
            accessibilityLiveRegion={error ? 'assertive' : 'polite'}>
            {error ?? session.progressLabel ?? (!nameValid ? 'Enter a name to save.' : '')}
          </Text>
          <Button
            mode="contained"
            icon="content-save"
            onPress={onSave}
            disabled={busy || session.pages.length === 0 || !nameValid}
            loading={session.status === 'saving'}
            contentStyle={styles.saveContent}
            accessibilityLabel={session.status === 'saving' ? `Saving PDF, ${session.progressLabel ?? ''}` : 'Save PDF'}>
            {error ? 'Try again' : 'Save PDF'}
          </Button>
          {session.status === 'ocr' ? (
            <View style={styles.ocrRow}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Reading text…
              </Text>
            </View>
          ) : null}
        </Surface>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog visible={discardOpen} onDismiss={() => setDiscardOpen(false)}>
          <Dialog.Title>Discard this scan?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">Your pages have not been saved yet. Discarding will lose them.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDiscardOpen(false)}>Keep editing</Button>
            <Button
              textColor={theme.colors.error}
              onPress={() => {
                setDiscardOpen(false);
                setSetting('scan_draft_v1', '').catch(() => undefined);
                scanSessionActions.clear();
                router.back();
              }}>
              Discard
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar
        visible={undoPage !== null}
        onDismiss={() => setUndoPage(null)}
        duration={6000}
        action={{
          label: 'Undo',
          onPress: () => {
            if (undoPage) {
              scanSessionActions.insertPageAt(undoPage.index, undoPage.page);
              setUndoPage(null);
            }
          },
        }}>
        Page deleted
      </Snackbar>
      <Snackbar visible={error !== null} onDismiss={() => setError(null)} duration={6000}>
        {error}
      </Snackbar>

      {/* Hidden live region for screen-reader announcements */}
      <Text accessibilityLiveRegion="polite" style={styles.srOnly}>
        {session.announcement}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  headerBlock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.xxs,
  },
  nameField: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  nameHint: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.xs,
  },
  listContent: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
  emptyBox: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.huge,
  },
  footerExtra: {
    gap: spacing.sm,
  },
  addRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowButton: {
    flex: 1,
  },
  rowButtonContent: {
    height: 52,
  },
  importHint: {
    marginBottom: spacing.xs,
  },
  saveBar: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  statusLine: {
    minHeight: 18,
    textAlign: 'center',
  },
  saveContent: {
    height: 56,
  },
  ocrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  liveRegion: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  srOnly: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  _radiusUnused: {
    borderRadius: radius.md,
  },
});
