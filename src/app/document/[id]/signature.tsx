import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Appbar, Button, SegmentedButtons, Snackbar, Text } from 'react-native-paper';
import { EncodingType, File, Paths } from 'expo-file-system';
import SignatureCanvas, { type SignatureViewRef } from 'react-native-signature-canvas';

import { getDocument, replaceDocumentPdf } from '@/services/documents';
import { stampPngOnPdf, type StampPlacement } from '@/services/pdfTools';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme/paperTheme';

export default function SignatureScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; page: string }>();
  const docId = params.id;
  const currentPage = Number.parseInt(params.page ?? '1', 10) || 1;

  const canvasRef = useRef<SignatureViewRef | null>(null);
  const applyRef = useRef(false);
  const [placement, setPlacement] = useState<StampPlacement>('bottom-right');
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applySignature = async (dataUrl: string) => {
    if (!docId) return;
    setBusy(true);
    setError(null);
    try {
      const detail = await getDocument(docId);
      if (!detail?.pdfExists) throw new Error('This document’s PDF is missing.');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const png = new File(Paths.cache, `signature-${Date.now()}.png`);
      await png.write(base64, { encoding: EncodingType.Base64 });
      const stamped = await stampPngOnPdf(detail.pdfUri, png.uri, {
        placement,
        pages: scope === 'current' ? [currentPage] : [],
      });
      await replaceDocumentPdf(docId, stamped);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the signature.');
    } finally {
      setBusy(false);
      applyRef.current = false;
    }
  };

  const onSave = () => {
    applyRef.current = true;
    canvasRef.current?.readSignature();
  };

  return (
    <View style={styles.root}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Back" />
        <Appbar.Content title="Add signature" />
      </Appbar.Header>

      <View style={styles.body}>
        <Text variant="bodySmall" style={styles.hint}>
          This stamps a picture of your signature on the PDF. It is not a cryptographic digital signature.
        </Text>
        <SignatureCanvas
          ref={canvasRef}
          onOK={(dataUrl: string) => {
            if (applyRef.current) {
              applySignature(dataUrl);
            }
          }}
          onEmpty={() => {
            if (applyRef.current) {
              setError('Draw your signature first.');
              applyRef.current = false;
            }
          }}
          onError={() => setError('Signature capture failed. Try again.')}
          descriptionText="Sign here"
          clearText="Clear"
          confirmText="Save"
          penColor="#1C2B26"
          backgroundColor="#FFFFFF"
          style={styles.canvas}
        />

        <Text variant="titleSmall">Placement</Text>
        <SegmentedButtons
          value={placement}
          onValueChange={(v) => setPlacement(v as StampPlacement)}
          buttons={[
            { value: 'bottom-left', label: 'Bottom left' },
            { value: 'center', label: 'Center' },
            { value: 'bottom-right', label: 'Bottom right' },
          ]}
        />
        <Text variant="titleSmall">Pages</Text>
        <SegmentedButtons
          value={scope}
          onValueChange={(v) => setScope(v as 'current' | 'all')}
          buttons={[
            { value: 'current', label: `Page ${currentPage}` },
            { value: 'all', label: 'All pages' },
          ]}
        />
      </View>

      <View style={[styles.footer, { paddingBottom: spacing.lg + insets.bottom }]}>
        <Button mode="outlined" onPress={() => canvasRef.current?.clearSignature()} disabled={busy}>
          Clear
        </Button>
        <Button mode="contained" icon="pen-plus" onPress={onSave} loading={busy} disabled={busy} style={styles.saveBtn}>
          Add signature
        </Button>
      </View>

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
  body: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  hint: {
    opacity: 0.75,
  },
  canvas: {
    flex: 1,
    borderColor: '#7A8880',
    borderWidth: 1,
    borderRadius: 12,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  saveBtn: {
    flex: 1,
  },
});
