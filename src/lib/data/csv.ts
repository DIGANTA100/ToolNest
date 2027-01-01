import { UserError } from '@/lib/errors';

export const delimiters = { ',': 'Comma', ';': 'Semicolon', '\t': 'Tab', '|': 'Vertical bar' } as const;
export type Delimiter = keyof typeof delimiters;

/** Reads text saved as UTF-8, UTF-16 or, for older programs, Windows-1252. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Splits text into rows, following RFC 4180: quotes protect separators and line breaks. */
function split(text: string, delimiter: string, maxRows = Infinity, sample = false): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let at = 0;
  const end = text.length;
  while (at < end) {
    let cell = '';
    if (text[at] === '"') {
      const opened = at;
      at += 1;
      for (;;) {
        const quote = text.indexOf('"', at);
        if (quote < 0) {
          // A sample may simply end in the middle of a long cell.
          if (sample) return rows;
          const line = text.slice(0, opened).split('\n').length;
          throw new UserError(`A quotation mark opened on line ${line} is never closed. Close it, or remove it if it belongs to the text.`);
        }
        cell += text.slice(at, quote);
        at = quote + 1;
        if (text[at] !== '"') break;
        cell += '"';
        at += 1;
      }
    }
    // Also covers text that follows a closing quote, which some programs write.
    let stop = at;
    while (stop < end && text[stop] !== delimiter && text[stop] !== '\n' && text[stop] !== '\r') stop += 1;
    cell += text.slice(at, stop);
    row.push(cell);
    at = stop;
    if (at < end && text[at] === delimiter) {
      at += 1;
      if (at === end) row.push('');
      continue;
    }
    if (text[at] === '\r' && text[at + 1] === '\n') at += 1;
    at += 1;
    rows.push(row);
    row = [];
    if (rows.length >= maxRows) return rows;
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

/** Picks the separator that cuts the first lines into the most even columns. */
export function detectDelimiter(text: string): Delimiter {
  const sample = text.slice(0, 64_000);
  let best: Delimiter = ',';
  let bestScore = 0;
  for (const delimiter of Object.keys(delimiters) as Delimiter[]) {
    const rows = split(sample, delimiter, 30, true).filter((row) => row.length > 1 || row[0] !== '');
    const width = rows[0]?.length ?? 0;
    if (width < 2) continue;
    const even = rows.filter((row) => row.length === width).length / rows.length;
    const score = even * 10 + Math.min(width, 20) / 20;
    if (score > bestScore) [best, bestScore] = [delimiter, score];
  }
  return best;
}

export interface CsvTable {
  rows: string[][];
  delimiter: Delimiter;
}

export function parseCsv(input: string, delimiter?: Delimiter): CsvTable {
  let text = input.replace(/^﻿/, '');
  // Excel writes the separator into the first line of some files.
  const hint = /^sep=(.)\r?\n/i.exec(text);
  if (hint) text = text.slice(hint[0].length);
  const hinted = hint && hint[1] in delimiters ? (hint[1] as Delimiter) : undefined;
  const chosen = delimiter ?? hinted ?? detectDelimiter(text);
  const rows = split(text, chosen);
  while (rows.length > 0 && rows.at(-1)!.every((cell) => cell === '')) rows.pop();
  if (rows.length === 0) throw new UserError('There is no data in this file.');
  return { rows, delimiter: chosen };
}

/** Numbers, and signs on their own, which many tables use for "nothing". */
const isHarmless = (text: string) => /^[+-]?[\d.,\s]+%?$|^[+-]+$/.test(text);

/**
 * Spreadsheet programs run a cell that starts with one of these signs as a
 * formula. A leading apostrophe makes them show it as text.
 */
export const guardFormula = (cell: string) => (/^[=+\-@\t\r]/.test(cell) && !isHarmless(cell) ? `'${cell}` : cell);

export interface CsvOptions {
  delimiter?: string;
  guard?: boolean;
  /** Excel needs this mark to recognise Bangla and other letters. */
  bom?: boolean;
}

export function writeCsv(rows: string[][], { delimiter = ',', guard = true, bom = true }: CsvOptions = {}): string {
  const quote = (raw: string) => {
    const cell = guard ? guardFormula(raw) : raw;
    const special = cell.includes(delimiter) || /["\r\n]|^\s|\s$/.test(cell);
    return special ? `"${cell.replaceAll('"', '""')}"` : cell;
  };
  return (bom ? '﻿' : '') + rows.map((row) => row.map(quote).join(delimiter)).join('\r\n') + '\r\n';
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Row numbers in sorted order. Numbers sort by value and empty cells go last. */
export function sortRows(rows: string[][], order: number[], column: number, descending: boolean): number[] {
  const values = new Map(order.map((index) => {
    const text = (rows[index][column] ?? '').trim();
    // 1,234.5 and 12,34,567 are numbers. 1,5 is left alone, because its meaning is unclear.
    const plain = /^-?\d{1,3}(,\d{2,3})*,\d{3}(\.\d+)?$/.test(text) ? text.replaceAll(',', '') : text;
    return [index, { text, number: plain !== '' && Number.isFinite(Number(plain)) ? Number(plain) : null }];
  }));
  return [...order].sort((a, b) => {
    const one = values.get(a)!;
    const two = values.get(b)!;
    if (one.text === '' || two.text === '') return one.text === two.text ? a - b : one.text === '' ? 1 : -1;
    const difference =
      one.number !== null && two.number !== null
        ? one.number - two.number
        : one.number !== null
          ? -1
          : two.number !== null
            ? 1
            : collator.compare(one.text, two.text);
    return (descending ? -difference : difference) || a - b;
  });
}

export function findRows(rows: string[][], query: string): number[] {
  const wanted = query.trim().toLocaleLowerCase();
  const all = rows.map((_, index) => index);
  if (!wanted) return all;
  return all.filter((index) => rows[index].some((cell) => cell.toLocaleLowerCase().includes(wanted)));
}
