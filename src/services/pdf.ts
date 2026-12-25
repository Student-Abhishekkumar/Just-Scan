import { File } from 'expo-file-system';
import * as Print from 'expo-print';

/**
 * The only place that decides where a scan's PDF comes from
 * (Milestone 1).
 *
 * - Unedited scans: use the scanner's own PDF (`requestPdf: true`
 *   in services/scanner.ts) when it produced one — built by
 *   ML Kit / VisionKit from the captured pages, in order.
 * - Otherwise (no scanner PDF, and later: edited/rebuilt scans in
 *   Milestone 5): build the PDF here from the page images with
 *   `expo-print`, one image per A4 page, in order.
 *
 * Page images are inlined as base64 because expo-print renders
 * HTML and does not reliably load local file URLs (iOS).
 * File reads use the new expo-file-system API (`new File(uri)`)
 * from SDK 58 — not `expo-file-system/legacy`.
 *
 * Known limits of the expo-print rebuild path, to revisit in
 * Milestone 5 (page editor / quality / page size): a single page
 * size per PDF, `object-fit: contain` letter-boxing, and base64
 * HTML memory cost on many-page scans. If the 20-page
 * budget-phone test fails, replace the rebuild path inside this
 * file only (screens do not call expo-print directly).
 */

// A4 at 72 DPI (points): 595 x 842. Letter would be 612 x 792.
const A4_WIDTH = 595;
const A4_HEIGHT = 842;

function buildHtml(pagesBase64: string[]): string {
  const sections = pagesBase64
    .map(
      (base64) =>
        `<section class="page"><img src="data:image/jpeg;base64,${base64}" /></section>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      @page { size: ${A4_WIDTH}px ${A4_HEIGHT}px; margin: 0; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { background: #ffffff; }
      .page {
        width: ${A4_WIDTH}px;
        height: ${A4_HEIGHT}px;
        overflow: hidden;
        background: #ffffff;
      }
      .page:not(:last-child) { page-break-after: always; }
      img { width: 100%; height: 100%; object-fit: contain; display: block; }
    </style>
  </head>
  <body>${sections}</body>
</html>`;
}

/**
 * Builds a PDF from ordered page image URIs.
 * Returns the PDF file URI (in the app cache directory).
 * The caller is responsible for sharing or copying it to
 * permanent storage (Milestone 2).
 */
export async function createPdfFromImages(pageUris: string[]): Promise<string> {
  if (pageUris.length === 0) {
    throw new Error('No pages to put in the PDF.');
  }

  const pagesBase64: string[] = [];
  for (const uri of pageUris) {
    pagesBase64.push(await new File(uri).base64());
  }

  const { uri } = await Print.printToFileAsync({
    html: buildHtml(pagesBase64),
    width: A4_WIDTH,
    height: A4_HEIGHT,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  return uri;
}

/**
 * Returns the PDF to use for an unedited scan: the scanner's own
 * PDF when present, otherwise a PDF rebuilt from the page images.
 */
export async function resolveScanPdf(
  pages: string[],
  scannerPdfUri: string | null,
): Promise<string> {
  if (scannerPdfUri) {
    return scannerPdfUri;
  }
  return createPdfFromImages(pages);
}
