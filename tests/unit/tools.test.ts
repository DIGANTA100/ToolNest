import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { between, dayNumber, nextBirthday, parseDay, weekdayName, workingDays, type Day } from '@/lib/calc/dates';
import { addPercent, asPercent, formatNumber, percentChange, percentOf, readNumber } from '@/lib/calc/numbers';
import { convertUnit, unitGroups } from '@/lib/calc/units';
import { JsonError, parseJson, printJson, repeatedKeys } from '@/lib/dev/json';
import { characterSets, makePassword, passwordBits, randomBelow } from '@/lib/dev/password';
import { moveBox, resizeBox, startBox, wholePixels } from '@/lib/image/crop';
import { newSize } from '@/lib/image/resize';
import { caseStyles } from '@/lib/text/case';
import { compareTexts, countChanges } from '@/lib/text/compare';
import { contactText, linkText, makeQr, scanWarning, wifiText } from '@/lib/utility/qr';

const day = (text: string) => parseDay(text) as Day;

describe('dates', () => {
  it('rejects dates that do not exist', () => {
    expect(parseDay('2023-02-29')).toBeNull();
    expect(parseDay('2024-02-29')).not.toBeNull();
    expect(parseDay('')).toBeNull();
  });

  it('works out years, months and days', () => {
    expect(between(day('2000-05-15'), day('2024-05-14'))).toEqual({ years: 23, months: 11, days: 29 });
    expect(between(day('2000-05-15'), day('2024-05-15'))).toEqual({ years: 24, months: 0, days: 0 });
    expect(between(day('2024-01-31'), day('2024-03-01'))).toEqual({ years: 0, months: 1, days: 1 });
    expect(between(day('2024-02-29'), day('2025-02-28'))).toEqual({ years: 0, months: 11, days: 30 });
  });

  it('counts days across leap years', () => {
    expect(dayNumber(day('2024-03-01')) - dayNumber(day('2024-02-28'))).toBe(2);
    expect(dayNumber(day('2100-03-01')) - dayNumber(day('2100-02-28'))).toBe(1);
    expect(weekdayName(day('1971-12-16'))).toBe('Thursday');
    expect(weekdayName(day('1952-02-21'))).toBe('Thursday');
  });

  it('finds the next birthday', () => {
    expect(nextBirthday(day('2000-05-15'), day('2024-05-15'))).toMatchObject({ inDays: 0, turns: 24 });
    expect(nextBirthday(day('2000-05-15'), day('2024-12-31'))).toMatchObject({ inDays: 135, turns: 25 });
    expect(nextBirthday(day('2004-02-29'), day('2025-01-01')).date).toEqual(day('2025-03-01'));
    expect(nextBirthday(day('2024-05-15'), day('2024-05-15'))).toMatchObject({ turns: 1, inDays: 365 });
  });

  it('counts working days for different weekends', () => {
    // Monday 3 June 2024 to Monday 10 June 2024
    expect(workingDays(day('2024-06-03'), day('2024-06-10'), [0, 6])).toBe(5);
    expect(workingDays(day('2024-06-03'), day('2024-06-10'), [0, 6], true)).toBe(6);
    expect(workingDays(day('2024-06-06'), day('2024-06-09'), [5, 6])).toBe(1);
  });
});

describe('numbers', () => {
  it('formats without rounding noise', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
    expect(formatNumber(1234567.891)).toBe('1,234,567.891');
    expect(formatNumber(1e20)).toBe('1 × 10^20');
    expect(formatNumber(NaN)).toBe('–');
  });

  it('reads what people type', () => {
    expect(readNumber('1,250.5')).toBe(1250.5);
    expect(readNumber('১২৩')).toBe(123);
    expect(readNumber(' 15% ')).toBe(15);
    expect(readNumber('')).toBeNull();
    expect(readNumber('12a')).toBeNull();
  });

  it('calculates percentages', () => {
    expect(percentOf(15, 200)).toBe(30);
    expect(asPercent(30, 200)).toBe(15);
    expect(asPercent(1, 0)).toBeNull();
    expect(percentChange(80, 100)).toBe(25);
    expect(percentChange(-10, -5)).toBe(50);
    expect(percentChange(0, 5)).toBeNull();
    expect(addPercent(200, -10)).toBe(180);
  });
});

describe('units', () => {
  const convert = (group: string, value: number, from: string, to: string) => {
    const { units } = unitGroups.find((item) => item.id === group)!;
    return convertUnit(value, units.find((item) => item.id === from)!, units.find((item) => item.id === to)!);
  };

  it.each([
    ['length', 1, 'mi', 'km', 1.609344],
    ['length', 12, 'in', 'ft', 1],
    ['weight', 1, 'kg', 'lb', 2.2046226218],
    ['temperature', 100, 'c', 'f', 212],
    ['temperature', -40, 'f', 'c', -40],
    ['temperature', 0, 'k', 'c', -273.15],
    ['area', 1, 'bigha', 'katha', 20],
    ['area', 1, 'acre', 'decimal', 100],
    ['volume', 1, 'gal', 'cup', 16],
    ['speed', 100, 'kmh', 'mph', 62.137119224],
    ['data', 1, 'gib', 'mib', 1024],
  ])('%s: %d %s in %s', (group, value, from, to, expected) => {
    expect(convert(group, value, from, to)).toBeCloseTo(expected, 8);
  });

  it('has a valid starting pair in every group', () => {
    for (const { units, start } of unitGroups) for (const id of start) expect(units.some((unit) => unit.id === id)).toBe(true);
  });
});

describe('JSON', () => {
  const format = (text: string, indent = '  ') => printJson(parseJson(text), indent);
  const failure = (text: string) => {
    try {
      parseJson(text);
    } catch (error) {
      return error as JsonError;
    }
    throw new Error('should have failed');
  };

  it('prints the same way as JSON.stringify', () => {
    const value = { a: [1, 2.5, -3e10, { b: null, c: [] }], text: 'লেখা "q" \\ \n', empty: {}, yes: true };
    for (const indent of ['', '  ', '\t']) {
      expect(format(JSON.stringify(value), indent)).toBe(JSON.stringify(value, null, indent));
    }
  });

  it('never changes long numbers', () => {
    expect(format('{"id":12345678901234567890,"n":1.10}', '')).toBe('{"id":12345678901234567890,"n":1.10}');
  });

  it('agrees with JSON.parse about what is valid', () => {
    const samples = [
      '1', '-0', '01', '1.', '.5', '+1', '1e5', '1e', 'true', 'tru', '"a"', '"a', '"\\x"', '"\\u12G4"', '"\t"', '[1,]', '[,1]',
      '{"a":1,}', '{a:1}', "{'a':1}", '{"a" 1}', '[1 2]', '[', '{}{}', '', ' [ ] ', '{"a":{"b":[]}}', 'NaN', '-', '"\\ud83d"', '1-2',
    ];
    for (const sample of samples) {
      const accepts = (parse: (text: string) => unknown) => {
        try {
          parse(sample);
          return true;
        } catch {
          return false;
        }
      };
      expect(accepts(parseJson), sample).toBe(accepts(JSON.parse));
    }
  });

  it('points at the mistake', () => {
    expect(failure('{\n  "a": 1,\n  "b": tru\n}')).toMatchObject({ line: 3, column: 8 });
    expect(failure('{"a": 1,}')).toMatchObject({ line: 1, column: 8 });
    expect(failure("{'a': 1}").message).toContain('double quote');
    expect(failure('[1, 2').message).toContain('never closed');
    expect(failure('[True]').message).toContain('Use true, false or null');
  });

  it('sorts keys and finds repeated ones', () => {
    expect(printJson(parseJson('{"b":1,"a":{"d":1,"c":2}}'), '', true)).toBe('{"a":{"c":2,"d":1},"b":1}');
    expect(repeatedKeys(parseJson('[{"a":1,"a":2},{"b":1}]'))).toEqual(['"a"']);
  });

  it('stops at extreme nesting instead of crashing', () => {
    expect(failure('['.repeat(100_000)).message).toContain('nested too deeply');
  });
});

describe('passwords', () => {
  const all = { length: 16, sets: ['lower', 'upper', 'digits', 'symbols'] as const };

  it('includes every chosen kind and nothing else', () => {
    for (let run = 0; run < 200; run += 1) {
      const password = makePassword({ length: 8, sets: ['lower', 'digits'], avoidLookalikes: false });
      expect(password).toMatch(/^(?=.*[a-z])(?=.*\d)[a-z\d]{8}$/);
    }
  });

  it('can leave out characters that look alike', () => {
    const options = { ...all, sets: [...all.sets], length: 128, avoidLookalikes: true };
    expect(makePassword(options)).not.toMatch(/[Il1O0o|S5B8Z2]/);
  });

  it('explains bad options', () => {
    expect(() => makePassword({ length: 12, sets: [], avoidLookalikes: false })).toThrow('at least one');
    expect(() => makePassword({ length: 3, sets: ['lower'], avoidLookalikes: false })).toThrow('between 6 and 128');
  });

  it('picks numbers evenly', () => {
    const counts = Array<number>(10).fill(0);
    for (let run = 0; run < 20_000; run += 1) counts[randomBelow(10)] += 1;
    expect(Math.min(...counts)).toBeGreaterThan(1750);
    expect(Math.max(...counts)).toBeLessThan(2250);
  });

  it('measures strength', () => {
    expect(passwordBits({ length: 10, sets: ['digits'], avoidLookalikes: false })).toBe(33);
    expect(new Set(Object.values(characterSets).join('')).size).toBe(Object.values(characterSets).join('').length);
  });
});

describe('letter case', () => {
  const convert = (style: keyof typeof caseStyles, text: string) => caseStyles[style].convert(text);

  it.each([
    ['sentence', 'HELLO WORLD. how are you? i am FINE', 'Hello world. How are you? I am fine'],
    ['title', 'the lord of the rings', 'The Lord of the Rings'],
    ['capital', "don't stop", "Don't Stop"],
    ['toggle', 'Hello', 'hELLO'],
    ['camel', 'my variable name', 'myVariableName'],
    ['pascal', 'my-variable_name', 'MyVariableName'],
    ['snake', 'parseHTMLString 2', 'parse_html_string_2'],
    ['kebab', "What's New?", 'whats-new'],
    ['constant', 'maxValue\nminValue', 'MAX_VALUE\nMIN_VALUE'],
  ] as const)('%s', (style, input, output) => {
    expect(convert(style, input)).toBe(output);
  });

  it('leaves Bangla alone', () => {
    for (const style of ['upper', 'lower', 'sentence', 'title', 'toggle'] as const) {
      expect(convert(style, 'আমার বাংলা')).toBe('আমার বাংলা');
    }
  });
});

describe('text compare', () => {
  const options = { by: 'words', ignoreCase: false, ignoreSpaces: false } as const;

  it('finds changed words', () => {
    const parts = compareTexts('the quick fox', 'the slow fox', options)!;
    expect(parts).toEqual([
      { type: 'same', text: 'the ' },
      { type: 'removed', text: 'quick' },
      { type: 'added', text: 'slow' },
      { type: 'same', text: ' fox' },
    ]);
    expect(countChanges(parts)).toEqual({ added: 1, removed: 1 });
  });

  it('keeps Bangla words whole', () => {
    const parts = compareTexts('আমি বাংলাদেশি', 'আমি বাঙালি', options)!;
    expect(parts.filter((part) => part.type !== 'same').map((part) => part.text)).toEqual(['বাংলাদেশি', 'বাঙালি']);
  });

  it('can ignore case, spaces and Windows line ends', () => {
    const same = (a: string, b: string, more: object) => compareTexts(a, b, { ...options, ...more })!.every((part) => part.type === 'same');
    expect(same('Hello', 'hello', { ignoreCase: true })).toBe(true);
    expect(same('a  b', 'a b', { ignoreSpaces: true })).toBe(true);
    expect(same(' a\nb', 'a \nb', { by: 'lines', ignoreSpaces: true })).toBe(true);
    expect(same('a\r\nb', 'a\nb', { by: 'lines' })).toBe(true);
  });
});

describe('resize', () => {
  it('keeps the shape of the picture', () => {
    expect(newSize(4000, 3000, { mode: 'pixels', width: 800, keepRatio: true })).toEqual({ width: 800, height: 600 });
    expect(newSize(4000, 3000, { mode: 'pixels', width: 800, height: 300, keepRatio: true })).toEqual({ width: 400, height: 300 });
    expect(newSize(4000, 3000, { mode: 'pixels', width: 800, height: 300, keepRatio: false })).toEqual({ width: 800, height: 300 });
    expect(newSize(4000, 3000, { mode: 'percent', percent: 25, keepRatio: true })).toEqual({ width: 1000, height: 750 });
  });

  it('explains impossible sizes', () => {
    expect(() => newSize(100, 100, { mode: 'pixels', keepRatio: true })).toThrow('Enter a width');
    expect(() => newSize(100, 100, { mode: 'percent', percent: 0, keepRatio: true })).toThrow('between 1 and 500');
    expect(() => newSize(9000, 9000, { mode: 'percent', percent: 200, keepRatio: true })).toThrow('longest side');
  });
});

describe('crop box', () => {
  const bounds = { width: 1000, height: 600 };

  it('starts with the largest centred box', () => {
    expect(startBox(bounds, 1)).toEqual({ x: 200, y: 0, width: 600, height: 600 });
    expect(startBox(bounds, null)).toEqual({ x: 0, y: 0, width: 1000, height: 600 });
  });

  it('stays inside the picture', () => {
    const box = { x: 100, y: 100, width: 200, height: 200 };
    expect(moveBox(box, 5000, -5000, bounds)).toMatchObject({ x: 800, y: 0 });
    expect(resizeBox(box, 'se', 5000, 5000, bounds, null)).toEqual({ x: 100, y: 100, width: 900, height: 500 });
    expect(resizeBox(box, 'nw', 5000, 5000, bounds, null)).toEqual({ x: 290, y: 290, width: 10, height: 10 });
  });

  it('keeps the ratio for every handle', () => {
    const box = { x: 300, y: 200, width: 200, height: 100 };
    for (const handle of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const) {
      for (const [dx, dy] of [[40, 25], [-60, -90], [900, 900], [-900, -900]]) {
        const next = resizeBox(box, handle, dx, dy, bounds, 2);
        expect(next.width / next.height).toBeCloseTo(2);
        expect(next.x).toBeGreaterThanOrEqual(-1e-9);
        expect(next.y).toBeGreaterThanOrEqual(-1e-9);
        expect(next.x + next.width).toBeLessThanOrEqual(1000 + 1e-9);
        expect(next.y + next.height).toBeLessThanOrEqual(600 + 1e-9);
      }
    }
  });

  it('rounds to whole pixels inside the picture', () => {
    expect(wholePixels({ x: 999.7, y: 0.4, width: 0.2, height: 599.9 }, bounds)).toEqual({ x: 999, y: 0, width: 1, height: 600 });
  });
});

describe('QR codes', () => {
  /** Draws the code and reads it back with a separate library. */
  function scan(text: string, correction: 'L' | 'H' = 'L'): string | undefined {
    const grid = makeQr(text, correction);
    const scale = 4;
    const size = (grid.length + 8) * scale;
    const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (grid[Math.floor(y / scale) - 4]?.[Math.floor(x / scale) - 4]) pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
      }
    }
    return jsQR(pixels, size, size)?.data;
  }

  it('can be read back', () => {
    expect(scan('https://example.com/?q=1')).toBe('https://example.com/?q=1');
    expect(scan('আমার সোনার বাংলা', 'H')).toBe('আমার সোনার বাংলা');
    expect(scan('x'.repeat(1200))).toBe('x'.repeat(1200));
  });

  it('refuses too much text', () => {
    expect(() => makeQr('x'.repeat(3000), 'L')).toThrow('too much text');
    expect(() => makeQr('', 'L')).toThrow('Enter something');
  });

  it('escapes Wi-Fi details', () => {
    expect(wifiText({ name: 'My;Net', password: 'a:b"c\\', security: 'WPA', hidden: true })).toBe('WIFI:T:WPA;S:My\\;Net;P:a\\:b\\"c\\\\;H:true;;');
    expect(wifiText({ name: 'Cafe', password: 'ignored', security: 'nopass', hidden: false })).toBe('WIFI:T:nopass;S:Cafe;;');
    expect(() => wifiText({ name: 'Cafe', password: '', security: 'WPA', hidden: false })).toThrow('password');
  });

  it('writes contacts and links', () => {
    const card = contactText({ first: 'Rahim', last: 'Uddin', phone: '+8801700000000', email: '', company: 'A, B', website: '' });
    expect(card).toContain('N:Uddin;Rahim;;;');
    expect(card).toContain('ORG:A\\, B');
    expect(card).not.toContain('EMAIL');
    expect(linkText('example.com/a')).toBe('https://example.com/a');
    expect(linkText('mailto:a@b.co')).toBe('mailto:a@b.co');
    expect(() => linkText('not a link')).toThrow('not a web address');
  });

  it('warns about colours that will not scan', () => {
    expect(scanWarning('#000000', '#ffffff')).toBeNull();
    expect(scanWarning('#888888', '#aaaaaa')).toContain('too close');
    expect(scanWarning('#ffffff', '#000000')).toContain('lighter than the background');
  });
});
