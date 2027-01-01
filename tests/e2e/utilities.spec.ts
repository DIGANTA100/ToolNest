import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { download, expect, test } from './helpers';

/** Reads a code with the same engine that many scanner apps use. */
async function scan(image: Buffer) {
  await prepareZXingModule({
    overrides: { wasmBinary: (await readFile('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm')).buffer as ArrayBuffer },
    fireImmediately: true,
  });
  const png = await sharp(image).flatten({ background: '#fff' }).png().toBuffer();
  return (await readBarcodes(new Uint8Array(png), { tryHarder: true })).map((code) => code.text);
}

test('Barcode Generator makes barcodes that can be scanned', async ({ page }) => {
  await page.goto('/utility/barcode-generator/');
  const text = page.getByLabel('Text or number');
  const cases = [
    ['CODE128', 'Box 12/A', 'Box 12/A'],
    ['EAN13', '400638133393', '4006381333931'],
    ['EAN8', '9638507', '96385074'],
    ['UPC', '03600029145', /^0?036000291452$/],
    ['CODE39', 'abc-1', 'ABC-1'],
    ['ITF14', '1540014128876', '15400141288763'],
  ] as const;
  for (const [kind, input, expected] of cases) {
    await page.getByLabel('Kind of barcode').selectOption(kind);
    await text.fill(input);
    for (const type of ['PNG', 'SVG']) {
      const file = await download(page, page.getByRole('button', { name: `Download ${type}` }));
      const found = await scan(file.bytes);
      expect(found, `${kind} ${type}`).toHaveLength(1);
      expect(found[0], `${kind} ${type}`).toMatch(expected instanceof RegExp ? expected : new RegExp(`^${expected}$`));
    }
  }
  await text.fill('12');
  await expect(page.locator('[data-error]')).toContainText('You entered 2');
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
});

test.describe('scanner', () => {
  test('reads codes from a picture and shows where a link leads', async ({ page }) => {
    await page.goto('/utility/qr-code-generator/');
    await page.locator('#qr-link').fill('https://example.com/menu?id=1');
    const link = await download(page, page.getByRole('button', { name: 'Download PNG' }));
    await page.locator('input[value="wifi"]').check();
    await page.getByLabel('Network name').fill('ক্যাফে;1');
    await page.locator('#qr-pass').fill('p:1');
    const wifi = await download(page, page.getByRole('button', { name: 'Download PNG' }));

    await page.goto('/utility/code-scanner/');
    const picker = page.locator('[data-file]');
    await picker.setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: link.bytes });
    await expect(page.locator('.found')).toContainText('This link opens example.com', { timeout: 20_000 });
    await expect(page.getByRole('link', { name: 'Open the link' })).toHaveAttribute('href', 'https://example.com/menu?id=1');
    await picker.setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: wifi.bytes });
    await expect(page.locator('.found')).toContainText('Network: ক্যাফে;1 · Password: p:1');
    await expect(page.getByRole('link', { name: 'Open the link' })).toHaveCount(0);

    const empty = await sharp({ create: { width: 200, height: 200, channels: 3, background: '#ccc' } }).png().toBuffer();
    await picker.setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: empty });
    await expect(page.locator('[data-status]')).toContainText('No code was found');
  });

  test('explains a blocked camera', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: () => Promise.reject(new DOMException('no', 'NotAllowedError')) },
      });
    });
    await page.goto('/utility/code-scanner/');
    await page.getByRole('button', { name: 'Scan with the camera' }).click();
    await expect(page.locator('[data-status]')).toContainText('camera is blocked');
    await expect(page.getByRole('button', { name: 'Choose a picture' })).toBeVisible();
  });

  test('reads a code from a moving camera picture and stops the camera', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'needs a canvas stream');
    await page.goto('/utility/qr-code-generator/');
    await page.locator('#qr-link').fill('https://example.com/live');
    const code = await download(page, page.getByRole('button', { name: 'Download PNG' }));
    await page.addInitScript((data) => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      setInterval(() => {
        const context = canvas.getContext('2d')!;
        context.fillStyle = '#999';
        context.fillRect(0, 0, 640, 480);
        context.drawImage(image, 180, 100, 280, 280);
      }, 50);
      const stream = canvas.captureStream(20);
      (window as any).testStream = stream;
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => stream } });
    }, code.bytes.toString('base64'));
    await page.goto('/utility/code-scanner/');
    await page.getByRole('button', { name: 'Scan with the camera' }).click();
    await expect(page.locator('.found-text')).toHaveText('https://example.com/live', { timeout: 20_000 });
    expect(await page.evaluate(() => (window as any).testStream.getTracks()[0].readyState)).toBe('ended');
  });
});

test('Stopwatch measures time and laps', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.goto('/utility/stopwatch/');
  // Real time would add to the result in a slow browser.
  await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'));
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.fastForward(61_000);
  await page.getByRole('button', { name: 'Lap', exact: true }).click();
  await page.clock.fastForward(5_000);
  await page.getByRole('button', { name: 'Lap', exact: true }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('tbody tr').first()).toContainText('00:05.00');
  await expect(page.locator('[data-time]')).toHaveText('01:06.00');
  await page.clock.fastForward(5_000);
  await expect(page.locator('[data-time]')).toHaveText('01:06.00');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('[data-time]')).toHaveText('00:00.00');
});

test('Countdown Timer pauses and rings', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.goto('/utility/countdown-timer/');
  await page.getByRole('button', { name: '3 min', exact: true }).click();
  await page.clock.runFor(60_000);
  await expect(page.locator('[data-time]')).toHaveText('02:00');
  await expect(page).toHaveTitle(/^02:00/);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.clock.runFor(30_000);
  await expect(page.locator('[data-time]')).toHaveText('02:00');
  await page.getByRole('button', { name: 'Go on' }).click();
  await page.clock.runFor(121_000);
  await expect(page.locator('[data-done]')).toBeVisible();
  await page.getByRole('button', { name: 'Stop the alarm' }).click();
  await page.getByRole('button', { name: 'Set a new time' }).click();
  await page.getByLabel('Minutes').fill('0');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('[data-error]')).toBeVisible();
});

test('Time Zone Converter converts and notes the next day', async ({ page }) => {
  await page.goto('/utility/time-zone-converter/');
  await page.getByLabel('In this time zone').selectOption('Europe/London');
  await page.getByLabel('Date and time').fill('2024-07-01T20:00');
  const row = (name: string) => page.locator('[data-list] > div', { hasText: name });
  await expect(row('Dhaka')).toContainText(/Tue.*2 Jul.*1:00.*UTC\+6, next day/);
  await expect(row('New York')).toContainText(/3:00.*UTC−4/);
  await page.getByLabel('Add another place').selectOption({ label: 'Kathmandu (Asia)' });
  await expect(row('Kathmandu')).toContainText('UTC+5:45');
  await page.getByRole('button', { name: 'Remove Kathmandu (Asia)' }).click();
  await expect(row('Kathmandu')).toHaveCount(0);
});

test('Random Picker picks numbers and names', async ({ page }) => {
  await page.goto('/utility/random-picker/');
  await page.getByLabel('Largest').fill('6');
  await page.getByLabel('How many', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Pick' }).click();
  const numbers = (await page.locator('[data-answer]').textContent())!.split(', ').sort();
  expect(numbers).toEqual(['1', '2', '3', '4', '5', '6']);
  await page.getByLabel('How many', { exact: true }).fill('7');
  await page.getByRole('button', { name: 'Pick' }).click();
  await expect(page.locator('[data-error]')).toContainText('only 6 different');
  await page.locator('input[value="names"]').check();
  await page.getByLabel('One name on each line').fill('রহিম\nকরিম\n\nMina');
  await page.getByLabel(/Take picked names/).check();
  await page.getByRole('button', { name: 'Pick' }).click();
  const winner = (await page.locator('[data-answer]').textContent())!;
  expect(['রহিম', 'করিম', 'Mina']).toContain(winner);
  await expect(page.getByLabel('One name on each line')).not.toHaveValue(new RegExp(winner));
});

test('Typing Test measures speed in Bangla', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
  await page.goto('/utility/typing-test/');
  await page.getByLabel('Language').selectOption('bn');
  const words = (await page.locator('[data-passage]').textContent())!.trim().split(' ');
  const typed = `${words.slice(0, 10).join(' ')} ভুল `;
  await page.getByLabel(/Type the text here/).fill(typed);
  await expect(page.locator('.is-right')).toHaveCount(10);
  await expect(page.locator('.is-wrong')).toHaveCount(1);
  await page.clock.runFor(61_000);
  const speed = Math.round([...`${words.slice(0, 10).join(' ')} `.normalize('NFC')].length / 5);
  await expect(page.locator('[data-speed]')).toHaveText(`${speed} words per minute`);
  await expect(page.locator('[data-wrong]')).toHaveText('1');
});
