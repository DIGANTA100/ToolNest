import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { columnNames, jsonToRows, rowsToJson } from '@/lib/data/convert';
import { decodeText, detectDelimiter, findRows, parseCsv, sortRows, writeCsv } from '@/lib/data/csv';
import { isPlainNumber, openWorkbook, serialToText, sheetNames, writeWorkbook } from '@/lib/data/xlsx';

describe('CSV', () => {
  it('reads quotes, separators and line breaks inside cells', () => {
    const { rows } = parseCsv('name,note\r\n"Rahim, Sr.","He said ""hi""\nand left"\r\nMina,\r\n');
    expect(rows).toEqual([['name', 'note'], ['Rahim, Sr.', 'He said "hi"\nand left'], ['Mina', '']]);
  });

  it('keeps quote marks in the middle of a cell and empty lines between rows', () => {
    expect(parseCsv('size,n\n5" pipe,2').rows[1]).toEqual(['5" pipe', '2']);
    expect(parseCsv('a,b\n\nc,d\n\n\n').rows).toEqual([['a', 'b'], [''], ['c', 'd']]);
  });

  it('reports a quote that is never closed', () => {
    expect(() => parseCsv('a,b\n1,"two\n3,4')).toThrow('opened on line 2');
    expect(() => parseCsv('﻿\n')).toThrow('no data');
  });

  it('finds the separator', () => {
    expect(detectDelimiter('a;b;c\n1,5;2,5;3,5')).toBe(';');
    expect(detectDelimiter('a\tb\n1, 2\t3')).toBe('\t');
    expect(detectDelimiter('one column\nonly')).toBe(',');
    expect(detectDelimiter(`a;b\n1;"${'x'.repeat(70_000)}"`)).toBe(';');
    expect(parseCsv('sep=|\na|b').rows).toEqual([['a', 'b']]);
  });

  it('reads other encodings', () => {
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x95, 0x09]))).toBe('ক');
    expect(decodeText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe('café');
    expect(decodeText(new TextEncoder().encode('বাংলা'))).toBe('বাংলা');
  });

  it('writes what it reads and disarms formulas', () => {
    const rows = [['a "b"', 'c,d', ' space'], ['line\nbreak', '-5', '']];
    expect(parseCsv(writeCsv(rows)).rows).toEqual(rows);
    expect(writeCsv([['=1+1', '-5.2', '+8801', '-', '@x', '-2+3']], { bom: false })).toBe("'=1+1,-5.2,+8801,-,'@x,'-2+3\r\n");
    expect(writeCsv([['=1']], { bom: false, guard: false })).toBe('=1\r\n');
  });

  it('sorts numbers by value and finds text', () => {
    const rows = [['10'], ['9'], [''], ['1,234'], ['abc'], ['-3']];
    const all = findRows(rows, '');
    expect(sortRows(rows, all, 0, false).map((index) => rows[index][0])).toEqual(['-3', '9', '10', '1,234', 'abc', '']);
    expect(sortRows(rows, all, 0, true).map((index) => rows[index][0])).toEqual(['abc', '1,234', '10', '9', '-3', '']);
    expect(findRows([['Dhaka'], ['Khulna']], 'dha')).toEqual([0]);
  });
});

describe('Excel files', () => {
  const rows = [
    ['id', 'phone', 'date', 'note'],
    ['7', '01711000000', '2024-02-29', 'ক & <b>\nline'],
    ['-0.25', '1234567890123456', '2024-02-30', ' space '],
  ];

  it('writes workbooks that it can read again', () => {
    const bytes = writeWorkbook([{ name: 'One', rows }, { name: 'one', rows: [['x']] }], { types: true, header: true });
    const book = openWorkbook(bytes);
    expect(book.names).toEqual(['One', 'one (2)']);
    expect(book.read(0)).toEqual(rows);
    const xml = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
    expect(xml).toContain('<c r="A2"><v>7</v></c>');
    expect(xml).toContain('<c r="C2" s="2"><v>45351</v></c>');
    const price = writeWorkbook([{ name: 'a', rows: [['h'], ['12.50']] }], { types: true, header: true });
    expect(strFromU8(unzipSync(price)['xl/worksheets/sheet1.xml'])).toContain('<c r="A2" s="4"><v>12.50</v></c>');
    // Phone and ID numbers would lose digits as numbers.
    expect(xml).toMatch(/r="B2" t="inlineStr"/);
    expect(xml).toMatch(/r="B3" t="inlineStr"/);
  });

  it('reads shared texts, dates, gaps and hidden sheets as Excel writes them', () => {
    const file = zipSync({
      'xl/workbook.xml': strToU8('<workbook xmlns:r="r"><sheets><sheet name="A &amp; B" sheetId="1" r:id="rId1"/><sheet name="secret" sheetId="2" state="hidden" r:id="rId2"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Target="/xl/worksheets/sheet2.xml" Id="rId2"/></Relationships>'),
      'xl/styles.xml': strToU8('<styleSheet><numFmts><numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="166" formatCode="[Red]0.00&quot;days&quot;"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="165"/><xf numFmtId="166"/></cellXfs></styleSheet>'),
      'xl/sharedStrings.xml': strToU8('<sst><si><t>plain</t></si><si><r><t>rich </t></r><r><t xml:space="preserve">text</t></r><rPh sb="0"><t>no</t></rPh></si><si/></sst>'),
      'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData><row r="2"><c r="B2" t="s"><v>1</v></c><c r="C2" s="1"><v>45351</v></c><c r="D2" s="2"><v>45351.75</v></c></row><row r="3"><c r="A3" t="b"><v>1</v></c><c r="B3"><f>0.1+0.2</f><v>0.30000000000000004</v></c><c r="C3" t="str"><f>A1</f><v>a&#10;b</v></c><c r="D3" s="3"><v>4</v></c></row></sheetData></worksheet>'),
      'xl/worksheets/sheet2.xml': strToU8('<worksheet/>'),
    });
    const book = openWorkbook(file);
    expect(book.names).toEqual(['A & B']);
    expect(book.read(0)).toEqual([
      ['', '', '', ''],
      ['', 'rich text', '2024-02-29', '2024-02-29 18:00:00'],
      ['TRUE', '0.3', 'a\nb', '4'],
    ]);
  });

  it('explains files it can not open', () => {
    expect(() => openWorkbook(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toThrow('old .xls');
    expect(() => openWorkbook(strToU8('PK nonsense'))).toThrow('damaged');
    expect(() => openWorkbook(zipSync({ 'word/document.xml': strToU8('<a/>') }))).toThrow('damaged');
  });

  it('knows dates, durations and numbers', () => {
    expect(serialToText(1, 'date')).toBe('1900-01-01');
    expect(serialToText(61, 'date')).toBe('1900-03-01');
    expect(serialToText(0.5, 'date')).toBe('12:00:00');
    expect(serialToText(1.5, 'duration')).toBe('36:00:00');
    expect(serialToText(0, 'date', true)).toBe('1904-01-01');
    expect(['0', '10.50', '-3', '007', '1e5', '1234567890123456', '.5'].map(isPlainNumber)).toEqual([true, true, true, false, false, false, false]);
    expect(sheetNames(["it's/a:test", '', 'x'.repeat(40)])).toEqual(["it's a test", 'Sheet2', 'x'.repeat(31)]);
  });
});

describe('CSV and JSON', () => {
  it('completes column names', () => {
    expect(columnNames(['a', 'a', ''], 4)).toEqual(['a', 'a_2', 'column3', 'column4']);
  });

  it('writes objects or lists', () => {
    const rows = [['id', 'name', '__proto__'], ['007', 'ক "x"', 'true'], ['1.50', '']];
    const typed = rowsToJson(rows, { header: true, types: true, indent: '  ' });
    expect(typed).toContain('"id": "007"');
    expect(typed).toContain('"id": 1.50');
    expect(JSON.parse(typed)[1].name).toBeNull();
    expect(typed).toBe(`[\n  {\n    "id": "007",\n    "name": "ক \\"x\\"",\n    "__proto__": true\n  },\n  {\n    "id": 1.50,\n    "name": null,\n    "__proto__": null\n  }\n]`);
    expect(rowsToJson(rows.slice(1), { header: false, types: false, indent: '' })).toBe('[["007","ক \\"x\\"","true"],["1.50",""]]');
  });

  it('flattens nested objects and keeps long numbers', () => {
    const source = '[{"id":12345678901234567890,"to":{"city":"Dhaka"},"tags":["a","b"]},{"id":2,"extra":null,"tags":[{"x":1}]}]';
    expect(jsonToRows(source, 'join').rows).toEqual([
      ['id', 'to.city', 'tags', 'extra'],
      ['12345678901234567890', 'Dhaka', 'a; b', ''],
      ['2', '', '[{"x":1}]', ''],
    ]);
    expect(jsonToRows(source, 'json').rows[1][2]).toBe('["a","b"]');
  });

  it('finds the list inside an object', () => {
    expect(jsonToRows('{"ok":true,"data":[{"a":1}]}', 'join')).toEqual({ rows: [['a'], ['1']], from: 'data', clash: false });
    expect(jsonToRows('{"a":1,"b":[1,2]}', 'join').rows).toEqual([['a', 'b'], ['1', '1; 2']]);
    expect(jsonToRows('[[1,"x"],[2,null]]', 'join').rows).toEqual([['1', 'x'], ['2', '']]);
    expect(jsonToRows('["x",2]', 'join').rows).toEqual([['value'], ['x'], ['2']]);
    expect(jsonToRows('{"a.b":1,"a":{"b":2}}', 'join').clash).toBe(true);
  });

  it('explains JSON without a table', () => {
    expect(() => jsonToRows('5', 'join')).toThrow('single value');
    expect(() => jsonToRows('[]', 'join')).toThrow('empty');
    expect(() => jsonToRows('[1,]', 'join')).toThrow('Line 1, column 3');
  });
});
