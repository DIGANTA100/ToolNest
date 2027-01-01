import { decodeText, findRows, parseCsv, sortRows, writeCsv, type Delimiter } from '@/lib/data/csv';
import { jsonToRows, rowsToJson, type ToJsonOptions } from '@/lib/data/convert';
import { openWorkbook, writeWorkbook, type XlsxOptions } from '@/lib/data/xlsx';
import { UserError } from '@/lib/errors';
import { serve } from './protocol';

const read = (file: Blob) => file.arrayBuffer().then((buffer) => new Uint8Array(buffer));
const widest = (rows: string[][]) => rows.reduce((most, row) => Math.max(most, row.length), 0);
const csvBlob = (rows: string[][], options: { delimiter: string; guard: boolean }) => new Blob([writeCsv(rows, options)], { type: 'text/csv' });

/** The table that the viewer has open. It stays here, so the page keeps running smoothly. */
let table: { header: string[]; rows: string[][]; order: number[] } | null = null;

serve({
  async csvFacts({ file, delimiter }: { file: Blob; delimiter?: Delimiter }) {
    const { rows, delimiter: used } = parseCsv(decodeText(await read(file)), delimiter);
    return { rows: rows.length, columns: widest(rows), delimiter: used };
  },

  async csvToExcel({ files, delimiter, options, join }: { files: { name: string; file: Blob }[]; delimiter?: Delimiter; options: XlsxOptions; join: boolean }, progress) {
    const sheets = [];
    for (const [index, { name, file }] of files.entries()) {
      progress((index / files.length) * 0.6, 'Reading…');
      sheets.push({ name, rows: parseCsv(decodeText(await read(file)), delimiter).rows });
    }
    progress(0.6, 'Writing…');
    return join ? [writeWorkbook(sheets, options)] : sheets.map((sheet) => writeWorkbook([sheet], options));
  },

  async excelSheets({ file }: { file: Blob }) {
    return openWorkbook(await read(file)).names;
  },

  async excelPreview({ file, sheet }: { file: Blob; sheet: number }) {
    const rows = openWorkbook(await read(file)).read(sheet);
    return { total: rows.length, columns: widest(rows), rows: rows.slice(0, 20) };
  },

  async excelToCsv({ file, sheets, options }: { file: Blob; sheets: number[]; options: { delimiter: string; guard: boolean } }, progress) {
    const book = openWorkbook(await read(file));
    return sheets.map((sheet, index) => {
      progress(index / sheets.length, `Reading “${book.names[sheet]}”…`);
      const rows = book.read(sheet);
      return { name: book.names[sheet], rows: rows.length, blob: rows.length > 0 ? csvBlob(rows, options) : null };
    });
  },

  async csvToJson({ text, delimiter, options }: { text: string; delimiter?: Delimiter; options: ToJsonOptions }) {
    const { rows } = parseCsv(text, delimiter);
    if (options.header && rows.length < 2) throw new UserError('There is only one row. Add rows below the column names, or switch off “The first row holds the names”.');
    return { text: rowsToJson(rows, options), count: options.header ? rows.length - 1 : rows.length };
  },

  async jsonToCsv({ text, lists, options }: { text: string; lists: 'join' | 'json'; options: { delimiter: string; guard: boolean } }) {
    const { rows, from, clash } = jsonToRows(text, lists);
    return { text: writeCsv(rows, { ...options, bom: false }), rows: rows.length, columns: widest(rows), from, clash };
  },

  async openTable({ file, delimiter, header }: { file: Blob; delimiter?: Delimiter; header: boolean }) {
    table = null;
    const { rows, delimiter: used } = parseCsv(decodeText(await read(file)), delimiter);
    const width = widest(rows);
    const first = header ? rows.shift()! : [];
    table = {
      header: Array.from({ length: width }, (_, index) => first[index]?.trim() || `Column ${index + 1}`),
      rows,
      order: rows.map((_, index) => index),
    };
    return { header: table.header, total: rows.length, delimiter: used };
  },

  async arrangeTable({ query, column, descending }: { query: string; column: number | null; descending: boolean }) {
    if (!table) throw new UserError('Open a file first.');
    const found = findRows(table.rows, query);
    table.order = column === null ? found : sortRows(table.rows, found, column, descending);
    return table.order.length;
  },

  async readTable({ from, count }: { from: number; count: number }) {
    if (!table) throw new UserError('Open a file first.');
    return table.order.slice(from, from + count).map((index) => ({ number: index + 1, cells: table!.rows[index] }));
  },

  async exportTable(options: { delimiter: string; guard: boolean; header: boolean }) {
    if (!table) throw new UserError('Open a file first.');
    const rows = table.order.map((index) => table!.rows[index]);
    return csvBlob(options.header ? [table.header, ...rows] : rows, options);
  },
});
