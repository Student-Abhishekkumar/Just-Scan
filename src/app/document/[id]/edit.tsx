import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Appbar,
  Button,
  ProgressBar,
  Snackbar,
  Surface,
  Text,
  useTheme,
} from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageCard } from '@/components/PageCard';
import { PdfOptions } from '@/components/PdfOptions';
import { getDocument, updateDocumentPages } from '@/services/documents';
import { pickGalleryImages } from '@/services/gallery';
import { makeThumbnail, type PageSize, type PdfQuality } from '@/services/images';
import { recognizePage } from '@/services/ocr';
import { createPdfFromImages } from '@/services/pdf';
import { scanDocument, ScannerUnavailableError } from '@/services/scanner';
import { nextCrop, nextFilter, type SessionPage } from '@/state/scanSession';
import * as Crypto from 'expo-crypto';
import { spacing } from '@/theme/paperTheme';

type Status = 'loading' | 'editing' | 'adding' | 'importing' | 'retaking' | 'saving' | 'ocr';

export default function EditDocumentScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [name, setName] = useState('');
  const [pages, setPages] = useState<SessionPage[]>([]);
  const [quality, setQuality] = useState<PdfQuality>('original');
  const [pageSize, setPageSize] = useState<PageSize>('a4');
  const [status, setStatus] = useState<Status>('loading');
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [undoPage, setUndoPage] = useState<{ page: SessionPage; index: number } | null>(null);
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
            cropPercent: p.cropPercent,
            filter: p.filter,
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

  const cycleFilter = useCallback((pageId: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, filter: nextFilter(p.filter) } : p)),
    );
  }, []);

  const cycleCrop = useCallback((pageId: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, cropPercent: nextCrop(p.cropPercent) } : p)),
    );
  }, []);

  const deletePage = useCallback(
    (pageId: string) => {
      const index = pages.findIndex((p) => p.id === pageId);
      const removed = pages[index];
      if (!removed) return;
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      setUndoPage({ page: removed, index });
      setAnnouncement(`Page ${index + 1} deleted`);
    },
    [pages],
  );

  const appendPages = useCallback(async (uris: string[]) => {
    const added: SessionPage[] = [];
    for (const uri of uris) {
      const thumb = await makeThumbnail(uri).catch(() => ({ uri }));
      added.push({
        id: Crypto.randomUUID(),
        uri,
        thumbUri: thumb.uri,
        rotation: 0,
        ocrText: '',
        cropPercent: 0,
        filter: 'none' as const,
      });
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
        prev.map((p) =>
          p.id === pageId
            ? { ...p, uri, thumbUri: thumb.uri, rotation: 0, ocrText: '', cropPercent: 0, filter: 'none' as const }
            : p,
        ),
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
      const pdfUri = await createPdfFromImages(
        pages.map((p) => p.uri),
        {
          quality,
          pageSize,
          rotations: pages.map((p) => p.rotation),
          cropPercents: pages.map((p) => p.cropPercent),
          filters: pages.map((p) => p.filter),
          onProgress: (current, total) => setProgress(`Creating PDF — page ${current} of ${total}`),
        },
      );
      setProgress('Saving…');
      await updateDocumentPages(
        id,
        pages.map((p) => ({
          uri: p.uri,
          rotation: p.rotation,
          ocrText: p.ocrText,
          cropPercent: p.cropPercent,
          filter: p.filter,
        })),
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
      setError(e instanceof Error ? e.message : 'Could not save changes.');
    }
  };

  if (status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Loading pages…
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }}>
        <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Back" disabled={status === 'saving'} />
        <Appbar.Content title="Edit pages" subtitle={name} />
      </Appbar.Header>
      {busy ? <ProgressBar indeterminate color={theme.colors.primary} /> : null}

      <FlatList
        data={pages}
        keyExtractor={(p) => p.id}
        initialNumToRender={8}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <Text variant="bodySmall" style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
            Reorder, rotate or remove pages, then rebuild the PDF.
          </Text>
        }
        ListFooterComponent={
          <View style={styles.footerExtra}>
            <View style={styles.addRow}>
              <Button mode="outlined" icon="plus" onPress={onAddFromScanner} disabled={busy} contentStyle={styles.rowButtonContent} style={styles.rowButton}>
                Add pages
              </Button>
              <Button mode="outlined" icon="image-multiple" onPress={onImport} disabled={busy} contentStyle={styles.rowButtonContent} style={styles.rowButton}>
                Import images
              </Button>
            </View>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Imported photos are used as-is, without edge detection.
            </Text>
            <PdfOptions quality={quality} pageSize={pageSize} disabled={busy} onQualityChange={setQuality} onPageSizeChange={setPageSize} />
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
            onCrop={cycleCrop}
            onFilter={cycleFilter}
            onRetake={onRetake}
            onDelete={deletePage}
          />
        )}
      />

      <Text accessibilityLiveRegion="polite" style={styles.srOnly}>
        {announcement}
      </Text>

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
          style={[styles.statusLine, { color: error ? theme.colors.error : theme.colors.onSurfaceVariant }]}
          accessibilityLiveRegion={error ? 'assertive' : 'polite'}>
          {error ?? progress ?? ''}
        </Text>
        <Button
          mode="contained"
          icon="content-save"
          onPress={onSave}
          disabled={busy || pages.length === 0}
          loading={status === 'saving'}
          contentStyle={styles.saveContent}
          accessibilityLabel="Rebuild PDF">
          {error ? 'Try again' : 'Rebuild PDF'}
        </Button>
      </Surface>

      <Snackbar
        visible={undoPage !== null}
        onDismiss={() => setUndoPage(null)}
        duration={6000}
        action={{
          label: 'Undo',
          onPress: () => {
            if (undoPage) {
              setPages((prev) => {
                const next = [...prev];
                next.splice(Math.min(undoPage.index, next.length), 0, undoPage.page);
                return next;
              });
              setUndoPage(null);
            }
          },
        }}>
        Page deleted
      </Snackbar>
      <Snackbar visible={error !== null} onDismiss={() => setError(null)} duration={6000}>
        {error}
      </Snackbar>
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
  rowButtonContent: {
    height: 52,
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
  srOnly: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
});
