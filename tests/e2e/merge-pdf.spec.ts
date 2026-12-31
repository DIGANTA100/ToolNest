import { PDFDocument } from '@cantoo/pdf-lib';
import { addFiles, download, expect, firstDownload, makePdf, openTool, runTool, test, textFile } from './helpers';

test.beforeEach(({ page }) => openTool(page, '/pdf/merge-pdf/'));

test('merges files in the chosen order', async ({ page }) => {
  await addFiles(page, [await makePdf('one.pdf', 2), await makePdf('দুই.pdf', 3)]);
  await expect(page.locator('.file-row')).toHaveCount(2);
  await expect(page.locator('.file-row').first()).toContainText('2 pages');

  await page.getByRole('button', { name: 'Move দুই.pdf up' }).click();
  await expect(page.locator('.file-row').first()).toContainText('দুই.pdf');

  await page.getByLabel('Name of the new file').fill('আমার ফাইল');
  await runTool(page);
  const file = await download(page, firstDownload(page));
  expect(file.name).toBe('আমার ফাইল.pdf');
  expect((await PDFDocument.load(file.bytes)).getPageCount()).toBe(5);
});

test('rows can be dragged', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only');
  await addFiles(page, [await makePdf('a.pdf', 1), await makePdf('b.pdf', 1), await makePdf('c.pdf', 1)]);
  const rows = page.locator('.file-row');
  await expect(rows).toHaveCount(3);
  await page.locator('.file-list').scrollIntoViewIfNeeded();
  const from = (await rows.nth(0).locator('.file-lead').boundingBox())!;
  const to = (await rows.nth(2).boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(rows.nth(2)).toContainText('a.pdf');
});

test('explains files it cannot use', async ({ page }) => {
  await addFiles(page, textFile('notes.pdf', 'this is not a pdf'));
  await expect(page.locator('[data-error]')).toContainText('can’t be used here');

  await addFiles(page, { name: 'empty.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) });
  await expect(page.locator('[data-error]')).toContainText('is empty');

  await addFiles(page, [
    await makePdf('locked.pdf', 1, { password: 'secret' }),
    textFile('broken.pdf', '%PDF-1.7\n1 0 obj garbage'),
  ]);
  await expect(page.locator('.file-row').nth(0)).toContainText('password protected');
  await expect(page.locator('.file-row').nth(1)).toContainText('damaged');
  await expect(page.locator('[data-run]')).toBeDisabled();
});

test('needs two files', async ({ page }) => {
  await addFiles(page, await makePdf('one.pdf', 1));
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('at least 2 files');
});
