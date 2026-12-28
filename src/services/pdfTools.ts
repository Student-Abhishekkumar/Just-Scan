import { File, Paths } from 'expo-file-system';
import { degrees, PDFDocument, StandardFonts, rgb } from 'pdf-lib';

import type { PageSize } from '@/services/images';

/**
 * The only place that manipulates existing PDFs with pdf-lib
 * (pure JS, free, offline) plus native AES-256 protection via
 * @doko/react-native-pdf-editor (PoDoFo).
 *
 * Limits: pdf-lib cannot read encrypted PDFs (merge/split/
 * stamp/searchable fail with a clear message). Searchable text
 * layer uses a standard font at opacity 0 — English set fully
 * supported; non-Latin (Devanagari) lines are skipped because
 * pdf-lib cannot shape Devanagari correctly. Hindi text remains
 * searchable inside the app via SQLite FTS.
 */

function stripFileScheme(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

function tempPdfUri(name: string): File {
  return new File(Paths.cache, `${name}-${Date.now()}.pdf`);
}

async function writeTempPdf(bytes: Uint8Array, name: string): Promise<string> {
  const file = tempPdfUri(name);
  await file.write(bytes);
  return file.uri;
}

async function loadPdf(uri: string): Promise<PDFDocument> {
  const bytes = await new File(uri).bytes();
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch {
    throw new Error('This PDF could not be opened (it may be password-protected or damaged).');
  }
}

export async function countPdfPages(uri: string): Promise<number> {
  const doc = await loadPdf(uri);
  return doc.getPageCount();
}

/** Merges PDFs in order. Returns a temp file URI + total page count. */
export async function mergePdfs(uris: string[]): Promise<{ uri: string; pageCount: number }> {
  if (uris.length === 0) throw new Error('No PDFs to merge.');
  const out = await PDFDocument.create();
  let total = 0;
  for (const uri of uris) {
    const src = await loadPdf(uri);
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const p of pages) out.addPage(p);
    total += pages.length;
  }
  const bytes = await out.save();
  return { uri: await writeTempPdf(bytes, 'merged'), pageCount: total };
}

/** Splits a PDF into one single-page PDF per page (temp files). */
export async function splitPdf(uri: string): Promise<string[]> {
  const src = await loadPdf(uri);
  const uris: string[] = [];
  for (let i = 0; i < src.getPageCount(); i++) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(src, [i]);
    single.addPage(page);
    uris.push(await writeTempPdf(await single.save(), `split-${i + 1}`));
  }
  return uris;
}

const PAGE_SIZES: Record<PageSize, { w: number; h: number }> = {
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 },
  fit: { w: 595.28, h: 841.89 },
};

/**
 * Builds a PDF from processed JPEG/PNG image URIs with pdf-lib
 * (true per-page sizing; used for large documents where the
 * base64 HTML print path would use too much memory).
 */
export async function buildPdfFromImages(
  images: { uri: string; width: number; height: number }[],
  pageSize: PageSize,
): Promise<string> {
  const doc = await PDFDocument.create();
  for (const img of images) {
    const bytes = await new File(img.uri).bytes();
    const embedded =
      bytes[0] === 0xff && bytes[1] === 0xd8 ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
    let { w, h } = PAGE_SIZES[pageSize];
    if (pageSize === 'fit') {
      const scale = 842 / Math.max(img.width, img.height);
      w = Math.round(img.width * scale);
      h = Math.round(img.height * scale);
    }
    const page = doc.addPage([w, h]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: w,
      height: h,
    });
  }
  return writeTempPdf(await doc.save(), 'rebuilt');
}

export type StampPlacement = 'bottom-right' | 'bottom-left' | 'center';

/** Stamps a PNG (signature) onto selected pages (1-based; empty = all). */
export async function stampPngOnPdf(
  pdfUri: string,
  pngUri: string,
  opts: { placement: StampPlacement; pages: number[] },
): Promise<string> {
  const doc = await loadPdf(pdfUri);
  const pngBytes = await new File(pngUri).bytes();
  const embedded = await doc.embedPng(pngBytes);
  const targets = opts.pages.length ? opts.pages : doc.getPageIndices().map((i) => i + 1);
  for (const pageNum of targets) {
    const page = doc.getPage(pageNum - 1);
    const { width, height } = page.getSize();
    const w = Math.min(180, width * 0.4);
    const h = w * (embedded.height / embedded.width);
    let x = 36;
    let y = 36;
    if (opts.placement === 'bottom-right') x = width - w - 36;
    if (opts.placement === 'center') {
      x = (width - w) / 2;
      y = (height - h) / 2;
    }
    page.drawImage(embedded, { x, y, width: w, height: h });
  }
  return writeTempPdf(await doc.save(), 'stamped');
}

/**
 * Adds an invisible (opacity 0) English text layer from stored
 * per-page OCR text so the PDF itself becomes searchable and
 * copiable in other viewers. Non-Latin lines are skipped.
 */
export async function makeSearchable(pdfUri: string, perPageText: string[]): Promise<string> {
  const doc = await loadPdf(pdfUri);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const text = perPageText[i] ?? '';
    if (!text.trim()) continue;
    const page = pages[i];
    const { width, height } = page.getSize();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/[^\x20-\x7E]/g, '').trim())
      .filter(Boolean)
      .slice(0, 60);
    let y = height - 24;
    for (const line of lines) {
      try {
        page.drawText(line.slice(0, 120), {
          x: 24,
          y,
          size: 8,
          font,
          color: rgb(0, 0, 0),
          opacity: 0,
        });
      } catch {
        // Skip lines the standard font cannot encode.
      }
      y -= 10;
      if (y < 24) break;
    }
    void width;
  }
  return writeTempPdf(await doc.save(), 'searchable');
}

/**
 * Password-protects a PDF with AES-256 (user + owner password)
 * via the native PoDoFo editor. Runtime behaviour on device is
 * unverified until tested — errors surface as a clear message.
 */
export async function protectPdf(pdfUri: string, password: string): Promise<string> {
  const { PdfDocument } = await import('@doko/react-native-pdf-editor');
  const out = tempPdfUri('protected');
  const doc = await PdfDocument.open(stripFileScheme(pdfUri));
  doc.setEncrypted(password, password);
  await doc.save(stripFileScheme(out.uri));
  return out.uri;
}

/** Adds a plain text annotation (Latin standard font) to selected pages. */
export async function addTextAnnotation(
  pdfUri: string,
  text: string,
  opts: { placement: 'bottom-center' | 'top-center'; pages: number[] },
): Promise<string> {
  const clean = text.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 90);
  if (!clean) throw new Error('Only Latin text can be stamped here. Hindi text stays in the app search instead.');
  const doc = await loadPdf(pdfUri);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 14;
  const textWidth = font.widthOfTextAtSize(clean, size);
  const targets = opts.pages.length ? opts.pages : doc.getPageIndices().map((i) => i + 1);
  for (const pageNum of targets) {
    const page = doc.getPage(pageNum - 1);
    const { width, height } = page.getSize();
    const x = Math.max(24, (width - textWidth) / 2);
    const y = opts.placement === 'top-center' ? height - 36 : 28;
    page.drawText(clean, { x, y, size, font, color: rgb(0.11, 0.17, 0.15), opacity: 0.9 });
  }
  return writeTempPdf(await doc.save(), 'annotated');
}

/** Adds a diagonal repeated watermark text to every page. */
export async function addWatermark(pdfUri: string, text: string): Promise<string> {
  const clean = text.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 40).toUpperCase();
  if (!clean) throw new Error('Watermark text must use Latin letters.');
  const doc = await loadPdf(pdfUri);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    for (let y = 80; y < height; y += 180) {
      for (let x = -40; x < width; x += 320) {
        page.drawText(clean, {
          x,
          y,
          size: 36,
          font,
          color: rgb(0.45, 0.48, 0.52),
          opacity: 0.16,
          rotate: degrees(-30),
        });
      }
    }
  }
  return writeTempPdf(await doc.save(), 'watermarked');
}

/** Rotates every page by +90 degrees. */
export async function rotateAllPages(pdfUri: string): Promise<string> {
  const doc = await loadPdf(pdfUri);
  for (const page of doc.getPages()) {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + 90) % 360));
  }
  return writeTempPdf(await doc.save(), 'rotated');
}

export async function isPdfEncrypted(uri: string): Promise<boolean> {
  try {
    const { PdfDocument } = await import('@doko/react-native-pdf-editor');
    return await PdfDocument.isEncrypted(stripFileScheme(uri));
  } catch {
    return false;
  }
}
