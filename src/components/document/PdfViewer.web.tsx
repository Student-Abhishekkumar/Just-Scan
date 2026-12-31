import { View } from 'react-native';
import { Text } from '@/components/ui-app';

/**
 * Web stub: react-native-pdf is native-only (Android/iOS) and its
 * codegen import breaks Expo Router's web/server bundling.
 * Metro resolves this file instead of PdfViewer.tsx on web.
 * Just Scan targets Android first; the viewer is Android/iOS only.
 */
interface Props {
  pdfUri: string;
  password?: string;
  pdfRef?: React.RefObject<{ setPage?: (page: number) => void } | null>;
  retryKey: number;
  onLoadComplete: (numberOfPages: number) => void;
  onPageChanged: (page: number, numberOfPages: number) => void;
  onError: () => void;
}

export function PdfViewer(_props: Props) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#212121' }}>
      <Text style={{ color: '#FFFFFF' }}>PDF preview is not available on web.</Text>
    </View>
  );
}
