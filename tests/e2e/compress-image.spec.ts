import { unzipSync } from 'fflate';
import sharp from 'sharp';
import { addFiles, download, expect, expectNotClipped, firstDownload, makeImage, openTool, runTool, test } from './helpers';

test.beforeEach(({ page }) => openTool(page, '/image/compress-image/'));

test('makes a photo smaller and keeps its size in pixels', async ({ page }) => {
  const photo = await makeImage('photo.jpg', 1600, 1200);
  await addFiles(page, photo);
  await runTool(page);
  await expect(page.locator('[data-result]')).toContainText('% smaller');
  const file = await download(page, firstDownload(page));
  const info = await sharp(file.bytes).metadata();
  expect(file.bytes.length).toBeLessThan(photo.buffer.length);
  expect([info.format, info.width, info.height]).toEqual(['jpeg', 1600, 1200]);
});

test('reaches a target size', async ({ page }) => {
  await addFiles(page, await makeImage('photo.jpg', 2000, 1500));
  await page.locator('input[value="target"]').check();
  await page.getByLabel('Largest size in KB').fill('40');
  await runTool(page);
  const file = await download(page, firstDownload(page));
  expect(file.bytes.length).toBeLessThanOrEqual(40 * 1024);
  expect(file.bytes.length).toBeGreaterThan(15 * 1024);
});

test('turns transparent areas white in a JPG', async ({ page }) => {
  await addFiles(page, await makeImage('logo.png', 300, 200, { alpha: true }));
  await page.locator('input[value="image/jpeg"]').check();
  await runTool(page);
  const file = await download(page, firstDownload(page));
  const { data } = await sharp(file.bytes).raw().toBuffer({ resolveWithObject: true });
  expect(Math.min(data[0], data[1], data[2])).toBeGreaterThan(245);
});

test('applies the rotation saved by the camera', async ({ page }) => {
  await addFiles(page, await makeImage('phone.jpg', 800, 600, { orientation: 6 }));
  await runTool(page);
  const info = await sharp((await download(page, firstDownload(page))).bytes).metadata();
  expect([info.width, info.height]).toEqual([600, 800]);
});

test('gives a ZIP for several pictures', async ({ page }) => {
  await addFiles(page, [await makeImage('a.jpg', 500, 400), await makeImage('a.jpg', 600, 400)]);
  await runTool(page);
  await expectNotClipped(page, '[data-download]', '.result-list');
  const zip = await download(page, page.locator('[data-download-zip]'));
  expect(Object.keys(unzipSync(new Uint8Array(zip.bytes)))).toEqual(['a-compressed.jpg', 'a-compressed (2).jpg']);
});

test('can be cancelled', async ({ page }) => {
  // A batch, because a single picture can be done before the button is pressed.
  const picture = await makeImage('big.jpg', 3000, 2400);
  await addFiles(page, Array.from({ length: 12 }, (_, index) => ({ ...picture, name: `big-${index}.jpg` })));
  await page.locator('input[value="target"]').check();
  await page.locator('[data-run]').click();
  await page.locator('[data-cancel]').click();
  await expect(page.locator('.toast')).toHaveText('Cancelled');
  await expect(page.locator('[data-result]')).toBeHidden();
  await expect(page.locator('[data-run]')).toBeEnabled();
});
