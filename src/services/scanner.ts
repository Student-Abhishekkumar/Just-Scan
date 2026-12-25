import { CameraView } from 'expo-camera';

/**
 * The only place that talks to the native document scanner.
 *
 * Uses Expo SDK 58's built-in system scanner:
 * - Android: Google ML Kit Document Scanner (via Google Play Services)
 * - iOS:     Apple VisionKit document camera
 *
 * Cancel vs. unavailable are kept separate:
 * - Unavailable  -> `CameraView.isDocumentScannerAvailable` is false
 *   before scanning (e.g. no Google Play Services on Android), or the
 *   scanner returns null while unavailable. Callers get a thrown
 *   `ScannerUnavailableError` and can show a clear message.
 * - Cancelled    -> scanner was available and the user backed out.
 *   `scanDocument()` returns `null`. Not an error.
 *
 * `requestPdf: true` asks the scanner to also produce a multi-page
 * PDF (`scannerPdfUri`). Unedited scans use that PDF directly
 * (see services/pdf.ts); the page images are still returned so
 * Milestone 2 can save them and Milestone 5 can edit/rebuild.
 *
 * NOTE (Milestone 1): `expo-camera` exposes only `requestPdf` and
 * (iOS-only) JPEG `quality`. Scanner mode, manual filters, page
 * limit and gallery import are controlled by the ML Kit /
 * VisionKit UI, not by options here. See README.md test step 2.
 */

export class ScannerUnavailableError extends Error {
  constructor() {
    super(
      'Document scanner is not available on this device ' +
        '(on Android it needs Google Play Services).',
    );
    this.name = 'ScannerUnavailableError';
  }
}

export interface ScanOutcome {
  /** Ordered page image URIs, in the app cache directory. */
  pages: string[];
  /** PDF produced by the scanner itself, or null if none was produced. */
  scannerPdfUri: string | null;
}

/** True when the system document scanner can be presented on this device. */
export function isScannerAvailable(): boolean {
  return CameraView.isDocumentScannerAvailable;
}

/**
 * Opens the system scanner.
 * Returns the outcome, or `null` when the user cancels.
 * Throws `ScannerUnavailableError` when the scanner is unavailable.
 */
export async function scanDocument(): Promise<ScanOutcome | null> {
  if (!isScannerAvailable()) {
    throw new ScannerUnavailableError();
  }

  const result = await CameraView.scanDocumentAsync({ requestPdf: true });

  if (!result || result.pages.length === 0) {
    // scanDocumentAsync returns null both for "user cancelled" and
    // "scanner unavailable"; re-check availability to tell them apart.
    if (!isScannerAvailable()) {
      throw new ScannerUnavailableError();
    }
    return null;
  }

  return {
    pages: result.pages,
    scannerPdfUri: result.pdfUri ?? null,
  };
}
