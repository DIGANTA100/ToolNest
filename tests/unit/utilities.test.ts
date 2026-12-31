import { describe, expect, it } from 'vitest';
import { barcodeKinds, checkDigit } from '@/lib/utility/barcode';
import { clock } from '@/lib/utility/duration';
import { pickItems, randomNumbers } from '@/lib/utility/pick';
import { passages, scoreTyping } from '@/lib/utility/typing';
import { momentIn, offsetAt, offsetLabel, wallTime, zoneLabel } from '@/lib/utility/zones';

describe('barcode numbers', () => {
  it('works out check digits', () => {
    expect(checkDigit('400638133393')).toBe(1);
    expect(checkDigit('03600029145')).toBe(2);
    expect(checkDigit('9638507')).toBe(4);
    expect(barcodeKinds.EAN13.prepare('4006381 33393')).toBe('4006381333931');
  });

  it('explains what is wrong', () => {
    expect(() => barcodeKinds.EAN13.prepare('4006381333932')).toThrow('should be 1');
    expect(() => barcodeKinds.EAN8.prepare('123')).toThrow('You entered 3');
    expect(() => barcodeKinds.UPC.prepare('12a')).toThrow('digits only');
    expect(() => barcodeKinds.CODE128.prepare('বাংলা')).toThrow('QR code');
    expect(barcodeKinds.CODE39.prepare('abc-1')).toBe('ABC-1');
  });
});

describe('time zones', () => {
  const time = (text: string) => Date.parse(text);

  it('knows offsets, also with summer time', () => {
    expect(offsetAt('Asia/Dhaka', time('2024-01-01T00:00:00Z'))).toBe(360);
    expect(offsetAt('Asia/Kathmandu', time('2024-01-01T00:00:00Z'))).toBe(345);
    expect(offsetAt('America/New_York', time('2024-01-01T00:00:00Z'))).toBe(-300);
    expect(offsetAt('America/New_York', time('2024-07-01T00:00:00Z'))).toBe(-240);
    expect(offsetLabel(345)).toBe('UTC+5:45');
    expect(offsetLabel(-300)).toBe('UTC−5');
  });

  it('converts there and back', () => {
    const moment = momentIn('Asia/Dhaka', '2024-07-01T18:30')!;
    expect(new Date(moment).toISOString()).toBe('2024-07-01T12:30:00.000Z');
    expect(wallTime('Europe/London', moment)).toBe('2024-07-01T13:30');
    // An hour after New York moved its clocks forward.
    expect(new Date(momentIn('America/New_York', '2024-03-10T03:30')!).toISOString()).toBe('2024-03-10T07:30:00.000Z');
    expect(momentIn('UTC', '')).toBeNull();
  });

  it('uses current city names', () => {
    expect(zoneLabel('Asia/Calcutta')).toBe('Kolkata (Asia)');
    expect(zoneLabel('America/Argentina/Salta')).toBe('Salta, Argentina (Americas)');
  });
});

describe('random choices', () => {
  it('stays in range and avoids repeats', () => {
    const list = randomNumbers(1, 6, 6, true);
    expect([...list].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(randomNumbers(1, 1000, 100, true)).size).toBe(100);
    expect(randomNumbers(-3, -3, 2, false)).toEqual([-3, -3]);
    expect(pickItems(['a', 'b', 'c'], 9).sort()).toEqual(['a', 'b', 'c']);
  });

  it('gives every item a fair chance', () => {
    const counts = [0, 0, 0, 0];
    for (let index = 0; index < 8000; index += 1) counts[pickItems([0, 1, 2, 3], 1)[0]] += 1;
    for (const count of counts) expect(Math.abs(count - 2000)).toBeLessThan(250);
  });

  it('explains impossible requests', () => {
    expect(() => randomNumbers(5, 1, 1, false)).toThrow('larger');
    expect(() => randomNumbers(1, 3, 4, true)).toThrow('only 3');
    expect(() => randomNumbers(1.5, 3, 1, true)).toThrow('whole');
  });
});

describe('time and typing', () => {
  it('writes durations', () => {
    expect(clock(0)).toBe('00:00');
    expect(clock(3_723_450, true)).toBe('1:02:03.45');
    expect(clock(59_999)).toBe('00:59');
  });

  it('scores typed words', () => {
    // Twelve correct characters including spaces in 12 seconds.
    expect(scoreTyping('one two four', 'one two four', 12)).toMatchObject({ speed: 12, accuracy: 100, correctWords: 3 });
    const partly = scoreTyping('one two three', 'one twu thr', 60);
    expect(partly).toMatchObject({ correctWords: 2, wrongWords: 1 });
    expect(partly.accuracy).toBeCloseTo((7 / 11) * 100);
    expect(scoreTyping('one', '', 60)).toMatchObject({ speed: 0, accuracy: 0 });
  });

  it('accepts Bangla typed with separate signs', () => {
    const text = passages.bn[0];
    expect(scoreTyping(text, text.normalize('NFD'), 60).accuracy).toBe(100);
  });
});
