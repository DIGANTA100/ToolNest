import { download, expect, test, textFile } from './helpers';

test('Base64 encodes, decodes and recognises files', async ({ page }) => {
  await page.goto('/developer/base64/');
  await page.getByLabel('Your text').fill('বাংলা ok');
  await expect(page.locator('#b6-output')).toHaveValue('4Kas4Ka+4KaC4Kay4Ka+IG9r');
  await page.locator('input[value="decode"]').check();
  await page.locator('#b6-input').fill('4Kas4Ka+4KaC4Kay4Ka+IG9r');
  await expect(page.locator('#b6-output')).toHaveValue('বাংলা ok');
  await page.locator('#b6-input').fill('data:image/png;base64,iVBORw0KGgo=');
  const file = await download(page, page.getByRole('button', { name: 'Download the file' }));
  expect([file.name, file.bytes.length]).toEqual(['decoded.png', 8]);
  await page.locator('#b6-input').fill('not base64!');
  await expect(page.locator('[data-status]')).toContainText('“!”');
});

test('URL Encoder encodes, decodes and lists values', async ({ page }) => {
  await page.goto('/developer/url-encoder/');
  await page.getByLabel('Text or address').fill('a b&c');
  await expect(page.locator('#ue-output')).toHaveValue('a%20b%26c');
  await page.locator('input[value="decode"]').check();
  await page.getByLabel('Text or address').fill('https://x.com/?q=%E0%A6%A1+1');
  await expect(page.locator('#ue-output')).toHaveValue('https://x.com/?q=ড 1');
  await expect(page.locator('tbody tr')).toHaveText('qড 1');
});

test('UUID Generator makes the amount asked for', async ({ page }) => {
  await page.goto('/developer/uuid-generator/');
  await page.getByLabel('How many').fill('20');
  await page.locator('input[value="7"]').check();
  const list = (await page.locator('#uu-output').textContent())!.split('\n');
  expect(new Set(list).size).toBe(20);
  for (const id of list) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('Hash Generator hashes text and files', async ({ page }) => {
  await page.goto('/developer/hash-generator/');
  const sha = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  await page.getByLabel('Your text').fill('abc');
  await expect(page.locator('[data-hash="SHA-256"]')).toHaveText(sha);
  await page.getByLabel(/Compare with/).fill(sha.toUpperCase());
  await expect(page.locator('[data-match]')).toContainText('SHA-256 hash matches');
  await page.locator('[data-file]').setInputFiles(textFile('other.txt', 'abd'));
  await expect(page.locator('[data-match]')).toContainText('different');
});

test('Timestamp Converter works both ways', async ({ page }) => {
  await page.goto('/developer/timestamp-converter/');
  await page.getByLabel('Timestamp', { exact: true }).fill('1700000000');
  await expect(page.locator('#ts-iso')).toHaveText('2023-11-14T22:13:20.000Z');
  await expect(page.locator('#ts-read')).toHaveText('seconds');
  await expect(page.getByLabel('Unit')).toHaveValue('');
  await page.getByLabel('Unit').selectOption({ label: 'Milliseconds' });
  await expect(page.locator('#ts-iso')).toHaveText('1970-01-20T16:13:20.000Z');
  await page.locator('#ts-zone').selectOption('utc');
  await page.getByLabel('Date and time').fill('2023-11-14T22:13:20');
  await expect(page.locator('#ts-millis')).toHaveText('1700000000000');
  await page.getByLabel('Timestamp', { exact: true }).fill('hello');
  await expect(page.locator('[data-error]')).toBeVisible();
});

test('Color Converter reads and writes colours', async ({ page }) => {
  await page.goto('/developer/color-converter/');
  await page.getByLabel('Or type a colour').fill('hsl(0 100% 50%)');
  await expect(page.locator('[data-values]')).toContainText('#ff0000');
  await expect(page.locator('[data-on-black]')).toHaveText('5.25 : 1');
  await page.getByLabel('Or type a colour').fill('nope');
  await expect(page.locator('[data-error]')).toBeVisible();
});

test('Regex Tester marks matches and survives a runaway pattern', async ({ page }) => {
  await page.goto('/developer/regex-tester/');
  await expect(page.locator('.marked mark')).toHaveText(['09-17', '10-14']);
  await page.getByLabel(/Replace with/).fill('$2-$1');
  await expect(page.locator('#rx-output')).toHaveValue('Call between 17-09 or 14-10.');
  await page.getByLabel('Pattern').fill('(a+)+$');
  // Safari's engine gives up by itself and reports no match.
  await page.getByLabel('Text to search').fill(`${'a'.repeat(40)}!`);
  await expect(page.locator('[data-status]')).toContainText(/stopped after 2 seconds|No matches/, { timeout: 15_000 });
  await page.getByLabel('Pattern').fill('(');
  await expect(page.locator('[data-status]')).toHaveClass(/message-error/);
  await page.getByLabel('Pattern').fill('a!');
  await expect(page.locator('.marked mark')).toHaveText(['a!']);
});

test('JWT Decoder reads a token and warns about trust', async ({ page }) => {
  await page.goto('/developer/jwt-decoder/');
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  await page.getByLabel('Your token').fill(`${part({ alg: 'HS256' })}.${part({ name: 'রহিম <b>', exp: 1516239022 })}.x`);
  await expect(page.locator('#jw-payload')).toContainText('রহিম <b>');
  await expect(page.locator('[data-status]')).toHaveText('This token has expired.');
  await expect(page.locator('[data-result]')).toContainText('signature has not been checked');
});

test('Lorem Ipsum makes paragraphs', async ({ page }) => {
  await page.goto('/developer/lorem-ipsum/');
  await page.getByLabel('How many').fill('4');
  await expect(page.locator('#li-output')).toHaveValue(/^Lorem ipsum dolor sit amet[^]*\n\n[^]*\n\n[^]*\n\n/);
});

test('Code Minifier shrinks code and reports mistakes', async ({ page }) => {
  await page.goto('/developer/code-minifier/');
  const run = page.getByRole('button', { name: 'Minify', exact: true });
  await page.getByLabel('Your code').fill('function add(first, second) {\n  // sum\n  return first + second;\n}');
  await run.click();
  await expect(page.locator('#cm-output')).toHaveValue('function add(n,d){return n+d}');
  await page.getByLabel('Your code').fill('let a = ;');
  await run.click();
  await expect(page.locator('[data-status]')).toContainText('Line 1, column 9');
  await page.locator('[data-file]').setInputFiles(textFile('site.css', '/* x */ a { color: #ff0000; margin: 0px }', 'text/css'));
  await expect(page.locator('#cm-output')).toHaveValue('a{color:red;margin:0}');
  const file = await download(page, page.getByRole('button', { name: 'Download' }));
  expect(file.name).toBe('site.min.css');
  await page.getByLabel('Your code').fill('a { color red }');
  await run.click();
  await expect(page.locator('[data-status]')).toContainText('Line 1');
});
