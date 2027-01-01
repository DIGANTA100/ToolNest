import { PDFDocument } from '@cantoo/pdf-lib';
import { unzipSync } from 'fflate';
import sharp from 'sharp';
import { addFiles, download, expect, expectNotClipped, firstDownload, makeImage, makePdf, openTool, runTool, test } from './helpers';

const zipButton = '[data-download-zip]';

test.describe('Split PDF', () => {
  test.beforeEach(({ page }) => openTool(page, '/pdf/split-pdf/'));

  test('makes one file for each range', async ({ page }) => {
    await addFiles(page, await makePdf('book.pdf', 6));
    await page.locator('#sp-ranges').fill('1-2, 4, 5-');
    await runTool(page);
    const files = unzipSync(new Uint8Array((await download(page, page.locator(zipButton))).bytes));
    const counts = await Promise.all(Object.values(files).map(async (file) => (await PDFDocument.load(file)).getPageCount()));
    expect(Object.keys(files)).toEqual(['book-pages-1-2.pdf', 'book-page-4.pdf', 'book-pages-5-6.pdf']);
    expect(counts).toEqual([2, 1, 2]);
  });

  test('can keep picked pages together and explains bad ranges', async ({ page }) => {
    await addFiles(page, await makePdf('book.pdf', 4));
    await page.locator('#sp-ranges').fill('3-9');
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-error]')).toContainText('Page 9 does not exist. This PDF has 4 pages.');
    await page.locator('#sp-ranges').fill('4, 1-2');
    await page.getByLabel('Put all the picked pages in one file').check();
    await runTool(page);
    expect((await PDFDocument.load((await download(page, firstDownload(page))).bytes)).getPageCount()).toBe(3);
  });

  test('splits into equal parts', async ({ page }) => {
    await addFiles(page, await makePdf('book.pdf', 5));
    await page.locator('input[value="every"]').check();
    await runTool(page);
    await expect(page.locator('.result-row')).toHaveCount(3);
  });
});

test('Rotate PDF saves the turned pages', async ({ page }) => {
  await openTool(page, '/pdf/rotate-pdf/');
  await addFiles(page, await makePdf('scan.pdf', 3));
  await expect(page.locator('.page-card')).toHaveCount(3);
  await expect(page.locator('.page-card canvas').first()).toBeVisible();
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('No page has been turned yet');
  await page.getByRole('button', { name: 'Turn all right' }).click();
  await page.getByRole('button', { name: 'Turn page 2 right' }).click();
  await runTool(page);
  const result = await PDFDocument.load((await download(page, firstDownload(page))).bytes);
  expect(result.getPages().map((item) => item.getRotation().angle)).toEqual([90, 180, 90]);
});

test('Organize PDF moves, copies and deletes pages', async ({ page }) => {
  await openTool(page, '/pdf/organize-pdf/');
  const source = await PDFDocument.create();
  [101, 102, 103].forEach((width) => source.addPage([width, 200]));
  await addFiles(page, { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await source.save()) });
  await expect(page.locator('.page-card')).toHaveCount(3);
  await expect(page.locator('.page-card canvas')).toHaveCount(3);
  await expectNotClipped(page, '.page-card canvas, .page-card button', '.page-card');
  await page.getByRole('button', { name: 'Move page 3 back' }).click();
  await page.getByRole('button', { name: 'Duplicate page 1' }).click();
  await page.getByRole('button', { name: 'Delete page 2' }).click();
  await runTool(page);
  const result = await PDFDocument.load((await download(page, firstDownload(page))).bytes);
  expect(result.getPages().map((item) => item.getWidth())).toEqual([101, 101, 103]);

  await page.getByRole('button', { name: 'Undo all changes' }).click();
  await expect(page.locator('.page-label')).toHaveText(['Page 1', 'Page 2', 'Page 3']);
  await expect(page.locator('[data-result]')).toBeHidden();
});

test('Images to PDF keeps the order and turns phone photos upright', async ({ page }) => {
  await openTool(page, '/pdf/images-to-pdf/');
  await addFiles(page, [
    await makeImage('wide.jpg', 800, 400),
    await makeImage('phone.jpg', 800, 400, { orientation: 6 }),
    await makeImage('logo.png', 300, 300, { alpha: true }),
    await makeImage('web.webp', 400, 200),
  ]);
  await expect(page.locator('.file-row')).toHaveCount(4);
  await page.locator('#ip-size').selectOption('fit');
  await page.locator('#ip-margin').selectOption('0');
  await runTool(page);
  const file = await download(page, firstDownload(page));
  expect(file.name).toBe('pictures.pdf');
  const sizes = (await PDFDocument.load(file.bytes)).getPages().map((item) => [item.getWidth(), item.getHeight()]);
  expect(sizes).toEqual([[600, 300], [300, 600], [225, 225], [300, 150]]);
});

test('damaged files are refused with a clear message', async ({ page }) => {
  await openTool(page, '/pdf/images-to-pdf/');
  const photo = await makeImage('cut.jpg', 400, 300);
  await addFiles(page, { ...photo, buffer: photo.buffer.subarray(0, 300) });
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('“cut.jpg”: This picture can’t be opened');

  await openTool(page, '/pdf/split-pdf/');
  const document = await makePdf('half.pdf', 6);
  await addFiles(page, { ...document, buffer: document.buffer.subarray(0, document.buffer.length * 0.6) });
  await expect(page.locator('.file-row')).toContainText('damaged or incomplete');
  await expect(page.locator('[data-run]')).toBeDisabled();
});

test('PDF to images draws the chosen pages at the chosen size', async ({ page }) => {
  await openTool(page, '/pdf/pdf-to-images/');
  await addFiles(page, await makePdf('slides.pdf', 4));
  await page.locator('input[value="image/png"]').check();
  await page.locator('#pi-pages').fill('2-3');
  await runTool(page);
  const files = unzipSync(new Uint8Array((await download(page, page.locator(zipButton))).bytes));
  expect(Object.keys(files)).toEqual(['slides-page-2.png', 'slides-page-3.png']);
  const picture = sharp(files['slides-page-2.png']);
  const info = await picture.metadata();
  expect([info.format, info.width, info.height]).toEqual(['png', 833, 1167]);
  // White paper with some black text on it.
  const { channels } = await picture.stats();
  expect(channels[0].max).toBe(255);
  expect(channels[0].min).toBeLessThan(60);
});

test.describe('Compress PDF', () => {
  test.beforeEach(({ page }) => openTool(page, '/pdf/compress-pdf/'));

  async function photoPdf() {
    const document = await PDFDocument.create();
    const jpg = await document.embedJpg((await makeImage('a.jpg', 2600, 1900)).buffer);
    const png = await document.embedPng((await makeImage('b.png', 900, 700)).buffer);
    document.addPage([595, 842]).drawImage(jpg, { x: 20, y: 400, width: 555, height: 400 });
    const second = document.addPage([595, 842]);
    second.drawImage(png, { x: 20, y: 400, width: 555, height: 400 });
    second.drawText('Selectable text', { x: 50, y: 100 });
    return { name: 'photos.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) };
  }

  for (const level of ['medium', 'strong']) {
    test(`${level} makes a photo PDF smaller and keeps the page size`, async ({ page }) => {
      const source = await photoPdf();
      await addFiles(page, source);
      await page.locator(`input[value="${level}"]`).check();
      await runTool(page);
      await expect(page.locator('[data-result]')).toContainText('% smaller');
      const { bytes } = await download(page, firstDownload(page));
      expect(bytes.length).toBeLessThan(source.buffer.length * 0.5);
      const result = await PDFDocument.load(bytes);
      expect(result.getPages().map((item) => Math.round(item.getHeight()))).toEqual([842, 842]);
    });
  }

  test('strong is never larger than medium and keeps text when that is smaller', async ({ page }) => {
    const document = await PDFDocument.create();
    const jpg = await document.embedJpg((await makeImage('a.jpg', 1200, 800)).buffer);
    for (let number = 0; number < 4; number += 1) {
      const added = document.addPage([595, 842]);
      for (let line = 0; line < 45; line += 1) {
        added.drawText(`Line ${line} of a page with a lot of text to read, and more`, { x: 40, y: 800 - line * 12, size: 10 });
      }
      added.drawImage(jpg, { x: 40, y: 40, width: 240, height: 160 });
    }
    await addFiles(page, { name: 'report.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) });
    const sizes: number[] = [];
    for (const level of ['medium', 'strong']) {
      await page.locator(`input[value="${level}"]`).check();
      await runTool(page);
      await expect(page.locator('[data-result]')).toContainText('can still be selected');
      sizes.push((await download(page, firstDownload(page))).bytes.length);
    }
    expect(sizes[1]).toBeLessThan(sizes[0]);
  });

  test('returns the original when nothing can be saved', async ({ page }) => {
    const source = await makePdf('text.pdf', 2);
    await addFiles(page, source);
    await runTool(page);
    await expect(page.locator('[data-result]')).toContainText('already compact');
    expect((await download(page, firstDownload(page))).bytes.equals(source.buffer)).toBe(true);
  });
});
