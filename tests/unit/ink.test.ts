import { describe, expect, it } from 'vitest';
import { toRgba } from '@/client/pdf-pictures';
import { inkOnly, trimBox } from '@/lib/image/ink';

/** A grey picture from rows of light values. Values below 0 are clear. */
const picture = (rows: number[][]) => new Uint8ClampedArray(rows.flat().flatMap((light) => (light < 0 ? [0, 0, 0, 0] : [light, light, light, 255])));
const alphas = (pixels: Uint8ClampedArray) => [...pixels].filter((_, index) => index % 4 === 3);

describe('inkOnly', () => {
  it('clears grey paper and keeps the ink', () => {
    const pixels = picture([[190, 188, 192, 190], [190, 30, 25, 191], [189, 190, 190, 185]]);
    inkOnly(pixels);
    expect(alphas(pixels)).toEqual([0, 0, 0, 0, 0, 255, 255, 0, 0, 0, 0, 0]);
  });

  it('keeps soft edges half clear', () => {
    const pixels = picture([[200, 200, 200, 146, 20]]);
    inkOnly(pixels);
    expect(pixels[15]).toBeGreaterThan(50);
    expect(pixels[15]).toBeLessThan(200);
  });

  it('leaves a signature with a clear background alone', () => {
    const pixels = picture([[-1, -1, 20], [-1, 20, -1]]);
    const before = [...pixels];
    inkOnly(pixels);
    expect([...pixels]).toEqual(before);
  });
});

describe('trimBox', () => {
  it('finds the edges of what can be seen', () => {
    expect(trimBox(picture([[-1, -1, -1, -1], [-1, 5, -1, -1], [-1, -1, 5, -1]]), 4, 3)).toEqual({ x: 1, y: 1, width: 2, height: 2 });
  });

  it('returns null for an empty picture', () => {
    expect(trimBox(picture([[-1, -1]]), 2, 1)).toBeNull();
  });
});

describe('toRgba', () => {
  it('reads RGB and RGBA', () => {
    expect([...toRgba({ width: 2, height: 1, kind: 2, data: new Uint8Array([1, 2, 3, 4, 5, 6]) })]).toEqual([1, 2, 3, 255, 4, 5, 6, 255]);
    expect([...toRgba({ width: 1, height: 1, kind: 3, data: new Uint8Array([1, 2, 3, 4]) })]).toEqual([1, 2, 3, 4]);
  });

  it('reads one bit per pixel, with every row starting on a new byte', () => {
    const pixels = toRgba({ width: 9, height: 2, kind: 1, data: new Uint8Array([0b10000000, 0b10000000, 0b01000000, 0]) });
    const white = Array.from({ length: 18 }, (_, index) => index).filter((index) => pixels[index * 4] === 255);
    expect(white).toEqual([0, 8, 10]);
  });
});
