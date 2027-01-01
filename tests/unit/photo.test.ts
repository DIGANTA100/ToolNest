import { PDFDocument } from '@cantoo/pdf-lib';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { blocksFor } from '@/lib/image/hide';
import { placeMark } from '@/lib/image/mark';
import { readDetails, removeDetails, setJpegDensity, type PhotoKind } from '@/lib/image/metadata';
import { averageAt, findPalette } from '@/lib/image/palette';
import { layoutSheet } from '@/lib/pdf/photo-layout';
import { photoSheet } from '@/lib/pdf/photo-sheet';

const exif = {
  IFD0: { Make: 'Canon', Model: 'EOS 90D', Artist: 'Mina Rahman' },
  IFD2: { DateTimeOriginal: '2026:03:04 10:20:30' },
  IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '23/1 48/1 36/1', GPSLongitudeRef: 'E', GPSLongitude: '90/1 24/1 0/1' },
};

async function photo(kind: PhotoKind, orientation?: number) {
  const width = 40;
  const pixels = Buffer.from(Array.from({ length: width * 20 * 3 }, (_, index) => (index * 7) % 256));
  const image = sharp(pixels, { raw: { width, height: 20, channels: 3 } }).withExif(exif).withIccProfile('p3');
  if (orientation) image.withMetadata({ orientation }).withExifMerge(exif);
  return new Uint8Array(await image.toFormat(kind === 'jpg' ? 'jpeg' : kind).toBuffer());
}

const pixelsOf = async (bytes: Uint8Array) => sharp(bytes).raw().toBuffer();

describe.each(['jpg', 'png', 'webp'] as const)('details of a %s photo', (kind) => {
  it('shows the camera, date, author and place', async () => {
    const details = readDetails(await photo(kind), kind);
    expect(Object.fromEntries(details.facts)).toMatchObject({ 'Camera maker': 'Canon', 'Camera model': 'EOS 90D', Author: 'Mina Rahman', 'Taken on': '2026-03-04 10:20:30' });
    expect(details.place![0]).toBeCloseTo(23.81, 4);
    expect(details.place![1]).toBeCloseTo(90.4, 4);
    expect(details.found).toContain('Camera details (EXIF)');
  });

  it('removes them without touching the picture or its colours', async () => {
    const before = await photo(kind);
    const after = removeDetails(before, kind);
    expect(readDetails(after, kind)).toEqual({ facts: [], found: [], orientation: 1 });
    expect(Buffer.from(after).includes('Canon')).toBe(false);
    expect(await pixelsOf(after)).toEqual(await pixelsOf(before));
    const info = await sharp(after).metadata();
    expect(info.exif).toBeUndefined();
    expect(info.icc).toBeDefined();
    expect(removeDetails(after, kind)).toEqual(after);
  });

  it('keeps the direction of a turned photo', async () => {
    const before = await photo(kind, 6);
    const after = removeDetails(before, kind);
    expect(readDetails(after, kind)).toMatchObject({ facts: [], orientation: 6 });
    expect((await sharp(after).metadata()).orientation).toBe(6);
    expect(Buffer.from(after).includes('Canon')).toBe(false);
  });

  it('explains damaged files', async () => {
    const bytes = await photo(kind);
    expect(() => removeDetails(bytes.slice(0, 60), kind)).toThrow('damaged');
  });
});

describe('other hidden data', () => {
  it('removes comments, XMP and a video after the end of a JPG', async () => {
    const plain = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).jpeg({ progressive: true }).toBuffer());
    const part = (marker: number, text: string) => Buffer.concat([Buffer.from([0xff, marker, 0, text.length + 2]), Buffer.from(text, 'latin1')]);
    const loaded = new Uint8Array(Buffer.concat([plain.slice(0, 2), part(0xfe, 'my secret'), part(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x/>'), plain.slice(2), Buffer.from('ftypmp42 a hidden video')]));
    const details = readDetails(loaded, 'jpg');
    expect(details.found).toEqual(['Comment', 'Editing details (XMP)', 'Extra pictures or video']);
    expect(details.facts).toEqual([['Comment', 'my secret']]);
    expect(removeDetails(loaded, 'jpg')).toEqual(removeDetails(plain, 'jpg'));
  });

  it('removes text notes of a PNG', async () => {
    const plain = await sharp({ create: { width: 8, height: 8, channels: 4, background: '#ff000080' } }).png().toBuffer();
    const text = Buffer.from('parameters\0a cat in a hat', 'latin1');
    const note = Buffer.concat([Buffer.from([0, 0, 0, text.length]), Buffer.from('tEXt'), text, Buffer.alloc(4)]);
    const loaded = new Uint8Array(Buffer.concat([plain.subarray(0, 33), note, plain.subarray(33)]));
    expect(readDetails(loaded, 'png').facts).toEqual([['parameters', 'a cat in a hat']]);
    expect(Buffer.from(removeDetails(loaded, 'png')).includes('cat')).toBe(false);
  });
});

describe('setJpegDensity', () => {
  it('writes the resolution with and without a JFIF header', async () => {
    const plain = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).jpeg().toBuffer());
    expect((await sharp(setJpegDensity(plain, 300)).metadata()).density).toBe(300);
    const bare = new Uint8Array(Buffer.concat([plain.slice(0, 2), plain.slice(20)]));
    expect((await sharp(setJpegDensity(bare, 600)).metadata()).density).toBe(600);
  });
});

describe('findPalette', () => {
  it('finds flat colours and their share', () => {
    const colours = [...Array(60).fill([250, 10, 10, 255]), ...Array(30).fill([10, 10, 250, 255]), ...Array(10).fill([240, 240, 240, 255]), ...Array(50).fill([0, 255, 0, 0])];
    const palette = findPalette(new Uint8ClampedArray(colours.flat()), 6);
    expect(palette).toEqual([
      { colour: { r: 250, g: 10, b: 10, a: 1 }, share: 0.6 },
      { colour: { r: 10, g: 10, b: 250, a: 1 }, share: 0.3 },
      { colour: { r: 240, g: 240, b: 240, a: 1 }, share: 0.1 },
    ]);
    expect(findPalette(new Uint8ClampedArray(8), 6)).toEqual([]);
  });

  it('gives as many colours as asked for a colourful picture', () => {
    const pixels = new Uint8ClampedArray(Array.from({ length: 4000 }, (_, index) => (index % 4 === 3 ? 255 : (index * 37) % 256)));
    const palette = findPalette(pixels, 8);
    expect(palette).toHaveLength(8);
    expect(palette.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1);
  });
});

it('averageAt ignores clear pixels', () => {
  expect(averageAt(new Uint8ClampedArray([100, 0, 0, 255, 200, 0, 0, 255, 9, 9, 9, 0, 9, 9, 9, 0]))).toEqual({ r: 150, g: 0, b: 0, a: 0.5 });
});

describe('blocksFor', () => {
  it('leaves only a few blocks, whatever the size', () => {
    expect(blocksFor({ width: 700, height: 350 }, 'medium')).toEqual({ width: 14, height: 7 });
    expect(blocksFor({ width: 70, height: 35 }, 'medium')).toEqual({ width: 14, height: 7 });
    expect(blocksFor({ width: 6, height: 3 }, 'light')).toEqual({ width: 3, height: 2 });
  });
});

describe('placeMark', () => {
  const picture = { width: 1000, height: 500 };
  it('puts the mark in a corner', () => {
    const { width, height, places } = placeMark(picture, { width: 200, height: 50 }, { position: 'bottom-right', scale: 0.3, opacity: 1, margin: 0.04 });
    expect([width, height]).toEqual([300, 75]);
    expect(places).toEqual([[680, 405]]);
  });
  it('keeps a tall mark inside the picture', () => {
    expect(placeMark(picture, { width: 50, height: 200 }, { position: 'center', scale: 1, opacity: 1, margin: 0 })).toMatchObject({ width: 125, height: 500, places: [[437.5, 0]] });
  });
});

describe('photo sheets', () => {
  it('fills the paper without leaving it', () => {
    for (const [paper, size, count] of [['4x6', [35, 45], 8], ['4x6', [50.8, 50.8], 2], ['a4', [35, 45], 30], ['5x7', [35, 45], 9]] as const) {
      const { page, places } = layoutSheet(paper, [...size]);
      expect(places, paper).toHaveLength(count);
      for (const [x, y] of places) {
        expect(x).toBeGreaterThanOrEqual(3 - 1e-9);
        expect(y).toBeGreaterThanOrEqual(3 - 1e-9);
        expect(x + size[0]).toBeLessThanOrEqual(page[0] - 3 + 1e-9);
        expect(y + size[1]).toBeLessThanOrEqual(page[1] - 3 + 1e-9);
      }
    }
  });

  it('respects the number of photos', () => {
    expect(layoutSheet('a4', [35, 45], 4).places).toHaveLength(4);
    expect(layoutSheet('4x6', [200, 200]).places).toHaveLength(0);
  });

  it('makes a PDF of the real paper size', async () => {
    const jpeg = new Uint8Array(await sharp({ create: { width: 35, height: 45, channels: 3, background: 'red' } }).jpeg().toBuffer());
    const sheet = await PDFDocument.load(await photoSheet(jpeg, [35, 45], layoutSheet('a4', [35, 45], 4)));
    expect(sheet.getPage(0).getWidth()).toBeCloseTo(595.28, 1);
    expect(sheet.getPage(0).getHeight()).toBeCloseTo(841.89, 1);
  });
});
