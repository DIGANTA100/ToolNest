import { PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import { strFromU8 } from 'fflate';
import { addFiles, download, expect, firstDownload, makeImage, makePdf, openTool, runTool, test, type TestFile } from './helpers';

const result = async (page: Page) => {
  await runTool(page);
  return download(page, firstDownload(page));
};

/** Text and pictures of each page, read by PDF.js. */
async function read(bytes: Buffer, password?: string) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), password, verbosity: 0 }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    pages.push(items.map((item) => ('str' in item ? item.str : '')).filter((text) => text.trim()));
  }
  return pages;
}

const picturesOn = async (bytes: Buffer, page: number) => {
  const document = await PDFDocument.load(bytes);
  const { XObject } = document.getPage(page - 1).node.normalizedEntries();
  return new Set(XObject.values().map(String)).size;
};

/** Counts the dark pixels of a canvas, to see that something was drawn. */
const inked = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((node) => {
    const canvas = node as HTMLCanvasElement;
    if (canvas.width < 2) return 0;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let at = 0; at < data.length; at += 4) if (data[at + 3] > 128 && data[at] < 200) count += 1;
    return count;
  });

test('Page numbers in English and Bangla', async ({ page }) => {
  await openTool(page, '/pdf/page-numbers/');
  await addFiles(page, await makePdf('book.pdf', 3));
  await page.getByLabel('Style').selectOption('page-n-of-total');
  await page.getByLabel('Start on page').fill('2');
  await expect.poll(() => inked(page, '[data-preview]')).toBeGreaterThan(300);
  const english = await result(page);
  expect(english.name).toBe('book-numbered.pdf');
  expect(await read(english.bytes)).toEqual([['Page 1'], ['Page 2', 'Page 1 of 2'], ['Page 3', 'Page 2 of 2']]);

  await page.getByLabel('Numbers in').selectOption('bn');
  await expect(page.getByLabel('Style')).toContainText('পৃষ্ঠা ১ / ১০');
  const bangla = await result(page);
  expect(await picturesOn(bangla.bytes, 1)).toBe(0);
  expect(await picturesOn(bangla.bytes, 3)).toBe(1);
  await page.getByLabel('Start on page').fill('9');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('from 1 to 3');
});

test('Watermark with text, Bangla and a logo', async ({ page }) => {
  await openTool(page, '/pdf/watermark-pdf/');
  await addFiles(page, await makePdf('plan.pdf', 2));
  await page.getByLabel('Pages', { exact: true }).fill('2');
  await expect.poll(() => inked(page, '[data-preview]')).toBeGreaterThan(300);
  expect(await read((await result(page)).bytes)).toEqual([['Page 1'], ['Page 2', 'DRAFT']]);
  await page.getByLabel('Text', { exact: true }).last().fill('খসড়া');
  expect(await picturesOn((await result(page)).bytes, 2)).toBe(1);

  await page.locator('input[value="picture"]').check();
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('Choose a logo');
  await page.locator('[data-logo-file]').setInputFiles(await makeImage('logo.png', 200, 100, { alpha: true }));
  await expect(page.locator('[data-logo-name]')).toHaveText('logo.png');
  await page.getByLabel('Pages', { exact: true }).fill('');
  await page.getByLabel('Layout').selectOption('tiles');
  const marked = await result(page);
  expect(await picturesOn(marked.bytes, 1)).toBe(1);
});

test('Protect and unlock', async ({ page }) => {
  await openTool(page, '/pdf/protect-pdf/');
  await addFiles(page, await makePdf('secret.pdf', 2));
  await page.getByLabel('New password').fill('পাস word 1');
  await page.getByLabel('Repeat the password').fill('other');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('not the same');
  await page.getByLabel('Repeat the password').fill('পাস word 1');
  const locked = await result(page);
  await expect(read(locked.bytes)).rejects.toThrow(/password/i);
  expect(await read(locked.bytes, 'পাস word 1')).toEqual([['Page 1'], ['Page 2']]);

  await openTool(page, '/pdf/unlock-pdf/');
  await addFiles(page, { name: 'secret.pdf', mimeType: 'application/pdf', buffer: locked.bytes });
  await expect(page.locator('.file-row')).toContainText('locked with a password');
  await page.getByLabel('Password of this PDF').fill('nope');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('password is wrong');
  await page.getByLabel('Password of this PDF').fill('পাস word 1');
  const open = await result(page);
  expect(await read(open.bytes)).toEqual([['Page 1'], ['Page 2']]);
});

test('Unlock says when there is nothing to do', async ({ page }) => {
  await openTool(page, '/pdf/unlock-pdf/');
  await addFiles(page, await makePdf('open.pdf', 1));
  await expect(page.locator('.file-row')).toContainText('nothing to unlock');
});

test('PDF to Text reads pages and explains scans', async ({ page }) => {
  await openTool(page, '/pdf/pdf-to-text/');
  await addFiles(page, await makePdf('notes.pdf', 3, { label: 'Chapter' }));
  await page.getByLabel('Pages', { exact: true }).fill('2-3');
  await page.getByLabel(/Write the page number/).check();
  const file = await result(page);
  expect(strFromU8(new Uint8Array(file.bytes))).toBe('--- Page 2 ---\nChapter 2\n\n--- Page 3 ---\nChapter 3');
  await expect(page.getByLabel('Text of the PDF')).toHaveValue(/Chapter 3/);

  const empty = await PDFDocument.create();
  empty.addPage([200, 200]);
  await addFiles(page, { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await empty.save()) });
  await page.getByLabel('Pages', { exact: true }).fill('');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('no text in these pages');
});

test('Extract Images finds every picture once', async ({ page }) => {
  const document = await PDFDocument.create();
  const logo = await document.embedPng((await makeImage('a.png', 120, 80, { alpha: true })).buffer);
  const photo = await document.embedJpg((await makeImage('b.jpg', 300, 200)).buffer);
  const icon = await document.embedPng((await makeImage('c.png', 20, 20)).buffer);
  for (let number = 0; number < 3; number += 1) {
    const added = document.addPage([400, 400]);
    added.drawImage(logo, { x: 10, y: 300, width: 60, height: 40 });
    added.drawImage(icon, { x: 300, y: 300, width: 20, height: 20 });
    if (number === 1) added.drawImage(photo, { x: 10, y: 10, width: 150, height: 100 });
  }
  const file: TestFile = { name: 'mag.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) };
  await openTool(page, '/pdf/extract-pdf-images/');
  await addFiles(page, file);
  await runTool(page);
  await expect(page.locator('.result-row')).toHaveCount(2);
  await expect(page.locator('.result-row').nth(0)).toContainText('120 × 80 px');
  await expect(page.locator('.result-row').nth(1)).toContainText('300 × 200 px');
  await expect(page.locator('[data-result]')).toContainText('saved only once');
  await page.getByLabel(/Leave out tiny/).uncheck();
  await page.locator('input[value="image/jpeg"]').check();
  await runTool(page);
  await expect(page.locator('.result-row')).toHaveCount(3);
  await addFiles(page, await makePdf('text.pdf', 1));
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('No pictures were found');
});

test('Sign PDF draws, types and places signatures', async ({ page }) => {
  await openTool(page, '/pdf/sign-pdf/');
  await addFiles(page, await makePdf('deal.pdf', 3));
  await expect(page.locator('[data-position]')).toHaveText('Page 1 of 3');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]').last()).toContainText('Put your signature on a page first');

  const pad = page.locator('[data-pad]');
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 20, { steps: 5 });
  await page.mouse.move(box.x + 200, box.y + 80, { steps: 5 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Put on this page' }).click();
  await expect(page.locator('.placed:visible')).toHaveCount(1);

  const placed = page.locator('.placed').first();
  const before = (await placed.boundingBox())!;
  await page.mouse.move(before.x + 12, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + 12 - 30, before.y + before.height / 2 - 40, { steps: 4 });
  await page.mouse.up();
  const after = (await placed.boundingBox())!;
  expect(Math.round(before.x - after.x)).toBe(30);
  expect(Math.round(before.y - after.y)).toBe(40);

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-position]')).toHaveText('Page 2 of 3');
  await page.locator('input[value="type"]').check();
  await page.getByLabel('Name, initials or date').fill('মিনা Rahman');
  await page.getByRole('button', { name: 'Put on this page' }).click();
  await expect(page.locator('.placed:visible')).toHaveCount(1);
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: 'Copy to every page' }).click();

  const signed = await result(page);
  await expect(page.locator('[data-result]')).toContainText('3 signatures added');
  for (const number of [1, 2, 3]) expect(await picturesOn(signed.bytes, number)).toBe(1);

  await page.locator('.placed:visible').getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator('.placed:visible')).toHaveCount(0);
});

test('Sign PDF puts the signature exactly where it is shown', async ({ page }) => {
  await openTool(page, '/pdf/sign-pdf/');
  const document = await PDFDocument.create();
  document.addPage([400, 600]).setCropBox(50, 100, 300, 400);
  await addFiles(page, { name: 'crop.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) });
  // The page is drawn a moment after the file is added.
  await expect.poll(() => page.locator('[data-canvas]').evaluate((node) => (node as HTMLCanvasElement).width)).toBe(1125);
  await page.locator('input[value="picture"]').check();
  await page.locator('[data-clean]').uncheck();
  await page.locator('[data-picture]').setInputFiles(await makeImage('mark.png', 200, 100));
  await expect(page.locator('[data-chosen]')).toHaveText('mark.png');
  await page.getByRole('button', { name: 'Put on this page' }).click();
  const shown = await page.locator('.placed').evaluate((node) => {
    const box = node.getBoundingClientRect();
    const sheet = node.parentElement!.getBoundingClientRect();
    return [(box.left - sheet.left) / sheet.width, (box.top - sheet.top) / sheet.height, box.width / sheet.width, box.height / sheet.height];
  });
  const signed = await PDFDocument.load((await result(page)).bytes);
  const { unzlibSync } = await import('fflate');
  let code = '';
  for (const [, stream] of signed.context.enumerateIndirectObjects()) {
    if (!(stream instanceof PDFRawStream) || stream.dict.has(PDFName.of('Subtype')) || stream.dict.has(PDFName.of('Type'))) continue;
    code += strFromU8(stream.dict.has(PDFName.of('Filter')) ? unzlibSync(stream.contents) : stream.contents);
  }
  const moves = [...code.matchAll(/([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) cm/g)].map((match) => match.slice(1).map(Number));
  const [x, y] = moves[0].slice(4);
  const scale = moves.find((matrix) => matrix[0] > 2)!;
  expect(x).toBeCloseTo(50 + shown[0] * 300, 0);
  expect(y).toBeCloseTo(100 + (1 - shown[1] - shown[3]) * 400, 0);
  expect(scale[0]).toBeCloseTo(shown[2] * 300, 0);
  expect(scale[3]).toBeCloseTo(shown[3] * 400, 0);
});

test('Fill PDF Form fills fields, also in Bangla', async ({ page }) => {
  const document = await PDFDocument.create();
  const sheet = document.addPage([400, 500]);
  document.addPage([400, 500]);
  const form = document.getForm();
  const name = form.createTextField('full.name');
  name.setText('Old');
  name.addToPage(sheet, { x: 40, y: 400, width: 200, height: 22 });
  form.createTextField('address').addToPage(sheet, { x: 40, y: 360, width: 200, height: 22 });
  form.createCheckBox('agree').addToPage(sheet, { x: 40, y: 320, width: 16, height: 16 });
  const size = form.createRadioGroup('size');
  size.addOptionToPage('small', sheet, { x: 40, y: 280, width: 16, height: 16 });
  size.addOptionToPage('large', sheet, { x: 90, y: 280, width: 16, height: 16 });
  const city = form.createDropdown('city');
  city.addOptions(['Dhaka', 'Khulna']);
  city.addToPage(sheet, { x: 40, y: 230, width: 120, height: 22 });
  const source: TestFile = { name: 'form.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) };

  await openTool(page, '/pdf/fill-pdf/');
  await addFiles(page, source);
  await expect(page.locator('[data-facts]')).toContainText('5 fields found');
  await expect(page.getByLabel('full.name')).toHaveValue('Old');
  // The field lies exactly on its box: 40 points from the left and 78 from the top.
  const place = await page.getByLabel('full.name').evaluate((node) => {
    const box = node.getBoundingClientRect();
    const sheet = node.parentElement!.getBoundingClientRect();
    return [box.left - sheet.left, box.top - sheet.top, box.width, box.height].map((value) => (value * 400) / sheet.width);
  });
  [40, 78, 200, 22].forEach((value, index) => expect(Math.abs(place[index] - value)).toBeLessThan(1.5));
  await page.getByLabel('full.name').fill('Mina Rahman');
  await page.getByLabel('address').fill('মিরপুর, ঢাকা');
  await page.getByLabel('agree').check();
  await page.getByLabel('size').nth(1).check();
  await page.getByLabel('city').selectOption('Khulna');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-field]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByLabel('address')).toHaveValue('মিরপুর, ঢাকা');

  const filled = (await PDFDocument.load((await result(page)).bytes)).getForm();
  expect(filled.getTextField('full.name').getText()).toBe('Mina Rahman');
  expect(filled.getCheckBox('agree').isChecked()).toBe(true);
  expect(filled.getRadioGroup('size').getSelected()).toBe('large');
  expect(filled.getDropdown('city').getSelected()).toEqual(['Khulna']);
  expect(filled.getFieldMaybe('address')).toBeUndefined();
  await expect(page.locator('[data-result]')).toContainText('1 answer in Bangla');

  await page.getByLabel(/Make the answers permanent/).check();
  const flat = await result(page);
  expect((await PDFDocument.load(flat.bytes)).getForm().getFields()).toHaveLength(0);
  expect((await read(flat.bytes))[0]).toEqual(expect.arrayContaining(['Mina Rahman', 'Khulna']));

  await addFiles(page, await makePdf('plain.pdf', 1));
  await expect(page.locator('[data-facts]')).toContainText('no fields to fill in');
});
