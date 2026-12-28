import { Image } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as jpeg from 'jpeg-js';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import type { Action } from 'expo-image-manipulator';
import { applyPixelFilter, type PageFilter } from '@/services/pixelFilter';

export type { PageFilter };

async function applyJpegFilter(uri: string, filter: PageFilter): Promise<ProcessedImage> {
  const raw = await new File(uri).bytes();
  const decoded = jpeg.decode(raw, { useTArray: true });
  const pixels = applyPixelFilter(new Uint8Array(decoded.data), filter);
  const encoded = jpeg.encode({ width: decoded.width, height: decoded.height, data: pixels }, 88);
  const out = new File(Paths.cache, `filtered-${Date.now()}.jpg`);
  await out.write(encoded.data);
  return { uri: out.uri, width: decoded.width, height: decoded.height };
}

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
  opts: { quality: PdfQuality; rotation?: number; cropPercent?: number; filter?: PageFilter },
): Promise<ProcessedImage> {
  const actions: Action[] = [];
  const rotation = ((opts.rotation ?? 0) % 360 + 360) % 360;
  if (rotation !== 0) {
    actions.push({ rotate: rotation });
  }
  const crop = opts.cropPercent ?? 0;
  if (crop > 0) {
    try {
      const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        Image.getSize(uri, (w, h) => resolve({ width: w, height: h }), reject);
      });
      const insetX = Math.floor((size.width * crop) / 100);
      const insetY = Math.floor((size.height * crop) / 100);
      actions.push({
        crop: {
          originX: insetX,
          originY: insetY,
          width: size.width - insetX * 2,
          height: size.height - insetY * 2,
        },
      });
    } catch {
      // Crop is best-effort; fall through with the uncropped image.
    }
  }
  if (opts.quality !== 'original') {
    actions.push({ resize: { width: QUALITY_WIDTH[opts.quality] } });
  }
  const result = await manipulateAsync(uri, actions, {
    compress: QUALITY_COMPRESS[opts.quality],
    format: SaveFormat.JPEG,
  });
  const processed: ProcessedImage = { uri: result.uri, width: result.width, height: result.height };
  if (opts.filter && opts.filter !== 'none') {
    try {
      return await applyJpegFilter(processed.uri, opts.filter);
    } catch {
      return processed;
    }
  }
  return processed;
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
