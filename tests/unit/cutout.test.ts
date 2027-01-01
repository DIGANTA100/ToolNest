import { describe, expect, it } from 'vitest';
import { refineMask, toModelInput } from '@/lib/image/cutout';

describe('toModelInput', () => {
  it('puts the colours one after the other and uses the brightest value as white', () => {
    const input = toModelInput(new Uint8ClampedArray([200, 0, 100, 255, 0, 200, 0, 255]));
    expect(input).toHaveLength(6);
    expect(input[0]).toBeCloseTo((1 - 0.485) / 0.229, 4);
    expect(input[1]).toBeCloseTo((0 - 0.485) / 0.229, 4);
    expect(input[3]).toBeCloseTo((1 - 0.456) / 0.224, 4);
    expect(input[4]).toBeCloseTo((0.5 - 0.406) / 0.225, 4);
  });

  it('accepts a black picture', () => {
    expect([...toModelInput(new Uint8ClampedArray(8))].every(Number.isFinite)).toBe(true);
  });
});

describe('refineMask', () => {
  const size = 16;
  const width = 160;
  const height = 120;
  /** A bright subject on the right, with its edge at x = 84. */
  const picture = new Uint8ClampedArray(width * height * 4).map((_, i) => (i % 4 === 3 || Math.floor(i / 4) % width >= 84 ? 230 : 30));

  it('moves a rough edge to the real edge of the picture', () => {
    // The small mask only knows steps of 10 pixels, so its edge is at 80.
    const mask = new Float32Array(size * size).map((_, i) => (i % size >= 8 ? 1 : 0));
    const result = refineMask(mask, size, picture, width, height);
    const row = result.subarray(60 * width, 61 * width);
    expect(row[20]).toBe(0);
    expect(row[140]).toBe(255);
    expect(row[81]).toBeLessThan(110);
    expect(row[86]).toBeGreaterThan(200);
    expect(row[86] - row[81]).toBeGreaterThan(120);
  });

  it('keeps full and empty masks as they are', () => {
    expect(new Set(refineMask(new Float32Array(size * size).fill(1), size, picture, width, height))).toEqual(new Set([255]));
    expect(new Set(refineMask(new Float32Array(size * size), size, picture, width, height))).toEqual(new Set([0]));
  });
});
