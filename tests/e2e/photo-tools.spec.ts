import { PDFDocument } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { addFiles, download, expect, firstDownload, makeImage, openTool, runTool, test, type TestFile } from './helpers';

const result = async (page: Page) => {
  await runTool(page);
  return download(page, firstDownload(page));
};

const flat = async (name: string, width: number, height: number, background: string): Promise<TestFile> => ({
  name,
  mimeType: name.endsWith('png') ? 'image/png' : 'image/jpeg',
  buffer: await sharp({ create: { width, height, channels: 3, background } }).toFormat(name.endsWith('png') ? 'png' : 'jpeg').toBuffer(),
});

/** Red, green and blue of every pixel in a part of a picture. */
async function pixels(bytes: Buffer, left: number, top: number, width: number, height: number) {
  const data = await sharp(bytes).extract({ left, top, width, height }).removeAlpha().raw().toBuffer();
  return Array.from({ length: width * height }, (_, index) => [...data.subarray(index * 3, index * 3 + 3)]);
}

const differentColours = (list: number[][]) => new Set(list.map(String)).size;

test('ID Photo Maker cuts, limits the size and makes a sheet', async ({ page }) => {
  await openTool(page, '/image/id-photo/');
  await addFiles(page, await makeImage('me.jpg', 1200, 1600));
  await expect(page.locator('[data-guide]')).toBeVisible();
  const box = (await page.locator('[data-box]').boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(35 / 45, 1);
  await page.getByLabel('Sheet for printing').selectOption('4x6');
  await runTool(page);
  const buttons = page.locator('[data-download]');
  const [single, pdf, sheet] = [await download(page, buttons.nth(0)), await download(page, buttons.nth(1)), await download(page, buttons.nth(2))];
  expect(single.name).toBe('me-id.jpg');
  expect(await sharp(single.bytes).metadata()).toMatchObject({ width: 413, height: 531, density: 300 });
  const paper = (await PDFDocument.load(pdf.bytes)).getPage(0);
  expect([paper.getWidth(), paper.getHeight()].map(Math.round)).toEqual([432, 288]);
  expect(await sharp(sheet.bytes).metadata()).toMatchObject({ width: 1800, height: 1200, density: 300 });
  await expect(page.locator('[data-result]')).toContainText('8 photos');

  await page.getByLabel('Photo size').selectOption('form-300');
  await expect(page.getByLabel('Largest file size in KB')).toHaveValue('100');
  await expect(page.getByLabel('Sheet for printing')).toBeHidden();
  await expect(page.locator('[data-guide]')).toBeHidden();
  await page.getByLabel('Largest file size in KB').fill('20');
  const form = await result(page);
  expect(await sharp(form.bytes).metadata()).toMatchObject({ width: 300, height: 300 });
  expect(form.bytes.length).toBeLessThanOrEqual(20 * 1024);

  await page.getByLabel('Photo size').selectOption('custom-mm');
  await page.getByLabel('Width in mm').fill('40');
  await page.getByLabel('Height in mm').fill('5');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('from 10 to 200 mm');
});

test('Watermark Photos marks every photo', async ({ page }) => {
  await openTool(page, '/image/watermark-image/');
  await addFiles(page, [await flat('a.png', 800, 600, '#204060'), await flat('b.jpg', 300, 900, '#204060')]);
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('Type the text first');
  await page.getByLabel('Text', { exact: true }).last().fill('© মিনা Studio');
  await page.getByLabel('Place').selectOption('top-left');
  await runTool(page);
  const marked = await download(page, firstDownload(page));
  expect(marked.name).toBe('a-watermark.png');
  expect(await sharp(marked.bytes).metadata()).toMatchObject({ width: 800, height: 600 });
  expect(differentColours(await pixels(marked.bytes, 10, 10, 300, 80))).toBeGreaterThan(20);
  expect(differentColours(await pixels(marked.bytes, 0, 300, 800, 300))).toBe(1);

  await page.locator('input[value="logo"]').check();
  await page.locator('[data-logo-file]').setInputFiles(await flat('logo.png', 100, 50, '#ff0000'));
  await expect(page.locator('[data-logo-name]')).toHaveText('logo.png');
  await page.getByLabel('Place').selectOption('bottom-right');
  await page.getByLabel(/^Strength/).fill('100');
  const logo = await result(page);
  // 30% of 800 wide, 120 high, 21 pixels from the edges.
  expect((await pixels(logo.bytes, 650, 500, 1, 1))[0]).toEqual([255, 0, 0]);
  expect((await pixels(logo.bytes, 790, 590, 1, 1))[0]).toEqual([32, 64, 96]);
  await expect(page.locator('.result-row')).toHaveCount(2);
});

test('Blur Parts of a Picture hides the area for good', async ({ page }) => {
  const noise = Buffer.from(Array.from({ length: 600 * 400 * 3 }, (_, index) => (index * 7919) % 251));
  const buffer = await sharp(noise, { raw: { width: 600, height: 400, channels: 3 } }).png().toBuffer();
  await openTool(page, '/image/blur-image/');
  await addFiles(page, { name: 'street.png', mimeType: 'image/png', buffer });
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('Draw a frame');

  const layer = page.locator('[data-layer]');
  await layer.scrollIntoViewIfNeeded();
  const frame = (await layer.boundingBox())!;
  const at = (x: number, y: number) => [frame.x + (x / 600) * frame.width, frame.y + (y / 400) * frame.height] as const;
  await page.mouse.move(...at(100, 100));
  await page.mouse.down();
  await page.mouse.move(...at(200, 180), { steps: 4 });
  await page.mouse.move(...at(300, 200), { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.area')).toHaveCount(1);
  await expect(page.locator('[data-count]')).toHaveText('1 area');

  const black = async (effect: string) => {
    await page.locator(`input[value="${effect}"]`).check();
    return (await result(page)).bytes;
  };
  const inside = [110, 110, 180, 80] as const;
  expect(differentColours(await pixels(await black('black'), ...inside))).toBe(1);
  // 200 × 100 pixels keep 14 × 7 colours.
  expect(differentColours(await pixels(await black('pixels'), ...inside))).toBeLessThanOrEqual(98);
  const blurred = await black('blur');
  const rows = await pixels(blurred, ...inside);
  const steps = rows.slice(1).map((pixel, index) => ((index + 1) % 180 === 0 ? 0 : Math.abs(pixel[0] - rows[index][0])));
  expect(Math.max(...steps)).toBeLessThan(40);
  expect(await pixels(blurred, 320, 220, 50, 50)).toEqual(await pixels(buffer, 320, 220, 50, 50));

  await page.getByRole('button', { name: 'Add an area' }).click();
  await expect(page.locator('.area')).toHaveCount(2);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Delete');
  await expect(page.locator('.area')).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove this area' }).click();
  await expect(page.locator('[data-count]')).toHaveText('No area yet');
});

test('Remove Photo Details shows and deletes them', async ({ page }) => {
  const buffer = await sharp({ create: { width: 90, height: 60, channels: 3, background: '#336699' } })
    .withExif({ IFD0: { Model: 'Pocket Cam', Orientation: '6' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '23/1 30/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '90/1 0/1 0/1' } })
    .jpeg()
    .toBuffer();
  await openTool(page, '/image/remove-metadata/');
  await addFiles(page, [{ name: 'trip.jpg', mimeType: 'image/jpeg', buffer }, await makeImage('plain.png', 50, 50)]);
  const reports = page.locator('[data-reports]');
  await expect(reports).toContainText('shows where it was taken');
  await expect(reports).toContainText('23.50000° S, 90.00000° E');
  await expect(reports).toContainText('Pocket Cam');
  await expect(reports).toContainText('No hidden details in this photo');
  const clean = await result(page);
  expect(clean.name).toBe('trip-clean.jpg');
  expect(clean.bytes.includes('Pocket Cam')).toBe(false);
  expect(await sharp(clean.bytes).raw().toBuffer()).toEqual(await sharp(buffer).raw().toBuffer());
});

test('Color Picker reads points and main colours', async ({ page }) => {
  const right = await sharp({ create: { width: 100, height: 200, channels: 3, background: '#1e90ff' } }).png().toBuffer();
  const buffer = await sharp({ create: { width: 400, height: 200, channels: 3, background: '#ffcc00' } }).composite([{ input: right, left: 300, top: 0 }]).png().toBuffer();
  await page.goto('/image/color-picker/');
  await page.locator('[data-file]').setInputFiles({ name: 'two.png', mimeType: 'image/png', buffer });
  const hex = page.locator('[data-hex]');
  await expect(hex).toHaveText('#ffcc00');
  await expect(page.locator('.tile')).toHaveText(['#ffcc00', '#1e90ff']);
  await expect(page.locator('.tile').first()).toHaveAttribute('aria-label', '#ffcc00, 75% of the picture');

  const canvas = page.locator('[data-canvas]');
  const { width, height } = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: width * 0.9, y: height / 2 } });
  await expect(hex).toHaveText('#1e90ff');
  await expect(page.locator('[data-values]')).toContainText('rgb(30 144 255)');
  await canvas.click({ position: { x: width * 0.7, y: height / 2 } });
  await expect(hex).toHaveText('#ffcc00');
  for (let step = 0; step < 3; step += 1) await page.keyboard.press('Shift+ArrowRight');
  await expect(hex).toHaveText('#1e90ff');
  await page.locator('.tile').first().click();
  await expect(hex).toHaveText('#ffcc00');
});

test('Meme Maker draws both styles', async ({ page }) => {
  await openTool(page, '/image/meme-maker/');
  await addFiles(page, await flat('cat.png', 600, 400, '#204060'));
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('Type a text first');
  await page.getByLabel('First text').fill('when the code works');
  await page.getByLabel('Second text').fill('কিন্তু কেন জানি না');
  await page.getByLabel('Save as').selectOption('image/png');
  const classic = await result(page);
  expect(classic.name).toBe('cat-meme.png');
  const isWhite = (pixel: number[]) => pixel.every((value) => value > 250);
  expect((await pixels(classic.bytes, 0, 0, 600, 90)).filter(isWhite).length).toBeGreaterThan(1500);
  expect((await pixels(classic.bytes, 0, 300, 600, 100)).filter(isWhite).length).toBeGreaterThan(800);
  expect(differentColours(await pixels(classic.bytes, 0, 160, 600, 80))).toBe(1);

  await page.locator('input[value="above"]').check();
  await expect(page.getByLabel('Capital letters')).toBeHidden();
  const caption = await result(page);
  const info = await sharp(caption.bytes).metadata();
  expect(info.width).toBe(600);
  expect(info.height).toBeGreaterThan(460);
  expect((await pixels(caption.bytes, 0, 0, 1, 1))[0]).toEqual([255, 255, 255]);
  expect((await pixels(caption.bytes, 300, info.height! - 200, 1, 1))[0]).toEqual([32, 64, 96]);
});
