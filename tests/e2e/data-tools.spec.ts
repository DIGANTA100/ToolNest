import { unzipSync } from 'fflate';
import { openWorkbook, writeWorkbook } from '../../src/lib/data/xlsx';
import { addFiles, download, expect, firstDownload, openTool, runTool, test, textFile } from './helpers';

const people = 'name;phone;born\r\nমিনা;01711000000;2001-02-03\r\n"Rahim; Sr.";0044;1990-12-31\r\n';

test('CSV to Excel keeps zeros and joins files into sheets', async ({ page }) => {
  await openTool(page, '/data/csv-to-excel/');
  await addFiles(page, [textFile('people.csv', people, 'text/csv'), textFile('b.csv', 'a,b\n1,12345678901234567890', 'text/csv')]);
  await expect(page.locator('.file-row').first()).toContainText('3 rows, 3 columns, semicolon');
  await runTool(page);
  const file = await download(page, firstDownload(page));
  expect(file.name).toBe('tables.xlsx');
  const book = openWorkbook(new Uint8Array(file.bytes));
  expect(book.names).toEqual(['people', 'b']);
  expect(book.read(0)).toEqual([['name', 'phone', 'born'], ['মিনা', '01711000000', '2001-02-03'], ['Rahim; Sr.', '0044', '1990-12-31']]);
  expect(book.read(1)[1]).toEqual(['1', '12345678901234567890']);

  await page.getByLabel('Several files').selectOption('no');
  await runTool(page);
  await expect(page.locator('.result-row')).toHaveCount(2);
});

test('Excel to CSV previews and exports sheets', async ({ page }) => {
  const bytes = writeWorkbook(
    [
      { name: 'Sales', rows: [['item', 'n'], ['চা, দুধ', '5'], ['=1+1', '2024-01-31']] },
      { name: 'Empty', rows: [] },
      { name: 'Two', rows: [['x']] },
    ],
    { types: true, header: true },
  );
  await openTool(page, '/data/excel-to-csv/');
  await addFiles(page, { name: 'book.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
  await expect(page.locator('[data-facts]')).toHaveText('3 rows and 2 columns.');
  await expect(page.locator('.preview td').nth(2)).toHaveText('চা, দুধ');
  await runTool(page);
  const file = await download(page, firstDownload(page));
  expect(file.name).toBe('book-Sales.csv');
  expect(file.bytes.toString('utf8')).toBe("﻿item,n\r\n\"চা, দুধ\",5\r\n'=1+1,2024-01-31\r\n");
  await page.getByLabel('Sheet', { exact: true }).selectOption('1');
  await expect(page.locator('[data-facts]')).toHaveText('This sheet is empty.');
  await page.getByLabel('Sheet', { exact: true }).selectOption('all');
  await runTool(page);
  await expect(page.locator('.result-row')).toHaveCount(2);
  await expect(page.locator('[data-result]')).toContainText('1 empty sheet left out');
  const zip = await download(page, page.locator('[data-download-zip]'));
  expect(Buffer.from(unzipSync(new Uint8Array(zip.bytes))['book-Two.csv']).toString('utf8')).toBe('﻿x\r\n');
});

test('Excel to CSV explains old files', async ({ page }) => {
  await openTool(page, '/data/excel-to-csv/');
  await addFiles(page, { name: 'old.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3]) });
  await expect(page.locator('.file-row')).toContainText('old .xls file');
  await expect(page.locator('[data-run]')).toBeDisabled();
});

test('CSV to JSON and back', async ({ page }) => {
  await page.goto('/data/csv-to-json/');
  await page.getByLabel('Your CSV').fill('id,name,ok\n1,"Mina, A",true\n007,,x');
  await page.getByRole('button', { name: 'Convert to JSON' }).click();
  await expect(page.locator('[data-status]')).toHaveText('2 rows converted.');
  const expected = [
    { id: 1, name: 'Mina, A', ok: true },
    { id: '007', name: null, ok: 'x' },
  ];
  expect(JSON.parse((await page.locator('[data-text]').textContent())!)).toEqual(expected);
  await page.getByLabel(/Write numbers/).uncheck();
  await expect(page.locator('[data-text]')).toContainText('"id": "1"');
  await page.getByLabel('Your CSV').fill('a,"b');
  await page.getByRole('button', { name: 'Convert to JSON' }).click();
  await expect(page.locator('[data-status]')).toContainText('never closed');

  await page.goto('/data/json-to-csv/');
  await page.locator('[data-file]').setInputFiles(textFile('api.json', '{"page":1,"items":[{"id":12345678901234567890,"to":{"city":"ঢাকা"}},{"id":2,"tags":["a","b"]}]}'));
  await expect(page.locator('[data-status]')).toContainText('3 lines and 3 columns. The list “items” was used');
  const file = await download(page, page.getByRole('button', { name: 'Download' }));
  expect(file.name).toBe('api.csv');
  expect(file.bytes.toString('utf8')).toBe('﻿id,to.city,tags\r\n12345678901234567890,ঢাকা,\r\n2,,a; b\r\n');
  await page.getByLabel('Your JSON').fill('[{"a":1},]');
  await page.getByRole('button', { name: 'Convert to CSV' }).click();
  await expect(page.locator('[data-status]')).toContainText('Line 1, column 9');
});

test('CSV Viewer searches, sorts and turns pages of a large file', async ({ page }) => {
  await page.goto('/data/csv-viewer/');
  const lines = ['id,city,amount'];
  for (let index = 1; index <= 60_000; index += 1) lines.push(`${index},${index % 7 === 0 ? 'Khulna' : 'Dhaka'},${(index * 7919) % 100_003}`);
  await page.locator('[data-file]').setInputFiles(textFile('big.csv', lines.join('\n'), 'text/csv'));
  await expect(page.locator('[data-facts]')).toHaveText('60,000 rows, 3 columns', { timeout: 20_000 });
  await expect(page.locator('tbody tr')).toHaveCount(100);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-position]')).toHaveText('101–200 of 60,000');
  await expect(page.locator('tbody tr').first()).toContainText('101');

  await page.getByLabel('Search in all columns').fill('khulna');
  await expect(page.locator('[data-position]')).toHaveText('1–100 of 8,571 found');
  const amounts = lines.slice(1).map((line) => line.split(',')).filter((cells) => cells[1] === 'Khulna').map((cells) => Number(cells[2])).sort((a, b) => a - b);
  const first = page.locator('tbody tr').first().locator('td').nth(3);
  await page.getByRole('button', { name: 'amount' }).click();
  await expect(first).toHaveText(String(amounts[0]));
  await page.getByRole('button', { name: 'amount' }).click();
  await expect(first).toHaveText(String(amounts.at(-1)));
  await expect(page.locator('th[aria-sort="descending"]')).toContainText('amount');
  const file = await download(page, page.getByRole('button', { name: 'Download these rows' }));
  expect(file.bytes.toString('utf8').trim().split('\r\n')).toHaveLength(8572);

  await page.getByLabel('Search in all columns').fill('nowhere');
  await expect(page.locator('[data-nothing]')).toBeVisible();
  await page.getByLabel('Search in all columns').fill('');
  await page.getByLabel('Separator').selectOption(';');
  await expect(page.locator('[data-facts]')).toHaveText('60,000 rows, 1 column');
});
