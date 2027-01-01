import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { UserError } from '@/lib/errors';

/* ---------- Reading ---------- */

const MAX_UNPACKED = 600 * 1024 * 1024;

type XmlEvent =
  | { type: 'open'; name: string; attributes: string; empty: boolean }
  | { type: 'close'; name: string }
  | { type: 'text'; text: string };

/** Walks through XML without building a tree, so large sheets fit in memory. */
function* scanXml(xml: string): Generator<XmlEvent> {
  const pattern = /<!--[^]*?-->|<\?[^]*?\?>|<!\[CDATA\[([^]*?)\]\]>|<(\/?)([^\s/>]+)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>|([^<]+)/g;
  const local = (name: string) => name.slice(name.indexOf(':') + 1);
  for (const [, cdata, closing, name, attributes, empty, text] of xml.matchAll(pattern)) {
    if (text !== undefined) yield { type: 'text', text: unescapeXml(text) };
    else if (cdata !== undefined) yield { type: 'text', text: cdata };
    else if (closing) yield { type: 'close', name: local(name) };
    else if (name) yield { type: 'open', name: local(name), attributes, empty: !!empty };
  }
}

const entities: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

const unescapeXml = (text: string) =>
  text.includes('&')
    ? text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, decimal, name) =>
        hex ? String.fromCodePoint(parseInt(hex, 16)) : decimal ? String.fromCodePoint(Number(decimal)) : (entities[name] ?? all),
      )
    : text;

/** Excel writes control characters such as line breaks as _x000D_. */
const unescapeCell = (text: string) =>
  text.includes('_x') ? text.replace(/_x([0-9a-f]{4})_/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))) : text;

function attribute(attributes: string, name: string): string | undefined {
  const match = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return match ? unescapeXml(match[1] ?? match[2]) : undefined;
}

/** Built-in number formats that show a date or a time. */
const builtInDates = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

type NumberStyle = 'number' | 'date' | 'duration';

function styleOf(id: number, custom: Map<number, string>): NumberStyle {
  const code = custom.get(id);
  if (code === undefined) return id === 46 ? 'duration' : builtInDates.has(id) ? 'date' : 'number';
  if (/\[(h+|m+|s+)\]/i.test(code)) return 'duration';
  const plain = code.replace(/"[^"]*"|\\.|_.|\*.|\[[^\]]*\]/g, '').split(';')[0];
  return /[ymdhs]/i.test(plain) && !/general/i.test(plain) ? 'date' : 'number';
}

const two = (value: number) => String(value).padStart(2, '0');

export function serialToText(serial: number, style: NumberStyle, from1904 = false): string {
  const seconds = Math.round(serial * 86_400);
  const clock = (total: number) => `${two(Math.floor(total / 3600))}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
  if (style === 'duration') return `${seconds < 0 ? '-' : ''}${clock(Math.abs(seconds))}`;
  if (serial >= 0 && serial < 1 && !from1904) return clock(seconds);
  // Excel believes that 1900 was a leap year, so early dates are off by one.
  const epoch = from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
  const date = new Date(epoch + seconds * 1000);
  if (Number.isNaN(date.getTime())) return String(serial);
  const text = date.toISOString();
  return seconds % 86_400 === 0 ? text.slice(0, 10) : `${text.slice(0, 10)} ${text.slice(11, 19)}`;
}

/** Removes the noise of binary fractions: 0.30000000000000004 becomes 0.3. */
const plainNumber = (raw: string) => {
  const value = Number(raw);
  return Number.isFinite(value) ? String(Number(value.toPrecision(15))) : raw;
};

/** "BC12" is column 54, counted from zero. */
function columnOf(reference: string): number {
  let column = 0;
  for (const char of reference) {
    const code = char.charCodeAt(0) & ~32;
    if (code < 65 || code > 90) break;
    column = column * 26 + code - 64;
  }
  return column - 1;
}

export interface Workbook {
  /** Visible sheets in the order of their tabs. */
  names: string[];
  read: (index: number) => string[][];
}

export function openWorkbook(bytes: Uint8Array): Workbook {
  const damaged = () => new UserError('This Excel file is damaged or incomplete, so it can’t be opened.');
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) {
    throw new UserError('This is an old .xls file, or it is protected with a password. Open it in Excel, remove the password and save it as .xlsx.');
  }
  let files: Record<string, Uint8Array>;
  let unpacked = 0;
  try {
    files = unzipSync(bytes, {
      filter(file) {
        if (!/\.(xml|rels)$/i.test(file.name)) return false;
        unpacked += file.originalSize;
        if (unpacked > MAX_UNPACKED) throw new UserError('This workbook is too large to open in a browser. Split it into smaller files.');
        return true;
      },
    });
  } catch (error) {
    throw error instanceof UserError ? error : damaged();
  }
  const byPath = new Map(Object.entries(files).map(([name, data]) => [name.toLowerCase().replace(/^\//, ''), data]));
  const text = (path: string) => {
    const data = byPath.get(path.toLowerCase());
    return data ? strFromU8(data) : null;
  };
  const workbook = text('xl/workbook.xml');
  if (!workbook) throw damaged();

  const targets = new Map<string, string>();
  for (const event of scanXml(text('xl/_rels/workbook.xml.rels') ?? '')) {
    if (event.type !== 'open' || event.name !== 'Relationship') continue;
    const target = attribute(event.attributes, 'Target') ?? '';
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    targets.set(attribute(event.attributes, 'Id') ?? '', path.replace(/[^/]+\/\.\.\//g, ''));
  }

  const sheets: { name: string; path: string }[] = [];
  let from1904 = false;
  for (const event of scanXml(workbook)) {
    if (event.type !== 'open') continue;
    if (event.name === 'workbookPr') from1904 = /^(1|true)$/.test(attribute(event.attributes, 'date1904') ?? '');
    if (event.name !== 'sheet' || /hidden/i.test(attribute(event.attributes, 'state') ?? '')) continue;
    const id = /(?:^|\s)\w+:id\s*=\s*["']([^"']*)["']/.exec(event.attributes)?.[1] ?? '';
    const path = targets.get(id);
    if (path && byPath.has(path.toLowerCase()) && /worksheets/i.test(path)) sheets.push({ name: attribute(event.attributes, 'name') ?? 'Sheet', path });
  }
  if (sheets.length === 0) throw new UserError('This workbook has no visible sheet with cells.');

  const styles: NumberStyle[] = [];
  const custom = new Map<number, string>();
  let inCells = false;
  for (const event of scanXml(text('xl/styles.xml') ?? '')) {
    if (event.type === 'text') continue;
    if (event.name === 'cellXfs') inCells = event.type === 'open' && !event.empty;
    if (event.type !== 'open') continue;
    if (event.name === 'numFmt') custom.set(Number(attribute(event.attributes, 'numFmtId')), attribute(event.attributes, 'formatCode') ?? '');
    if (event.name === 'xf' && inCells) styles.push(styleOf(Number(attribute(event.attributes, 'numFmtId') ?? 0), custom));
  }

  const shared: string[] = [];
  let entry = '';
  let inText = false;
  let phonetic = false;
  for (const event of scanXml(text('xl/sharedStrings.xml') ?? '')) {
    if (event.type === 'text') {
      if (inText && !phonetic) entry += event.text;
      continue;
    }
    if (event.name === 'rPh') phonetic = event.type === 'open' && !event.empty;
    if (event.name === 't') inText = event.type === 'open' && !event.empty;
    if (event.name === 'si') {
      if (event.type === 'open') entry = '';
      if (event.type === 'close' || event.empty) shared.push(unescapeCell(entry));
    }
  }

  return {
    names: sheets.map((sheet) => sheet.name),
    read(index) {
      const rows: string[][] = [];
      let row: string[] = [];
      let column = -1;
      let kind = '';
      let style: NumberStyle = 'number';
      let value = '';
      let reading = false;
      let phoneticPart = false;
      for (const event of scanXml(text(sheets[index].path)!)) {
        if (event.type === 'text') {
          if (reading) value += event.text;
          continue;
        }
        if (event.type === 'open') {
          if (event.name === 'row') {
            const number = Number(attribute(event.attributes, 'r') ?? rows.length + 1);
            // Rows without any cell are left out of the file.
            while (rows.length < number - 1) rows.push([]);
            row = [];
            rows.push(row);
            column = -1;
          } else if (event.name === 'c') {
            const reference = attribute(event.attributes, 'r');
            column = reference ? columnOf(reference) : column + 1;
            kind = attribute(event.attributes, 't') ?? 'n';
            style = styles[Number(attribute(event.attributes, 's') ?? 0)] ?? 'number';
            value = '';
          } else if ((event.name === 'v' || event.name === 't') && !event.empty) reading = !phoneticPart;
          else if (event.name === 'rPh') phoneticPart = !event.empty;
          continue;
        }
        if (event.name === 'v' || event.name === 't') reading = false;
        if (event.name === 'rPh') phoneticPart = false;
        if (event.name !== 'c' || value === '') continue;
        while (row.length < column) row.push('');
        if (kind === 's') row[column] = shared[Number(value)] ?? '';
        else if (kind === 'b') row[column] = value === '1' ? 'TRUE' : 'FALSE';
        else if (kind === 'n') row[column] = style === 'number' ? plainNumber(value) : serialToText(Number(value), style, from1904);
        else row[column] = unescapeCell(value);
      }
      while (rows.length > 0 && rows.at(-1)!.every((cell) => cell === '')) rows.pop();
      const width = rows.reduce((most, cells) => Math.max(most, cells.length), 0);
      for (const cells of rows) while (cells.length < width) cells.push('');
      return rows;
    },
  };
}

/* ---------- Writing ---------- */

const escapeXml = (text: string) =>
  text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function columnName(index: number): string {
  let name = '';
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}

/**
 * Numbers that Excel would change stay text: phone numbers with a leading
 * zero, and numbers of more than 15 digits such as card or ID numbers.
 */
export function isPlainNumber(text: string): boolean {
  if (!/^-?(0|[1-9]\d*)(\.\d+)?$/.test(text)) return false;
  return text.replace(/\D/g, '').length <= 15;
}

const MAX_PLACES = 10;

/** Digits after the point when the last one is 0. Excel would show 12.50 as 12.5 without a format. */
const endingZeros = (text: string) => /\.(\d*0)$/.exec(text)?.[1].length ?? 0;

function dateSerial(text: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const valid = new Date(time).toISOString().slice(0, 10) === text;
  return valid && time >= Date.UTC(1900, 2, 1) ? time / 86_400_000 + 25_569 : null;
}

export interface SheetInput {
  name: string;
  rows: string[][];
}

export interface XlsxOptions {
  /** Store numbers and ISO dates as such instead of as text. */
  types: boolean;
  /** Make the first row bold and keep it in view. */
  header: boolean;
}

/** Tab names: at most 31 characters, some signs not allowed, none twice. */
export function sheetNames(wanted: string[]): string[] {
  const used = new Set<string>();
  return wanted.map((raw, index) => {
    const clean = raw.replace(/[[\]:*?/\\\u0000-\u001f]/g, ' ').replace(/^'+|'+$/g, '').trim() || `Sheet${index + 1}`;
    const cut = (length: number) => [...clean].join('').slice(0, length).trim();
    let name = cut(31);
    for (let number = 2; used.has(name.toLowerCase()); number += 1) name = `${cut(31 - ` (${number})`.length)} (${number})`;
    used.add(name.toLowerCase());
    return name;
  });
}

function sheetXml(rows: string[][], { types, header }: XlsxOptions): string {
  if (rows.length > 1_048_576) throw new UserError('This file has more than 1,048,576 rows, which is the most an Excel sheet can hold.');
  const widths: number[] = [];
  const body = rows.map((cells, y) => {
    if (cells.length > 16_384) throw new UserError('This file has more than 16,384 columns, which is the most an Excel sheet can hold.');
    const line = cells.map((cell, x) => {
      if (y < 200) widths[x] = Math.min(60, Math.max(widths[x] ?? 8, [...cell].length + 2));
      if (cell === '') return '';
      if (cell.length > 32_767) throw new UserError(`The cell in row ${y + 1}, column ${x + 1} has more than 32,767 characters, which is the most an Excel cell can hold.`);
      const place = `r="${columnName(x)}${y + 1}"`;
      const bold = header && y === 0;
      if (types && !bold) {
        const places = endingZeros(cell);
        if (isPlainNumber(cell) && places <= MAX_PLACES) return `<c ${place}${places ? ` s="${2 + places}"` : ''}><v>${cell}</v></c>`;
        const serial = dateSerial(cell);
        if (serial !== null) return `<c ${place} s="2"><v>${serial}</v></c>`;
      }
      return `<c ${place} t="inlineStr"${bold ? ' s="1"' : ''}><is><t xml:space="preserve">${escapeXml(cell)}</t></is></c>`;
    });
    return `<row r="${y + 1}">${line.join('')}</row>`;
  });
  const pane = header && rows.length > 1 ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '';
  const columns = widths.map((width, x) => `<col min="${x + 1}" max="${x + 1}" width="${width}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>${columns ? `<cols>${columns}</cols>` : ''}<sheetData>${body.join('')}</sheetData></worksheet>`;
}

const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const officeRelations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelations = 'http://schemas.openxmlformats.org/package/2006/relationships';
const mainNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

export function writeWorkbook(sheets: SheetInput[], options: XlsxOptions): Uint8Array {
  const names = sheetNames(sheets.map((sheet) => sheet.name));
  const numbers = sheets.map((_, index) => index + 1);
  const places = Array.from({ length: MAX_PLACES }, (_, index) => index + 1);
  const files: Record<string, string> = {
    '[Content_Types].xml': `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${numbers.map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${head}<Relationships xmlns="${packageRelations}"><Relationship Id="rId1" Type="${officeRelations}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${head}<workbook xmlns="${mainNamespace}" xmlns:r="${officeRelations}"><sheets>${numbers.map((n) => `<sheet name="${escapeXml(names[n - 1])}" sheetId="${n}" r:id="rId${n}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="${packageRelations}">${numbers.map((n) => `<Relationship Id="rId${n}" Type="${officeRelations}/worksheet" Target="worksheets/sheet${n}.xml"/>`).join('')}<Relationship Id="rId${numbers.length + 1}" Type="${officeRelations}/styles" Target="styles.xml"/></Relationships>`,
    // Styles: 0 is plain, 1 is bold, 2 is a date and the others show 1 to 10 digits after the point.
    'xl/styles.xml': `${head}<styleSheet xmlns="${mainNamespace}"><numFmts count="${1 + MAX_PLACES}"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/>${places.map((n) => `<numFmt numFmtId="${164 + n}" formatCode="0.${'0'.repeat(n)}"/>`).join('')}</numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${3 + MAX_PLACES}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>${places.map((n) => `<xf numFmtId="${164 + n}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  const zip: Zippable = {};
  for (const [path, content] of Object.entries(files)) zip[path] = strToU8(content);
  sheets.forEach((sheet, index) => (zip[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheetXml(sheet.rows, options))));
  return zipSync(zip, { level: 6 });
}
