import { describe, expect, it } from '@jest/globals';
import { applyPixelFilter } from '../src/services/pixelFilter';

describe('applyPixelFilter', () => {
  it('passes through when filter is none', () => {
    const px = new Uint8Array([10, 20, 30, 255]);
    expect(applyPixelFilter(px, 'none')).toEqual(px);
  });
  it('converts to grayscale luminance', () => {
    // pure red -> 0.299*255 = 76
    const px = new Uint8Array([255, 0, 0, 255]);
    expect(Array.from(applyPixelFilter(px, 'gray'))).toEqual([76, 76, 76, 255]);
  });
  it('thresholds to black and white', () => {
    const dark = new Uint8Array([10, 10, 10, 255]);
    const bright = new Uint8Array([250, 250, 250, 255]);
    expect(Array.from(applyPixelFilter(dark, 'bw'))).toEqual([0, 0, 0, 255]);
    expect(Array.from(applyPixelFilter(bright, 'bw'))).toEqual([255, 255, 255, 255]);
  });
});
