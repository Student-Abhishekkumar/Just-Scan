import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import type { Action } from 'expo-image-manipulator';

export type PdfQuality = 'small' | 'medium' | 'original';
export type PageSize = 'a4' | 'letter' | 'fit';

export interface ProcessedImage {
  uri: string;
  width: number;
  height: number;
}

const QUALITY_WIDTH: Record<Exclude<PdfQuality, 'original'>, number> = {
  small: 1100,
  medium: 1700,
};

const QUALITY_COMPRESS: Record<PdfQuality, number> = {
  small: 0.6,
  medium: 0.75,
  original: 0.92,
};

/**
 * The only place that transforms page images.
 *
 * - `processForPdf`: applies rotation + quality resize for PDF
 *   rebuilds. Originals are never modified (manipulator always
 *   writes a new file in the cache directory).
 * - `makeThumbnail`: ~400px-wide thumbnail for lists/editor.
 */
export async function processForPdf(
  uri: string,
  opts: { quality: PdfQuality; rotation?: number },
): Promise<ProcessedImage> {
  const actions: Action[] = [];
  const rotation = ((opts.rotation ?? 0) % 360 + 360) % 360;
  if (rotation !== 0) {
    actions.push({ rotate: rotation });
  }
  if (opts.quality !== 'original') {
    actions.push({ resize: { width: QUALITY_WIDTH[opts.quality] } });
  }
  const result = await manipulateAsync(uri, actions, {
    compress: QUALITY_COMPRESS[opts.quality],
    format: SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}

export async function makeThumbnail(uri: string, rotation = 0): Promise<ProcessedImage> {
  const actions: Action[] = [];
  const r = ((rotation % 360) + 360) % 360;
  if (r !== 0) {
    actions.push({ rotate: r });
  }
  actions.push({ resize: { width: 400 } });
  const result = await manipulateAsync(uri, actions, {
    compress: 0.7,
    format: SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}
