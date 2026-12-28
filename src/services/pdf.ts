import { File } from 'expo-file-system';
import * as Print from 'expo-print';

import {
  processForPdf,
  type PageFilter,
  type PageSize,
  type PdfQuality,
  type ProcessedImage,
} from '@/services/images';
import { buildPdfFromImages } from '@/services/pdfTools';

/**
 * The only place that builds/decides PDFs.
 *
 * - Unedited scans at original quality on A4: use the scanner's
 *   own PDF (`requestPdf: true`) when present — proven on device
 *   in V1-A (order/readability PASS).
 * - Anything else (edits, quality, page size, no scanner PDF):
 *   rebuild from page images via `expo-print`, one image per
 *   page, in order. Images are processed (rotation/resize) and
 *   inlined as base64 because expo-print renders HTML and does
 *   not reliably load local file URLs.
 *
 * Known limits (V1): one page size per PDF (`fit` derives from
 * the first page), letterboxing via `object-fit: contain`, and
 * base64 memory cost on many-page rebuilds.
 */

export interface PdfBuildOptions {
  quality: PdfQuality;
  pageSize: PageSize;
  rotations?: number[];
  cropPercents?: number[];
  filters?: PageFilter[];
  onProgress?: (current: number, total: number) => void;
}

const SIZES: Record<Exclude<PageSize, 'fit'>, { w: number; h: number }> = {
  a4: { w: 595, h: 842 },
  letter: { w: 612, h: 792 },
};

function buildHtml(pagesBase64: string[], w: number, h: number): string {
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
      @page { size: ${w}px ${h}px; margin: 0; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { background: #ffffff; }
      .page {
        width: ${w}px;
        height: ${h}px;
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
 * Builds a PDF from ordered page image URIs, applying quality +
 * per-page rotation. Returns the PDF file URI (cache directory);
 * the caller copies it to permanent storage.
 */
export async function createPdfFromImages(
  pageUris: string[],
  opts: PdfBuildOptions,
): Promise<string> {
  if (pageUris.length === 0) {
    throw new Error('No pages to put in the PDF.');
  }

  const processedImages: ProcessedImage[] = [];
  for (let i = 0; i < pageUris.length; i++) {
    opts.onProgress?.(i + 1, pageUris.length);
    const processed = await processForPdf(pageUris[i], {
      quality: opts.quality,
      rotation: opts.rotations?.[i] ?? 0,
      cropPercent: opts.cropPercents?.[i] ?? 0,
      filter: opts.filters?.[i] ?? 'none',
    });
    processedImages.push(processed);
  }

  // Large documents: pdf-lib embeds page by page (no giant
  // base64 HTML string through the print engine) — this is also
  // what makes effectively unlimited page counts practical.
  if (processedImages.length > 15) {
    return buildPdfFromImages(processedImages, opts.pageSize);
  }

  const firstW = processedImages[0].width;
  const firstH = processedImages[0].height;
  const pagesBase64: string[] = [];
  for (const processed of processedImages) {
    pagesBase64.push(await new File(processed.uri).base64());
  }

  let size: { w: number; h: number };
  if (opts.pageSize === 'fit') {
    // Derive a single page size from the first page's aspect.
    const landscape = firstW > firstH;
    const longSide = 842;
    const shortSide = Math.round((longSide * Math.min(firstW, firstH)) / Math.max(firstW, firstH));
    size = landscape ? { w: longSide, h: shortSide } : { w: shortSide, h: longSide };
  } else {
    size = SIZES[opts.pageSize];
  }

  const { uri } = await Print.printToFileAsync({
    html: buildHtml(pagesBase64, size.w, size.h),
    width: size.w,
    height: size.h,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  return uri;
}

/**
 * Returns the PDF to use for a scan session: the scanner's own
 * PDF only when nothing was edited and settings are the tested
 * defaults (original quality, A4); otherwise a rebuild.
 */
export async function resolveScanPdf(
  pages: string[],
  scannerPdfUri: string | null,
  opts: PdfBuildOptions & { edited: boolean },
): Promise<string> {
  if (
    scannerPdfUri &&
    !opts.edited &&
    opts.quality === 'original' &&
    opts.pageSize === 'a4' &&
    !(opts.rotations?.some((r) => r !== 0))
  ) {
    return scannerPdfUri;
  }
  return createPdfFromImages(pages, opts);
}
