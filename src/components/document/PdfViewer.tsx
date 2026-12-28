import Pdf from 'react-native-pdf';

/**
 * The only importer of react-native-pdf. Wraps the native viewer
 * so the rest of the app never touches the native component.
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

export function PdfViewer({ pdfUri, password, pdfRef, retryKey, onLoadComplete, onPageChanged, onError }: Props) {
  return (
    <Pdf
      ref={pdfRef as never}
      key={retryKey}
      source={{ uri: pdfUri, cache: true }}
      password={password || undefined}
      style={{ flex: 1, width: '100%', backgroundColor: '#212121' }}
      horizontal={false}
      enablePaging={false}
      spacing={12}
      fitPolicy={0}
      minScale={0.5}
      maxScale={3.0}
      enableAntialiasing
      onLoadComplete={(numberOfPages) => onLoadComplete(numberOfPages)}
      onPageChanged={(page, numberOfPages) => onPageChanged(page, numberOfPages)}
      onError={() => onError()}
    />
  );
}
