import { describe, expect, it } from 'vitest';
import { bandOf, bmi, normalWeight } from '@/lib/calc/health';
import { gradeAverage } from '@/lib/calc/grades';
import { loan, price, tip } from '@/lib/calc/money';
import { contrast, describeColor, parseColor, toHex } from '@/lib/color';
import { base64ToBytes, bytesToText, decodeJwt, decodeUrl, encodeBase64, encodeUrl, queryParts } from '@/lib/dev/encode';
import { hash, makeUuid } from '@/lib/dev/ids';
import { runRegex } from '@/lib/dev/regex';
import { readTimestamp, relativeTime } from '@/lib/dev/time';
import { cleanLines, type CleanOptions } from '@/lib/text/lines';
import { loremIpsum } from '@/lib/text/lorem';

describe('Base64 and web addresses', () => {
  it('handles Bangla, emoji and web-safe text', () => {
    expect(encodeBase64('Hello')).toBe('SGVsbG8=');
    for (const text of ['আমার সোনার বাংলা', '👍🏽 ok', '', '??>>']) {
      expect(bytesToText(base64ToBytes(encodeBase64(text)))).toBe(text);
      expect(bytesToText(base64ToBytes(encodeBase64(text, true)))).toBe(text);
    }
    expect(encodeBase64('??>>', true)).toBe('Pz8-Pg');
  });

  it('explains bad Base64 and spots files', () => {
    expect(() => base64ToBytes('abc$')).toThrow('“$”');
    expect(() => base64ToBytes('abcde')).toThrow('incomplete');
    expect(bytesToText(base64ToBytes('data:image/png;base64,iVBORw0KGgo='))).toBeNull();
  });

  it('encodes a value or a whole address', () => {
    expect(encodeUrl('a b&c=ড', false)).toBe('a%20b%26c%3D%E0%A6%A1');
    expect(encodeUrl('https://x.com/a b?q=1&r=ড', true)).toBe('https://x.com/a%20b?q=1&r=%E0%A6%A1');
    expect(encodeUrl('https://x.com/a%20b', true)).toBe('https://x.com/a%20b');
    expect(decodeUrl('a+b%26', true)).toBe('a b&');
    expect(decodeUrl('a+b', false)).toBe('a+b');
    expect(() => decodeUrl('100% sure', false)).toThrow('character 4');
    expect(() => decodeUrl('%E0%A6', false)).toThrow('UTF-8');
    expect(queryParts('https://x.com/?q=a%20b&q=2#top')).toEqual([['q', 'a b'], ['q', '2']]);
  });

  it('decodes a JWT', () => {
    const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    expect(decodeJwt(`Bearer ${token}`)).toMatchObject({ header: { alg: 'HS256' }, payload: { name: 'John Doe', iat: 1516239022 } });
    expect(() => decodeJwt('a.b')).toThrow('three parts');
    expect(() => decodeJwt('a.b.c.d.e')).toThrow('encrypted');
    expect(() => decodeJwt('xx.yy.zz')).toThrow('header');
  });
});

describe('identifiers and time', () => {
  it('makes valid UUIDs that sort by time in version 7', () => {
    expect(makeUuid(4)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    // Example time from RFC 9562, appendix A.6.
    expect(makeUuid(7, 0x017f22e279b0)).toMatch(/^017f22e2-79b0-7[0-9a-f]{3}-[89ab]/);
  });

  it('matches published hashes', async () => {
    const abc = new TextEncoder().encode('abc');
    expect(await hash('SHA-1', abc)).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(await hash('SHA-256', abc)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('reads timestamps in any unit', () => {
    const iso = (text: string) => readTimestamp(text)?.date.toISOString();
    expect(iso('1700000000')).toBe('2023-11-14T22:13:20.000Z');
    expect(iso('1700000000123')).toBe('2023-11-14T22:13:20.123Z');
    expect(iso('1700000000123456')).toBe('2023-11-14T22:13:20.123Z');
    expect(iso('-86400')).toBe('1969-12-31T00:00:00.000Z');
    expect(iso('0')).toBe('1970-01-01T00:00:00.000Z');
    expect(readTimestamp('12:30')).toBeNull();
    expect(readTimestamp('99999999999999', 'seconds')).toBeNull();
    const now = new Date('2024-01-10T00:00:00Z');
    expect(relativeTime(new Date('2024-01-08T00:00:00Z'), now)).toBe('2 days ago');
    expect(relativeTime(new Date('2024-01-10T03:00:00Z'), now)).toBe('in 3 hours');
  });
});

describe('colours', () => {
  const table = (text: string) => Object.fromEntries(describeColor(parseColor(text)!));

  it('reads every notation', () => {
    for (const text of ['#0A6871', '0a6871', 'rgb(10, 104, 113)', 'rgb(10 104 113 / 100%)', '10, 104, 113']) {
      expect(toHex(parseColor(text)!), text).toBe('#0a6871');
    }
    expect(toHex(parseColor('hsl(120 100% 25%)')!)).toBe('#008000');
    expect(toHex(parseColor('#f80c')!)).toBe('#ff8800cc');
    expect(toHex(parseColor('Tomato')!)).toBe('#ff6347');
    for (const text of ['', '#12', '#12345', 'rgb(1,2)', 'rgb(a,b,c)', 'blurple']) expect(parseColor(text), text).toBeNull();
  });

  it('converts to known values', () => {
    expect(table('#ff0000')).toMatchObject({ HSL: 'hsl(0 100% 50%)', CMYK: '0%, 100%, 100%, 0%', OKLCH: 'oklch(62.8% 0.258 29.2)' });
    expect(table('#ffffff')).toMatchObject({ HSL: 'hsl(0 0% 100%)', OKLCH: 'oklch(100% 0 0)' });
    expect(table('#000')).toMatchObject({ CMYK: '0%, 0%, 0%, 100%', HSV: '0°, 0%, 0%' });
  });

  it('measures contrast', () => {
    expect(contrast(parseColor('#000')!, parseColor('#fff')!)).toBeCloseTo(21);
    expect(contrast(parseColor('#777')!, parseColor('#fff')!)).toBeCloseTo(4.48, 2);
  });
});

describe('regular expressions', () => {
  it('lists matches with groups and replaces', () => {
    const result = runRegex('(?<year>\\d{4})-(\\d{2})', 'g', '2024-05 and 2025-06', '$2/$<year>');
    expect(result.matches).toHaveLength(2);
    expect(result.matches[1]).toMatchObject({ index: 12, text: '2025-06' });
    expect(result.matches[0].groups).toContainEqual({ name: 'year', value: '2024' });
    expect(result.replaced).toBe('05/2024 and 06/2025');
  });

  it('copes with empty matches and a missing g flag', () => {
    expect(runRegex('x*', 'g', 'abc', null).matches).toHaveLength(4);
    expect(runRegex('a', '', 'aaa', 'b')).toMatchObject({ replaced: 'baa', matches: [{ index: 0 }] });
    expect(() => runRegex('(', 'g', '', null)).toThrow(SyntaxError);
  });
});

describe('text helpers', () => {
  const options: CleanOptions = { spaces: true, empty: true, duplicates: true, ignoreCase: false, order: 'keep' };

  it('cleans, sorts and removes repeated lines', () => {
    const text = ' item 10 \r\nitem 2\n\nitem  2\nItem 2';
    expect(cleanLines(text, options)).toEqual({ text: 'item 10\nitem 2\nItem 2', before: 5, after: 3, duplicates: 1 });
    expect(cleanLines(text, { ...options, ignoreCase: true, order: 'az' }).text).toBe('item 2\nitem 10');
    expect(cleanLines('b\n\na\n\nb', { ...options, empty: false }).text).toBe('b\n\na\n');
    expect(cleanLines('খ\nক\nগ', { ...options, order: 'az' }).text).toBe('ক\nখ\nগ');
    expect(cleanLines('', options)).toMatchObject({ before: 0, after: 0 });
    expect(cleanLines('1\n2\n3', { ...options, order: 'shuffle' }).text.split('\n').sort()).toEqual(['1', '2', '3']);
  });

  it('makes the requested amount of filler text', () => {
    expect(loremIpsum('words', 12).split(' ')).toHaveLength(12);
    expect(loremIpsum('words', 3)).toBe('lorem ipsum dolor');
    expect(loremIpsum('sentences', 7).match(/\./g)).toHaveLength(7);
    expect(loremIpsum('paragraphs', 3).split('\n\n')).toHaveLength(3);
    expect(loremIpsum('paragraphs', 1)).toMatch(/^Lorem ipsum dolor sit/);
  });
});

describe('money', () => {
  it('works out a loan', () => {
    // A known example: 100,000 at 6% for 30 years costs 599.55 a month.
    const result = loan(100_000, 6, 360);
    expect(result.payment).toBeCloseTo(599.55, 2);
    expect(result.rows).toHaveLength(360);
    expect(result.rows[0]).toMatchObject({ interest: 500 });
    expect(result.rows.at(-1)!.balance).toBe(0);
    expect(result.rows.reduce((sum, row) => sum + row.payment, 0)).toBeCloseTo(result.total, 4);
    expect(loan(1200, 0, 12)).toMatchObject({ payment: 100, interest: 0 });
  });

  it('adds VAT to a price or finds it inside', () => {
    expect(price(1000, 10, 15, false)).toEqual({ discount: 100, afterDiscount: 900, vat: 135, total: 1035, beforeVat: 900 });
    const inside = price(1150, 0, 15, true);
    expect(inside.vat).toBeCloseTo(150);
    expect(inside.beforeVat).toBeCloseTo(1000);
    expect(inside.total).toBe(1150);
  });

  it('splits a bill', () => {
    expect(tip(100, 10, 4, false)).toMatchObject({ tip: 10.000000000000014, each: 27.500000000000004 });
    const rounded = tip(100, 10, 4, true);
    expect(rounded).toMatchObject({ each: 28, total: 112, tip: 12, rate: 12 });
    expect(tip(100, 0, 4, true).each).toBe(25);
  });
});

describe('BMI and grades', () => {
  it('uses the right groups', () => {
    expect(bmi(70, 1.75)).toBeCloseTo(22.857, 3);
    expect(bandOf(24, 'general').label).toBe('Normal weight');
    expect(bandOf(24, 'asian').label).toBe('Increased risk');
    expect(bandOf(18.49, 'general').label).toBe('Underweight');
    expect(bandOf(30, 'general').label).toBe('Obesity');
    expect(normalWeight(1.75, 'general').map(Math.round)).toEqual([57, 77]);
  });

  it('weights grades by credits', () => {
    expect(gradeAverage([{ points: 4, credits: 3 }, { points: 3, credits: 1 }])).toEqual({ average: 3.75, credits: 4, points: 15 });
    expect(gradeAverage([])).toBeNull();
    expect(gradeAverage([{ points: 0, credits: 3 }])?.average).toBe(0);
  });
});
