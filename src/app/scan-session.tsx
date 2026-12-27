import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageCard } from '@/components/PageCard';
import { PdfOptions } from '@/components/PdfOptions';
import {
  AppButton,
  AppDialog,
  AppHeader,
  AppProgressBar,
  AppSpinner,
  AppText,
  AppTextField,
  DialogActions,
  useAppToast,
} from '@/components/ui';
import { saveDocument } from '@/services/documents';
import { pickGalleryImages } from '@/services/gallery';
import { makeThumbnail } from '@/services/images';
import { recognizePage } from '@/services/ocr';
import { resolveScanPdf } from '@/services/pdf';
import { scanDocument, ScannerUnavailableError } from '@/services/scanner';
import { suggestNameFromText } from '@/services/suggestedName';
import {
  newSessionPage,
  scanSessionActions,
  useScanSession,
  type SessionPage,
} from '@/state/scanSession';
import { spacing } from '@/theme/paperTheme';

export default function ScanSessionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const showToast = useAppToast();
  const session = useScanSession();
  const [error, setError] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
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
        e instanceof ScannerUnavailableError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Scanning failed.',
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
      showToast('Page deleted', {
        actionLabel: 'Undo',
        duration: 6000,
        onActionPress: () => {
          scanSessionActions.insertPageAt(index, removed);
        },
      });
    }
  };

  const onSave = async () => {
    if (savingRef.current) return;
    if (session.pages.length === 0 || session.name.trim().length === 0) return;
    savingRef.current = true;
    scanSessionActions.setStatus('saving', 'Creating PDF…');
    setError(null);
    try {
      const pdfUri = await resolveScanPdf(session.pages.map((p) => p.uri), session.scannerPdfUri, {
        quality: session.quality,
        pageSize: session.pageSize,
        rotations: session.pages.map((p) => p.rotation),
        edited: session.edited,
        onProgress: (current, total) =>
          scanSessionActions.setProgress(`Creating PDF — page ${current} of ${total}`),
      });
      scanSessionActions.setProgress('Saving…');
      const id = await saveDocument({
        name: session.name,
        pages: session.pages.map((p) => ({ uri: p.uri, rotation: p.rotation, ocrText: p.ocrText })),
        pdfUri,
        quality: session.quality,
        pageSize: session.pageSize,
      });
      scanSessionActions.clear();
      savingRef.current = false;
      router.replace(`/document/${id}`);
    } catch (e) {
      savingRef.current = false;
      scanSessionActions.setStatus('editing');
      setError(e instanceof Error ? e.message : 'Could not save this document.');
      showToast(e instanceof Error ? e.message : 'Could not save this document.');
    }
  };

  const nameValid = session.name.trim().length > 0;

  return (
    <View style={styles.root} className="bg-background">
      <AppHeader title="Review pages" onBack={handleBack} backDisabled={session.status === 'saving'} />
      {busy ? <AppProgressBar /> : null}

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.headerBlock}>
          <AppText variant="titleMedium">
            {`${session.pages.length} page${session.pages.length === 1 ? '' : 's'}`}
          </AppText>
          <AppText variant="bodySmall" muted>
            Reorder, rotate or remove pages before saving.
          </AppText>
        </View>

        <View style={styles.nameField}>
          <AppTextField
            label="Document name"
            value={session.name}
            onChangeText={(v) => {
              nameTouchedRef.current = true;
              scanSessionActions.setName(v);
            }}
            placeholder="e.g. Receipt — December"
            maxLength={80}
            disabled={session.status === 'saving'}
            errorText={nameValid ? null : 'Enter a name for this document.'}
            accessibilityLabel="Document name"
          />
        </View>

        <FlatList
          data={session.pages}
          keyExtractor={(p) => p.id}
          initialNumToRender={8}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons name="file-outline" size={48} color="#46554F" />
              <AppText variant="titleMedium">No pages yet</AppText>
              <AppText variant="bodyMedium" muted>
                Add a page to create a PDF.
              </AppText>
            </View>
          }
          ListFooterComponent={
            <View style={styles.footerExtra}>
              <View style={styles.addRow}>
                <View style={styles.rowButton}>
                  <AppButton variant="outlined" icon="plus" onPress={appendFromScanner} disabled={busy}>
                    Add pages
                  </AppButton>
                </View>
                <View style={styles.rowButton}>
                  <AppButton variant="outlined" icon="image-multiple" onPress={appendFromGallery} disabled={busy}>
                    Import images
                  </AppButton>
                </View>
              </View>
              <AppText variant="bodySmall" muted>
                Imported photos are used as-is, without edge detection.
              </AppText>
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
              onRetake={onRetake}
              onDelete={onDelete}
            />
          )}
        />

        <View style={[styles.saveBar, { paddingBottom: spacing.md + insets.bottom }]} className="border-border bg-surface">
          <AppText variant="bodySmall" muted style={styles.statusLine} accessibilityLiveRegion={error ? 'assertive' : 'polite'}>
            {error ?? session.progressLabel ?? (!nameValid ? 'Enter a name to save.' : '')}
          </AppText>
          <AppButton
            variant="contained"
            icon="content-save"
            onPress={onSave}
            disabled={busy || session.pages.length === 0 || !nameValid}
            loading={session.status === 'saving'}
            accessibilityLabel={session.status === 'saving' ? `Saving PDF, ${session.progressLabel ?? ''}` : 'Save PDF'}
            className="w-full">
            {error ? 'Try again' : 'Save PDF'}
          </AppButton>
          {session.status === 'ocr' ? (
            <View style={styles.ocrRow}>
              <AppSpinner size="small" />
              <AppText variant="bodySmall" muted>
                Reading text…
              </AppText>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <AppDialog
        visible={discardOpen}
        title="Discard this scan?"
        description="Your pages have not been saved yet. Discarding will lose them."
        onDismiss={() => setDiscardOpen(false)}>
        <DialogActions>
          <AppButton variant="text" onPress={() => setDiscardOpen(false)}>
            Keep editing
          </AppButton>
          <AppButton
            variant="text"
            onPress={() => {
              setDiscardOpen(false);
              scanSessionActions.clear();
              router.back();
            }}>
            Discard
          </AppButton>
        </DialogActions>
      </AppDialog>

      <AppText accessibilityLiveRegion="polite" style={styles.srOnly}>
        {session.announcement}
      </AppText>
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
  ocrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  srOnly: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
});
