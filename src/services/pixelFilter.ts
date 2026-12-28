/** Pure per-pixel filter transforms (no native imports — unit-testable). */

export type PageFilter = 'none' | 'gray' | 'bw';

/** RGBA in/out. Grayscale uses Rec.601 luma; B&W thresholds at 160. */
export function applyPixelFilter(data: Uint8Array, filter: PageFilter): Uint8Array {
  if (filter === 'none') return data;
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    const value = filter === 'gray' ? lum : lum >= 160 ? 255 : 0;
    out[i] = value;
    out[i + 1] = value;
    out[i + 2] = value;
    out[i + 3] = 255;
  }
  return out;
}
