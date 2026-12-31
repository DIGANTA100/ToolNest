import { describe, expect, it } from 'vitest';
import { getTool, tools } from '@/data/tools';
import { explain, messages, UserError } from '@/lib/errors';
import { detectKind } from '@/lib/file-type';
import { formatBytes, safeName, sizeChange, uniqueNames } from '@/lib/format';
import { searchQuality } from '@/lib/image/compress';
import { searchTools } from '@/lib/search';

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

describe('registry', () => {
  it('has unique ids and addresses', () => {
    expect(new Set(tools.map((tool) => tool.id)).size).toBe(tools.length);
    expect(new Set(tools.map((tool) => `${tool.category}/${tool.slug}`)).size).toBe(tools.length);
  });
});

describe('searchTools', () => {
  const first = (query: string) => searchTools(query, tools)[0]?.id;

  it('finds tools by name, keyword and sentence', () => {
    expect(first('merge')).toBe('merge-pdf');
    expect(first('how to combine my pdf')).toBe('merge-pdf');
    expect(first('photo kb')).toBe('compress-image');
    expect(first('WORD count')).toBe('word-counter');
  });

  it('returns nothing for blank or unrelated text', () => {
    expect(searchTools('  ', tools)).toEqual([]);
    expect(searchTools('zebra', tools)).toEqual([]);
  });

  it('only returns registered tools', () => {
    expect(getTool('does-not-exist')).toBeUndefined();
  });
});

describe('detectKind', () => {
  it('reads the first bytes, not the name', () => {
    expect(detectKind(bytes('%PDF-1.7'))).toBe('pdf');
    expect(detectKind(bytes('junk before\n%PDF-1.4'))).toBe('pdf');
    expect(detectKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
    expect(detectKind(bytes('\x89PNG\r\n'))).toBe('png');
    expect(detectKind(bytes('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
    expect(detectKind(bytes('\0\0\0\x18ftypheic\0\0\0\0mif1heic'))).toBe('heic');
    expect(detectKind(bytes('\0\0\0\x1cftypavif\0\0\0\0mif1avif'))).toBe('avif');
    expect(detectKind(bytes('hello'))).toBeNull();
    expect(detectKind(new Uint8Array())).toBeNull();
  });
});

describe('format', () => {
  it('formats sizes', () => {
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
    expect(sizeChange(1000, 250)).toBe('1000 B to 250 B, 75% smaller');
  });

  it('cleans file names', () => {
    expect(safeName('  my/report?.pdf', 'x')).toBe('my report');
    expect(safeName('আমার ফাইল', 'x')).toBe('আমার ফাইল');
    expect(safeName('...', 'merged')).toBe('merged');
  });

  it('makes names unique without case differences', () => {
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg'])).toEqual(['a.jpg', 'A (2).jpg', 'a (3).jpg']);
  });
});

describe('explain', () => {
  it('never shows raw library errors', () => {
    expect(explain(new UserError('Plain words'))).toBe('Plain words');
    expect(explain(new RangeError('Array buffer allocation failed'))).toBe(messages.memory);
    expect(explain(new TypeError('x is undefined'))).toBe(messages.unknown);
    expect(explain('oops')).toBe(messages.unknown);
  });
});

describe('searchQuality', () => {
  const encode = async (quality: number) => ({ size: Math.round(quality * 1000) }) as Blob;

  it('finds the best quality under the target', async () => {
    const blob = await searchQuality(encode, 600);
    expect(blob!.size).toBeLessThanOrEqual(600);
    expect(blob!.size).toBeGreaterThan(585);
  });

  it('reports when quality alone is not enough', async () => {
    expect(await searchQuality(encode, 100)).toBeNull();
  });
});
