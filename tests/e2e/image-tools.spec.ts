import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { addFiles, download, expect, firstDownload, makeImage, openTool, runTool, test, textFile } from './helpers';

const result = async (page: Parameters<typeof runTool>[0]) => {
  const file = await download(page, firstDownload(page));
  const { data, info } = await sharp(file.bytes).raw().toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number) => [...data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3)];
  return { ...file, info, pixel, format: (await sharp(file.bytes).metadata()).format };
};

test('Convert Image puts the chosen colour behind transparent areas', async ({ page }) => {
  await openTool(page, '/image/convert-image/');
  await addFiles(page, await makeImage('logo.png', 200, 100, { alpha: true }));
  await page.locator('#cv-background').fill('#ff0000');
  await runTool(page);
  const file = await result(page);
  expect([file.name, file.format]).toEqual(['logo.jpg', 'jpeg']);
  const [red, green, blue] = file.pixel(10, 50);
  expect(red).toBeGreaterThan(240);
  expect(Math.max(green, blue)).toBeLessThan(20);
});

test('Convert Image refuses files that are not pictures', async ({ page }) => {
  await openTool(page, '/image/convert-image/');
  await addFiles(page, textFile('photo.png', 'not a picture', 'image/png'));
  await expect(page.locator('[data-error]')).toContainText('can’t be used here');
});

test('a picture that the browser can’t hold is never saved blank', async ({ page }) => {
  // An iPhone without free memory ignores everything that is drawn on a large canvas.
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'OffscreenCanvas');
    const { prototype } = CanvasRenderingContext2D;
    for (const name of ['fillRect', 'drawImage'] as const) {
      const draw = prototype[name] as (...values: unknown[]) => void;
      (prototype as any)[name] = function (this: CanvasRenderingContext2D, ...values: unknown[]) {
        if (this.canvas.width * this.canvas.height < 3_000_000) draw.apply(this, values);
      };
    }
  });
  const photo = await makeImage('large.jpg', 2400, 1800);
  for (const path of ['/image/resize-image/', '/image/convert-image/', '/image/meme-maker/']) {
    await openTool(page, path);
    await addFiles(page, photo);
    if (path.includes('meme')) await page.locator('#mm-top').fill('Hello');
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-error]'), path).toContainText('ran out of memory');
    await expect(page.locator('[data-result]')).toBeHidden();
  }
});

test('Resize Image keeps the shape', async ({ page }) => {
  await openTool(page, '/image/resize-image/');
  await addFiles(page, await makeImage('photo.jpg', 1000, 500));
  await expect(page.locator('#rs-width')).toHaveValue('1000');
  await page.locator('#rs-width').fill('300');
  await expect(page.locator('#rs-height')).toHaveValue('150');
  await runTool(page);
  const file = await result(page);
  expect([file.name, file.info.width, file.info.height]).toEqual(['photo-300x150.jpg', 300, 150]);

  await page.locator('input[value="percent"]').check();
  await page.locator('#rs-percent').fill('0');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-error]')).toContainText('between 1 and 500');
});

test.describe('Crop Image', () => {
  test.beforeEach(({ page }) => openTool(page, '/image/crop-image/'));

  /** Red, green, blue and white quarters show which way a picture faces. */
  async function quarters() {
    const part = (colour: string, left: number, top: number) => ({
      input: { create: { width: 200, height: 100, channels: 3 as const, background: colour } },
      left,
      top,
    });
    const buffer = await sharp({ create: { width: 400, height: 200, channels: 3, background: '#fff' } })
      .composite([part('#f00', 0, 0), part('#0f0', 200, 0), part('#00f', 0, 100)])
      .png()
      .toBuffer();
    return { name: 'quarters.png', mimeType: 'image/png', buffer };
  }

  test('cuts out exactly the typed area', async ({ page }) => {
    await addFiles(page, await quarters());
    await page.locator('#cr-width').fill('100');
    await page.locator('#cr-height').fill('50');
    await page.locator('#cr-x').fill('250');
    await page.locator('#cr-y').fill('20');
    await runTool(page);
    const file = await result(page);
    expect([file.info.width, file.info.height]).toEqual([100, 50]);
    expect(file.pixel(0, 0)).toEqual([0, 255, 0]);
    expect(file.pixel(99, 49)).toEqual([0, 255, 0]);
  });

  test('mirrors and turns in the order the buttons are pressed', async ({ page }) => {
    await addFiles(page, await quarters());
    await page.getByRole('button', { name: 'Mirror sideways' }).click(); // green red / white blue
    await page.getByRole('button', { name: 'Turn right' }).click(); // white green / blue red
    await runTool(page);
    const file = await result(page);
    expect([file.info.width, file.info.height]).toEqual([200, 400]);
    expect(file.pixel(10, 10)).toEqual([255, 255, 255]);
    expect(file.pixel(190, 10)).toEqual([0, 255, 0]);
    expect(file.pixel(10, 390)).toEqual([0, 0, 255]);
    expect(file.pixel(190, 390)).toEqual([255, 0, 0]);
  });

  test('works with a fixed shape, dragging and the keyboard', async ({ page }) => {
    await addFiles(page, await quarters());
    await page.locator('input[value="1:1"]').check();
    await expect(page.locator('#cr-width')).toHaveValue('200');
    await expect(page.locator('#cr-x')).toHaveValue('100');

    const box = page.locator('[data-box]');
    await box.scrollIntoViewIfNeeded();
    const area = (await box.boundingBox())!;
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(area.x - 400, area.y + area.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator('#cr-x')).toHaveValue('0');

    await box.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#cr-x')).toHaveValue('4');
    await runTool(page);
    const file = await result(page);
    expect([file.info.width, file.info.height]).toEqual([200, 200]);
  });
});

test('HEIC to JPG converts an iPhone photo', async ({ page }) => {
  test.setTimeout(120_000);
  await openTool(page, '/image/heic-to-jpg/');
  // The wrong ending is on purpose: chat apps often rename HEIC photos.
  await addFiles(page, { name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: await readFile('tests/fixtures/photo.heic') });
  await runTool(page);
  const file = await result(page);
  expect([file.name, file.format, file.info.width, file.info.height]).toEqual(['IMG_1.jpg', 'jpeg', 320, 240]);
  const [red, green, blue] = file.pixel(20, 20);
  expect(red).toBeGreaterThan(200);
  expect(Math.max(green, blue)).toBeLessThan(60);
});
