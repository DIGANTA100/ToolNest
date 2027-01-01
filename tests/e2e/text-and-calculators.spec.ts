import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import jsQR from 'jsqr';
import sharp from 'sharp';
import { download, expect, test } from './helpers';

test('Case Converter changes text and can undo', async ({ page }) => {
  await page.goto('/document/case-converter/');
  const text = page.getByLabel('Your text');
  await text.fill('hello big world');
  await page.getByRole('button', { name: 'UPPER CASE' }).click();
  await expect(text).toHaveValue('HELLO BIG WORLD');
  await page.getByRole('button', { name: 'snake_case' }).click();
  await expect(text).toHaveValue('hello_big_world');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(text).toHaveValue('HELLO BIG WORLD');
});

test('Compare Text marks changes and never runs pasted HTML', async ({ page }) => {
  await page.goto('/document/text-compare/');
  await page.getByLabel('First text').fill('one two three');
  await page.getByLabel('Second text').fill('one <img src=x onerror=alert(1)> three');
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.locator('.diff del').first()).toHaveText('two');
  await expect(page.locator('.diff img')).toHaveCount(0);
  await page.getByLabel('Second text').fill('one two three');
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.locator('[data-summary]')).toHaveText('The two texts are the same.');
});

test('Age Calculator gives an exact age', async ({ page }) => {
  await page.goto('/calculator/age-calculator/');
  await page.getByLabel('Date of birth').fill('2000-05-15');
  await page.getByLabel('Age on this date').fill('2024-05-14');
  await expect(page.locator('[data-age]')).toHaveText('23 years, 11 months and 29 days');
  await expect(page.locator('[data-birthday]')).toHaveText('Turns 24 on Wednesday, in 1 day.');
  await page.getByLabel('Age on this date').fill('1999-01-01');
  await expect(page.getByRole('alert')).toContainText('after the second date');
});

test('Date Difference counts working days', async ({ page }) => {
  await page.goto('/calculator/date-difference/');
  await page.getByLabel('Start date').fill('2024-06-10');
  await page.getByLabel('End date', { exact: true }).fill('2024-06-03');
  await expect(page.locator('[data-days]')).toHaveText('7 days');
  await expect(page.locator('[data-working]')).toHaveText('5');
  await expect(page.locator('[data-names]')).toContainText('swapped');
});

test('Percentage Calculator shows the working', async ({ page }) => {
  await page.goto('/calculator/percentage-calculator/');
  const sum = page.locator('[data-sum="change"]');
  await expect(sum.locator('.sum-answer')).toHaveText('25% increase');
  await sum.locator('input').first().fill('0');
  await expect(sum.locator('.sum-answer')).toHaveText('There is no answer');
  await expect(page.locator('[data-sum="add"] .sum-answer')).toHaveText('1,350');
});

test('Unit Converter converts and swaps', async ({ page }) => {
  await page.goto('/calculator/unit-converter/');
  await page.locator('input[value="temperature"]').check();
  await page.locator('#uc-value').fill('100');
  await expect(page.locator('[data-result-value]')).toHaveText('212');
  await page.getByRole('button', { name: 'Swap' }).click();
  await expect(page.locator('[data-sentence]')).toHaveText('100 °F = 37.777778 °C');
});

test('JSON Formatter formats and points at mistakes', async ({ page }) => {
  await page.goto('/developer/json-formatter/');
  const input = page.getByLabel('Your JSON');
  await input.fill('{"b":12345678901234567890,"a":[1]}');
  await page.getByRole('button', { name: 'Format and check' }).click();
  await expect(page.locator('#jf-output')).toHaveText('{\n  "b": 12345678901234567890,\n  "a": [\n    1\n  ]\n}');
  await input.fill('{\n  "a": 1,\n}');
  await page.getByRole('button', { name: 'Format and check' }).click();
  await expect(page.locator('[data-status]')).toContainText('Line 2, column 9');
  await expect(page.locator('#jf-output')).toBeHidden();
});

test('Password Generator follows the options', async ({ page }) => {
  await page.goto('/developer/password-generator/');
  const password = page.locator('#pg-password');
  await expect(password).toHaveText(/^.{16}$/);
  const first = await password.textContent();
  await page.getByRole('button', { name: 'Make a new one' }).click();
  expect(await password.textContent()).not.toBe(first);
  for (const kind of ['upper', 'symbols', 'digits']) await page.locator(`input[value="${kind}"]`).uncheck();
  await expect(password).toHaveText(/^[a-z]{16}$/);
  await page.locator('input[value="lower"]').uncheck();
  await expect(page.locator('[data-error]')).toContainText('at least one kind');
});

test('QR codes can be scanned after download', async ({ page }) => {
  await page.goto('/utility/qr-code-generator/');
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
  await page.locator('input[value="wifi"]').check();
  await page.getByLabel('Network name').fill('আমার;WiFi');
  await page.locator('#qr-pass').fill('p@ss:word');
  const expected = 'WIFI:T:WPA;S:আমার\\;WiFi;P:p@ss\\:word;;';

  for (const type of ['PNG', 'SVG']) {
    const file = await download(page, page.getByRole('button', { name: `Download ${type}` }));
    const { data, info } = await sharp(file.bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data, type).toBe(expected);
  }
});

test('the first page stays light', async ({ page }) => {
  const sizes: number[] = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('.js')) sizes.push((await response.body().catch(() => Buffer.alloc(0))).length);
  });
  await page.goto('/pdf/merge-pdf/', { waitUntil: 'networkidle' });
  // The PDF library is far larger than this and must load only when it is used.
  expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(60_000);
  // The home page lists every tool. What counts is the compressed size that is sent.
  expect(gzipSync(await readFile('dist/index.html')).length).toBeLessThan(20_000);
});
