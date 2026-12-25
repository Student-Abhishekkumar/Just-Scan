import { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text } from 'react-native-paper';

import { resolveScanPdf } from '@/services/pdf';
import {
  ScannerUnavailableError,
  scanDocument,
  type ScanOutcome,
} from '@/services/scanner';
import { sharePdf } from '@/services/share';

/**
 * Milestone 1 screen: scan pages -> create one PDF -> share it.
 * Saving, document list, viewer, rename/delete live in later
 * milestones (see prd.md). Page images and the PDF are in the
 * app cache for now; Milestone 2 copies them to permanent storage.
 */
export default function HomeScreen() {
  const [scan, setScan] = useState<ScanOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pages = scan?.pages ?? [];

  const onScan = async () => {
    setBusy(true);
    setError(null);
    try {
      const outcome = await scanDocument();
      // null = user cancelled in the scanner: back to list, no error.
      // Unavailable scanner: throws ScannerUnavailableError (handled below).
      if (outcome) {
        setScan(outcome);
      }
    } catch (e) {
      setError(
        e instanceof ScannerUnavailableError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Scanning failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const onCreatePdfAndShare = async () => {
    if (!scan) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Unedited scan: scanner's own PDF when present, else rebuild.
      const pdfUri = await resolveScanPdf(scan.pages, scan.scannerPdfUri);
      await sharePdf(pdfUri, 'Share PDF');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create or share the PDF.');
    } finally {
      setBusy(false);
    }
  };

  const onClear = () => {
    setScan(null);
    setError(null);
  };

  return (
    <View style={styles.container}>
      <Text variant="titleLarge">Scan a document</Text>
      <Text variant="bodyMedium" style={styles.hint}>
        {pages.length === 0
          ? 'Tap Scan to capture one or more pages.'
          : `${pages.length} page${pages.length > 1 ? 's' : ''} captured.` +
            (scan?.scannerPdfUri ? ' PDF ready from scanner.' : '')}
      </Text>

      {pages.length > 0 ? (
        <ScrollView horizontal style={styles.thumbnails} contentContainerStyle={styles.thumbnailsContent}>
          {pages.map((uri, index) => (
            <View key={uri} style={styles.thumbWrap}>
              <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
              <Text variant="labelSmall">{`Page ${index + 1}`}</Text>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <Button
        mode="contained"
        icon="camera"
        onPress={onScan}
        loading={busy}
        disabled={busy}>
        Scan document
      </Button>

      <Button
        mode="outlined"
        icon="file-pdf-box"
        onPress={onCreatePdfAndShare}
        disabled={busy || pages.length === 0}
        style={styles.secondButton}>
        Share PDF
      </Button>

      {pages.length > 0 ? (
        <Button mode="text" onPress={onClear} disabled={busy}>
          Clear pages
        </Button>
      ) : null}

      <Snackbar visible={error !== null} onDismiss={() => setError(null)} duration={6000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  hint: {
    opacity: 0.7,
  },
  thumbnails: {
    maxHeight: 180,
  },
  thumbnailsContent: {
    gap: 12,
    paddingVertical: 4,
  },
  thumbWrap: {
    alignItems: 'center',
    gap: 4,
  },
  thumb: {
    width: 110,
    height: 140,
    borderRadius: 8,
    backgroundColor: '#eee',
  },
  secondButton: {
    marginTop: 4,
  },
});
