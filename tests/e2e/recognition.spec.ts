import { PDFDocument } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import { addFiles, download, expect, firstDownload, openTool, test, type TestFile } from './helpers';

/** Draws lines of text with the font of the site, like a clean scan. */
async function scan(page: Page, name: string, lines: string[]): Promise<TestFile> {
  const data = await page.evaluate(async (lines) => {
    await document.fonts.load("44px 'Hind Siliguri'", lines.join(''));
    const canvas = document.createElement('canvas');
    canvas.width = 1100;
    canvas.height = 120 + lines.length * 90;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#111';
    context.font = "44px 'Hind Siliguri', sans-serif";
    lines.forEach((line, index) => context.fillText(line, 60, 100 + index * 90));
    return canvas.toDataURL('image/png').split(',')[1];
  }, lines);
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

async function read(page: Page): Promise<string> {
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-result]')).toBeVisible({ timeout: 90_000 });
  return page.getByLabel(/Text that was found/).inputValue();
}

test.describe('Image to Text', () => {
  test.setTimeout(150_000);

  test('reads English from a picture and a scanned PDF', async ({ page }) => {
    await openTool(page, '/image/image-to-text/');
    const picture = await scan(page, 'note.png', ['The meeting starts at 10:30 on Monday.', 'Please bring 25 copies of the report.']);
    const document = await PDFDocument.create();
    const image = await document.embedPng(picture.buffer);
    document.addPage([550, 200]).drawImage(image, { x: 0, y: 0, width: 550, height: 150 });
    await addFiles(page, [picture, { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) }]);
    const text = await read(page);
    expect(text.match(/The meeting starts at 10:30 on Monday\./g)).toHaveLength(2);
    expect(text).toContain('Please bring 25 copies of the report.');
    const file = await download(page, firstDownload(page));
    expect(file.name).toBe('note.txt');
    expect(file.bytes.toString()).toContain('25 copies');
  });

  test.describe('in Bangla', () => {
    // The language file names two settings that newer versions of the engine dropped.
    test.use({ harmless: /^Warning: Parameter not found: (segsearch_max_futile_classifications|classify_misfit_junk_penalty)\s*$/ });

    test('reads Bangla', async ({ page }, info) => {
      test.skip(info.project.name === 'phone', 'the same engine as chromium');
      await openTool(page, '/image/image-to-text/');
      await addFiles(page, await scan(page, 'bangla.png', ['আমার সোনার বাংলা আমি তোমায় ভালোবাসি', 'চিরদিন তোমার আকাশ তোমার বাতাস']));
      await page.locator('input[value="ben"]').check();
      await expect(page.locator('[data-size]')).toHaveText('3 MB');
      const text = await read(page);
      for (const word of ['আমার', 'সোনার', 'বাংলা', 'তোমার', 'আকাশ', 'বাতাস']) expect(text).toContain(word);
    });
  });

  test('can be cancelled and explains empty pictures', async ({ page }) => {
    await openTool(page, '/image/image-to-text/');
    await addFiles(page, await scan(page, 'empty.png', ['']));
    await page.locator('[data-run]').click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('[data-progress]')).toBeHidden();
    await page.locator('[data-run]').click();
    await expect(page.locator('[data-error]')).toContainText('No text was found', { timeout: 90_000 });
  });
});
