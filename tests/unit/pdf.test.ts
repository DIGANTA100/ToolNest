import { degrees, PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { messages } from '@/lib/errors';
import { undoPredictor } from '@/lib/pdf/compress';
import { isCutOff } from '@/lib/pdf/document';
import { placePicture } from '@/lib/pdf/from-images';
import { countPages, mergePdfs } from '@/lib/pdf/merge';
import { organizePdf, rotatePdf, splitPdf } from '@/lib/pdf/pages';
import { chunkPages, describePages, parseRanges } from '@/lib/pdf/ranges';

/** Pages have different widths so their order can be checked: 101, 102, … */
async function sample(pages: number, start = 100): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (let page = 1; page <= pages; page += 1) document.addPage([start + page, 200]).drawText('x', { x: 5, y: 5 });
  return document.save();
}

const widths = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((page) => page.getWidth());

describe('parseRanges', () => {
  it('reads single pages, ranges and open ranges', () => {
    expect(parseRanges('1-3, 5,8-', 9)).toEqual([[1, 2, 3], [5], [8, 9]]);
    expect(parseRanges('-2', 5)).toEqual([[1, 2]]);
    expect(parseRanges('3-1', 5)).toEqual([[3, 2, 1]]);
  });

  it('accepts Bangla digits and long dashes', () => {
    expect(parseRanges('১–৩, ৫', 5)).toEqual([[1, 2, 3], [5]]);
  });

  it('explains mistakes', () => {
    expect(() => parseRanges('', 5)).toThrow('Enter the pages');
    expect(() => parseRanges('1-9', 5)).toThrow('Page 9 does not exist');
    expect(() => parseRanges('0', 5)).toThrow('Page 0 does not exist');
    expect(() => parseRanges('a-b', 5)).toThrow('not a page range');
    expect(() => parseRanges('-', 5)).toThrow('not a page range');
  });
});

it('groups pages', () => {
  expect(chunkPages(5, 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(() => chunkPages(5, 0)).toThrow();
  expect(describePages([4, 5, 6])).toBe('4-6');
  expect(describePages([2, 7])).toBe('2,7');
});

describe('PDF pages', () => {
  it('merges in order', async () => {
    const merged = await mergePdfs([
      { name: 'b', bytes: await sample(1, 300) },
      { name: 'a', bytes: await sample(2) },
    ]);
    expect(await widths(merged)).toEqual([301, 101, 102]);
  });

  it('names the file that is damaged', async () => {
    const files = [
      { name: 'good.pdf', bytes: await sample(1) },
      { name: 'bad.pdf', bytes: new TextEncoder().encode('%PDF-1.7 nonsense') },
    ];
    await expect(mergePdfs(files)).rejects.toThrow(`“bad.pdf”: ${messages.damagedPdf}`);
  });

  it('splits into groups', async () => {
    const parts = await splitPdf(await sample(5), [[1, 2], [5, 3]]);
    expect(await Promise.all(parts.map(widths))).toEqual([[101, 102], [105, 103]]);
  });

  it('adds to a rotation that is already there', async () => {
    const document = await PDFDocument.create();
    document.addPage().setRotation(degrees(270));
    document.addPage();
    const rotated = await PDFDocument.load(await rotatePdf(await document.save(), [{ page: 1, rotate: 180 }, { page: 2 }]));
    expect(rotated.getPages().map((page) => page.getRotation().angle)).toEqual([90, 0]);
  });

  it('reorders, repeats and turns pages independently', async () => {
    const result = await organizePdf(await sample(3), [{ page: 3 }, { page: 1, rotate: 90 }, { page: 1 }, { page: 1, rotate: -90 }]);
    const pages = (await PDFDocument.load(result)).getPages();
    expect(pages.map((page) => page.getWidth())).toEqual([103, 101, 101, 101]);
    expect(pages.map((page) => page.getRotation().angle)).toEqual([0, 90, 0, 270]);
  });
});

describe('placePicture', () => {
  it('fits a wide picture on a landscape page inside the margin', () => {
    const box = placePicture(2000, 1000, { size: 'a4', orientation: 'auto', margin: 10 });
    expect(box.page).toEqual([841.89, 595.28]);
    expect(box.x).toBeCloseTo(28.35, 1);
    expect(box.width / box.height).toBeCloseTo(2);
    expect(box.y * 2 + box.height).toBeCloseTo(595.28);
  });

  it('can size the page to the picture', () => {
    expect(placePicture(400, 200, { size: 'fit', orientation: 'auto', margin: 0 }).page).toEqual([300, 150]);
  });
});

it('notices a PDF that was not downloaded completely', async () => {
  const complete = await sample(5);
  const half = complete.subarray(0, complete.length * 0.7);
  expect(isCutOff(complete)).toBe(false);
  expect(isCutOff(half)).toBe(true);
  await expect(countPages(half)).rejects.toThrow(messages.damagedPdf);

  const fastView = '%PDF-1.5\n1 0 obj\n<</Linearized 1/L 9000/H [1 2]>>\nendobj\nstartxref\n0\n%%EOF\n';
  const bytes = (text: string) => new TextEncoder().encode(text);
  expect(isCutOff(bytes(fastView.padEnd(5000, 'x')))).toBe(true);
  expect(isCutOff(bytes(`${fastView.padEnd(8980, 'x')}%%EOF`))).toBe(false);
  expect(isCutOff(bytes(fastView.padEnd(9000, 'x')))).toBe(false);
});

it('reverses PNG row filters', () => {
  // Two rows of two RGB pixels: the first uses "left", the second uses "up".
  const data = new Uint8Array([1, 10, 20, 30, 5, 5, 5, 2, 1, 1, 1, 1, 1, 1]);
  expect([...undoPredictor(data, 6, 3)]).toEqual([10, 20, 30, 15, 25, 35, 11, 21, 31, 16, 26, 36]);
});
