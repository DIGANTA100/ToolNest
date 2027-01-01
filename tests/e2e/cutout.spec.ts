import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { addFiles, download, expect, firstDownload, openTool, test, type TestFile } from './helpers';

/** An orange mug in the middle of a pale wall. */
async function mug(): Promise<TestFile> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700">
    <defs>
      <linearGradient id="w" x2="0" y2="1"><stop stop-color="#dfe6ea"/><stop offset="1" stop-color="#b9c4ca"/></linearGradient>
      <linearGradient id="m"><stop stop-color="#b3470f"/><stop offset=".4" stop-color="#f58a3c"/><stop offset="1" stop-color="#a83e0a"/></linearGradient>
    </defs>
    <rect width="900" height="700" fill="url(#w)"/><ellipse cx="450" cy="560" rx="190" ry="24" fill="#8d999f"/>
    <path d="M570 270c130-30 130 200 0 180" fill="none" stroke="#a83e0a" stroke-width="34"/>
    <path d="M300 200h290l-18 330q-127 40-254 0z" fill="url(#m)"/><ellipse cx="445" cy="200" rx="145" ry="30" fill="#5d2405"/>
  </svg>`;
  return { name: 'mug.png', mimeType: 'image/png', buffer: await sharp(Buffer.from(svg)).removeAlpha().png().toBuffer() };
}

async function save(page: Page) {
  const file = await download(page, firstDownload(page));
  const { data, info } = await sharp(file.bytes).raw().toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number) => [...data.subarray((y * info.width + x) * info.channels, (y * info.width + x + 1) * info.channels)];
  return { name: file.name, info, pixel };
}

const run = async (page: Page) => {
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-result]')).toBeVisible({ timeout: 90_000 });
};

/** Draws a short line with the brush. The place is given in pixels of the picture. */
async function brush(page: Page, x: number, y: number) {
  const canvas = page.locator('[data-canvas]');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const scale = box.width / 900;
  await page.mouse.move(box.x + (x - 30) * scale, box.y + y * scale);
  await page.mouse.down();
  await page.mouse.move(box.x + (x + 30) * scale, box.y + y * scale, { steps: 4 });
  await page.mouse.up();
}

test.describe('Background Remover', () => {
  test.setTimeout(150_000);

  test('cuts out the subject and takes corrections', async ({ page }) => {
    await openTool(page, '/image/remove-background/');
    await addFiles(page, await mug());
    await expect(page.locator('[data-stage]')).toBeHidden();
    await run(page);
    let result = await save(page);
    expect(result.name).toBe('mug-cutout.png');
    expect(result.info).toMatchObject({ width: 900, height: 700, channels: 4 });
    expect(result.pixel(440, 380)[3]).toBeGreaterThan(240);
    for (const [x, y] of [[40, 40], [860, 40], [100, 400], [450, 60]]) expect(result.pixel(x, y)[3]).toBeLessThan(10);

    // Erase a part of the mug and bring back a part of the wall.
    await brush(page, 440, 380);
    await expect(page.locator('[data-result]')).toBeHidden();
    await page.getByRole('radio', { name: 'Bring back' }).check();
    await brush(page, 100, 400);
    await page.getByRole('button', { name: 'Save the picture' }).click();
    result = await save(page);
    expect(result.pixel(440, 380)[3]).toBe(0);
    expect(result.pixel(100, 400)[3]).toBe(255);

    const undo = page.getByRole('button', { name: 'Undo' });
    await undo.click();
    await undo.click();
    await expect(undo).toBeDisabled();
    await page.getByRole('radio', { name: /One colour/ }).check();
    await page.getByLabel('Colour', { exact: true }).fill('#00ff00');
    await page.getByRole('button', { name: 'Save the picture' }).click();
    result = await save(page);
    expect(result.name).toBe('mug-cutout.jpg');
    const [red, green, blue] = result.pixel(100, 400);
    expect(red).toBeLessThan(12);
    expect(green).toBeGreaterThan(243);
    expect(blue).toBeLessThan(12);
    expect(result.pixel(440, 380)[0]).toBeGreaterThan(180);
  });

  test('can be cancelled and says when there is no subject', async ({ page }) => {
    await openTool(page, '/image/remove-background/');
    const wall = await sharp({ create: { width: 500, height: 400, channels: 3, background: '#8899aa' } }).png().toBuffer();
    await addFiles(page, { name: 'wall.png', mimeType: 'image/png', buffer: wall });
    await page.locator('[data-run]').click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('[data-progress]')).toBeHidden();
    await expect(page.locator('[data-stage]')).toBeHidden();
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-error]')).toContainText('No clear subject', { timeout: 90_000 });
  });
});
