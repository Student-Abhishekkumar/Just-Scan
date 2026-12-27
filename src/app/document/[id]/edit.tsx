import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';

import { PageCard } from '@/components/PageCard';
import { PdfOptions } from '@/components/PdfOptions';
import {
  AppButton,
  AppHeader,
  AppProgressBar,
  AppSpinner,
  AppText,
  useAppToast,
} from '@/components/ui';
import { getDocument, updateDocumentPages } from '@/services/documents';
import { pickGalleryImages } from '@/services/gallery';
import { makeThumbnail, type PageSize, type PdfQuality } from '@/services/images';
import { recognizePage } from '@/services/ocr';
import { createPdfFromImages } from '@/services/pdf';
import { scanDocument, ScannerUnavailableError } from '@/services/scanner';
import type { SessionPage } from '@/state/scanSession';
import { spacing } from '@/theme/paperTheme';

type Status = 'loading' | 'editing' | 'adding' | 'importing' | 'retaking' | 'saving' | 'ocr';

export default function EditDocumentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const showToast = useAppToast();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [name, setName] = useState('');
  const [pages, setPages] = useState<SessionPage[]>([]);
  const [quality, setQuality] = useState<PdfQuality>('original');
  const [pageSize, setPageSize] = useState<PageSize>('a4');
  const [status, setStatus] = useState<Status>('loading');
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const savingRef = useRef(false);
  const ocrRunningRef = useRef(false);

  const busy = status !== 'editing';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const detail = id ? await getDocument(id) : null;
        if (!detail) {
          if (!cancelled) setError('Document not found.');
          return;
        }
        if (cancelled) return;
        setName(detail.name);
        setQuality(detail.quality);
        setPageSize(detail.pageSize);
        setPages(
          detail.pages.map((p) => ({
            id: Crypto.randomUUID(),
            uri: p.uri,
            thumbUri: p.thumbUri,
            rotation: p.rotation,
            ocrText: p.ocrText,
          })),
        );
        setStatus('editing');
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load this document.');
          setStatus('editing');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // OCR for newly added/retaken pages only.
  useEffect(() => {
    if (ocrRunningRef.current || status === 'loading' || status === 'saving') return;
    const pending = pages.filter((p) => !p.ocrText);
    if (pending.length === 0) return;
    ocrRunningRef.current = true;
    Promise.resolve().then(async () => {
      setStatus('ocr');
      setProgress('Reading text…');
      try {
        for (const page of pending) {
          try {
            const result = await recognizePage(page.uri);
            setPages((prev) =>
              prev.map((p) => (p.id === page.id ? { ...p, ocrText: result.combinedText } : p)),
            );
          } catch {}
        }
      } finally {
        ocrRunningRef.current = false;
        setProgress(null);
        setStatus('editing');
      }
    });
  }, [pages, status]);

  const movePage = useCallback((pageId: string, dir: -1 | 1) => {
    setPages((prev) => {
      const index = prev.findIndex((p) => p.id === pageId);
      const target = index + dir;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      setAnnouncement(`Page moved to position ${target + 1} of ${next.length}`);
      return next;
    });
  }, []);

  const rotatePage = useCallback((pageId: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    );
  }, []);

  const deletePage = useCallback(
    (pageId: string) => {
      const index = pages.findIndex((p) => p.id === pageId);
      const removed = pages[index];
      if (!removed) return;
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      setAnnouncement(`Page ${index + 1} deleted`);
      showToast('Page deleted', {
        actionLabel: 'Undo',
        duration: 6000,
        onActionPress: () => {
          setPages((prev) => {
            const next = [...prev];
            next.splice(Math.min(index, next.length), 0, removed);
            return next;
          });
        },
      });
    },
    [pages, showToast],
  );

  const appendPages = useCallback(async (uris: string[]) => {
    const added: SessionPage[] = [];
    for (const uri of uris) {
      const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
      added.push({ id: Crypto.randomUUID(), uri, thumbUri: thumb.uri, rotation: 0, ocrText: '' });
    }
    setPages((prev) => [...prev, ...added]);
    setAnnouncement(`${added.length} pages added`);
  }, []);

  const onAddFromScanner = async () => {
    setStatus('adding');
    try {
      const outcome = await scanDocument();
      if (outcome) await appendPages(outcome.pages);
    } catch (e) {
      setError(e instanceof ScannerUnavailableError ? e.message : 'Scanning failed.');
    } finally {
      setStatus('editing');
    }
  };

  const onImport = async () => {
    setStatus('importing');
    try {
      const uris = await pickGalleryImages();
      if (uris) await appendPages(uris);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import images.');
    } finally {
      setStatus('editing');
    }
  };

  const onRetake = async (pageId: string) => {
    setStatus('retaking');
    try {
      const outcome = await scanDocument();
      if (!outcome || outcome.pages.length === 0) return;
      const uri = outcome.pages[0];
      const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
      setPages((prev) =>
        prev.map((p) => (p.id === pageId ? { ...p, uri, thumbUri: thumb.uri, rotation: 0, ocrText: '' } : p)),
      );
    } catch (e) {
      setError(e instanceof ScannerUnavailableError ? e.message : 'Retake failed.');
    } finally {
      setStatus('editing');
    }
  };

  const onSave = async () => {
    if (savingRef.current || !id || pages.length === 0) return;
    savingRef.current = true;
    setStatus('saving');
    setProgress('Creating PDF…');
    setError(null);
    try {
      const pdfUri = await createPdfFromImages(pages.map((p) => p.uri), {
        quality,
        pageSize,
        rotations: pages.map((p) => p.rotation),
        onProgress: (current, total) => setProgress(`Creating PDF — page ${current} of ${total}`),
      });
      setProgress('Saving…');
      await updateDocumentPages(
        id,
        pages.map((p) => ({ uri: p.uri, rotation: p.rotation, ocrText: p.ocrText })),
        pdfUri,
        quality,
        pageSize,
      );
      savingRef.current = false;
      router.back();
    } catch (e) {
      savingRef.current = false;
      setStatus('editing');
      setProgress(null);
      const msg = e instanceof Error ? e.message : 'Could not save changes.';
      setError(msg);
      showToast(msg);
    }
  };

  if (status === 'loading') {
    return (
      <View style={styles.center} className="bg-background">
        <AppSpinner size="large" />
        <AppText variant="bodyMedium" muted>
          Loading pages…
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.root} className="bg-background">
      <AppHeader
        title="Edit pages"
        subtitle={name}
        onBack={() => router.back()}
        backDisabled={status === 'saving'}
      />
      {busy ? <AppProgressBar /> : null}

      <FlatList
        data={pages}
        keyExtractor={(p) => p.id}
        initialNumToRender={8}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <AppText variant="bodySmall" muted style={styles.hint}>
            Reorder, rotate or remove pages, then rebuild the PDF.
          </AppText>
        }
        ListFooterComponent={
          <View style={styles.footerExtra}>
            <View style={styles.addRow}>
              <View style={styles.rowButton}>
                <AppButton variant="outlined" icon="plus" onPress={onAddFromScanner} disabled={busy}>
                  Add pages
                </AppButton>
              </View>
              <View style={styles.rowButton}>
                <AppButton variant="outlined" icon="image-multiple" onPress={onImport} disabled={busy}>
                  Import images
                </AppButton>
              </View>
            </View>
            <AppText variant="bodySmall" muted>
              Imported photos are used as-is, without edge detection.
            </AppText>
            <PdfOptions
              quality={quality}
              pageSize={pageSize}
              disabled={busy}
              onQualityChange={setQuality}
              onPageSizeChange={setPageSize}
            />
          </View>
        }
        renderItem={({ item, index }) => (
          <PageCard
            page={item}
            index={index}
            count={pages.length}
            busy={busy}
            onMove={movePage}
            onRotate={rotatePage}
            onRetake={onRetake}
            onDelete={deletePage}
          />
        )}
      />

      <AppText accessibilityLiveRegion="polite" style={styles.srOnly}>
        {announcement}
      </AppText>

      <View
        style={[styles.saveBar, { paddingBottom: spacing.md + insets.bottom }]}
        className="border-border bg-surface">
        <AppText
          variant="bodySmall"
          muted={!error}
          style={[styles.statusLine, error ? { color: '#B3261E' } : undefined]}
          accessibilityLiveRegion={error ? 'assertive' : 'polite'}>
          {error ?? progress ?? ''}
        </AppText>
        <AppButton
          variant="contained"
          icon="content-save"
          onPress={onSave}
          disabled={busy || pages.length === 0}
          loading={status === 'saving'}
          accessibilityLabel="Rebuild PDF"
          className="w-full">
          {error ? 'Try again' : 'Rebuild PDF'}
        </AppButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  listContent: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
  hint: {
    marginBottom: spacing.md,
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
  srOnly: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
});
