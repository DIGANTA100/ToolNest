import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';

/**
 * Every test fails on a console error, on an uncaught exception, and on any
 * request that leaves our own origin or sends a body. A test can name console
 * messages of a library that are harmless and can't be switched off.
 * On phones and tablets the page must also not scroll sideways after use.
 */
export const test = base.extend<{ harmless: RegExp | null }>({
  harmless: [null, { option: true }],
  page: async ({ page, baseURL, harmless, isMobile }, use) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !harmless?.test(message.text())) problems.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
    page.on('request', (request) => {
      const url = request.url();
      if (!/^(blob|data):/.test(url) && !url.startsWith(baseURL!)) problems.push(`external request: ${url}`);
      if (request.method() !== 'GET') problems.push(`upload: ${request.method()} ${url}`);
    });
    await use(page);
    if (isMobile && !page.isClosed()) {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) problems.push(`the page scrolls sideways by ${overflow} px`);
    }
    expect(problems).toEqual([]);
  },
});

export { expect };

export interface TestFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

export async function makePdf(name: string, pages: number, options: { label?: string; password?: string } = {}): Promise<TestFile> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let page = 1; page <= pages; page += 1) {
    document.addPage([400, 560]).drawText(`${options.label ?? 'Page'} ${page}`, { x: 60, y: 300, size: 40, font });
  }
  if (options.password) document.encrypt({ userPassword: options.password, ownerPassword: options.password });
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) };
}

/** A picture with enough detail to behave like a photo when compressed. */
export async function makeImage(
  name: string,
  width: number,
  height: number,
  options: { orientation?: number; alpha?: boolean } = {},
): Promise<TestFile> {
  const channels = options.alpha ? 4 : 3;
  const pixels = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * channels;
      pixels[at] = (x * 255) / width;
      pixels[at + 1] = (y * 255) / height;
      pixels[at + 2] = 128 + 90 * Math.sin(x / 9) * Math.cos(y / 13);
      if (options.alpha) pixels[at + 3] = x < width / 2 ? 0 : 255;
    }
  }
  const image = sharp(pixels, { raw: { width, height, channels } });
  if (options.orientation) image.withMetadata({ orientation: options.orientation });
  const extension = name.split('.').pop()!;
  const format = extension === 'jpg' ? 'jpeg' : (extension as 'png' | 'webp');
  return { name, mimeType: `image/${format}`, buffer: await image.toFormat(format, { quality: 95 }).toBuffer() };
}

export const textFile = (name: string, content: string, mimeType = 'text/plain'): TestFile => ({
  name,
  mimeType,
  buffer: Buffer.from(content),
});

export async function openTool(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-ready="true"]')).toBeAttached();
}

export async function addFiles(page: Page, files: TestFile | TestFile[]): Promise<void> {
  await page.locator('input[type="file"]').first().setInputFiles(files);
}

export async function download(page: Page, button: Locator): Promise<{ name: string; bytes: Buffer }> {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

/** Presses the main button and waits for the result panel. */
export async function runTool(page: Page): Promise<void> {
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-result]')).toBeVisible({ timeout: 45_000 });
}

/** Fails when part of a control is cut off by the panel around it. */
export async function expectNotClipped(page: Page, inner: string, outer: string): Promise<void> {
  const clipped = await page.locator(inner).evaluateAll((nodes, selector) => {
    return nodes.filter((node) => {
      const box = node.getBoundingClientRect();
      const frame = node.closest(selector)!.getBoundingClientRect();
      return box.width === 0 || box.left < frame.left - 1 || box.right > frame.right + 1;
    }).length;
  }, outer);
  expect(clipped, `${inner} cut off by ${outer}`).toBe(0);
}

export const firstDownload = (page: Page) => page.locator('[data-download]').first();
