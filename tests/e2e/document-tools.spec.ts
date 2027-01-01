import type { Page } from '@playwright/test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { download, expect, makeImage, test, textFile, type TestFile } from './helpers';

const save = (page: Page, name: string) => download(page, page.getByRole('button', { name, exact: true }));
const openFile = (page: Page, file: TestFile) => page.locator('[data-file]').setInputFiles(file);

/** Notes what the page looks like when the print window would open. */
const catchPrinting = (page: Page) =>
  page.addInitScript(() => {
    window.print = () => {
      (window as any).printed = { title: document.title, text: document.querySelector('.print-sheet')?.textContent, heading: document.querySelector('.print-sheet h1')?.getAttribute('align') };
    };
  });
const printed = (page: Page) => page.evaluate(() => (window as any).printed);

/** A small but complete Word file. */
async function makeDocx(): Promise<TestFile> {
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const picture = '<w:r><w:drawing><wp:inline><wp:docPr id="1" name="p" descr="A chart"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rId2"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  const cell = (text: string) => `<w:tc><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:tc>`;
  const parts = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    '_rels/.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/hyperlink" Target="javascript:alert(1)" TargetMode="External"/><Relationship Id="rId2" Type="${rel}/image" Target="media/a.png"/><Relationship Id="rId3" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'word/styles.xml': `<?xml version="1.0"?><w:styles ${w}><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`,
    'word/document.xml': `<?xml version="1.0"?><w:document ${w}><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Yearly report</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Strong </w:t></w:r><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>আমাদের কাজ</w:t></w:r></w:p><w:p><w:hyperlink r:id="rId1"><w:r><w:t>bad link</w:t></w:r></w:hyperlink></w:p><w:tbl><w:tr>${cell('Month')}${cell('Total')}</w:tr></w:tbl><w:p>${picture}</w:p></w:body></w:document>`,
  };
  const files: Record<string, Uint8Array> = Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, strToU8(text)]));
  files['word/media/a.png'] = new Uint8Array((await makeImage('a.png', 40, 20)).buffer);
  return { name: 'report.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(zipSync(files)) };
}

test('Text Editor formats, keeps a draft and saves files', async ({ page }) => {
  await catchPrinting(page);
  await page.goto('/document/text-editor/');
  const paper = page.getByRole('textbox', { name: 'Your text' });
  await page.getByRole('button', { name: 'Download Word file' }).click();
  await expect(page.locator('[data-error]')).toContainText('Write something first');

  await page.getByLabel('Name of the document').fill('My letter');
  await paper.click();
  await page.getByLabel('Kind of paragraph').selectOption('1');
  await page.keyboard.type('Dear Mina');
  await page.getByRole('button', { name: 'Centre' }).click();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Kind of paragraph')).toHaveValue('0');
  await page.getByRole('button', { name: 'Bold' }).click();
  await expect(page.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('Thank you');
  await page.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type(' for ');
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  await page.getByLabel('Address').fill('example.com');
  await page.getByRole('button', { name: 'Set link' }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Numbered list' }).click();
  await page.keyboard.type('one');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('দুই');
  await expect(page.locator('[data-count]')).toHaveText('8 words');
  await expect(page.locator('[data-saved]')).toHaveText('Draft saved.');

  const word = await save(page, 'Download Word file');
  expect(word.name).toBe('My letter.docx');
  const xml = strFromU8(unzipSync(new Uint8Array(word.bytes))['word/document.xml']);
  expect(xml).toMatch(/Heading1.*Dear Mina.*<w:b\/>.*Thank you.*example\.com.*<w:numPr>.*one.*দুই/s);
  const text = await save(page, 'Download text');
  expect(text.bytes.toString()).toBe('Dear Mina\n\nThank you for example.com\n\n1. one\n2. দুই');
  const html = await save(page, 'Download HTML');
  expect(html.bytes.toString()).toMatch(/<title>My letter<\/title>.*<h1 style="text-align: center;?">Dear Mina<\/h1>.*<strong>Thank you<\/strong>/s);
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  expect(await printed(page)).toEqual({ title: 'My letter', text: 'Dear MinaThank you for example.comoneদুই', heading: 'center' });

  await page.reload();
  await expect(paper).toContainText('Thank you');
  await expect(page.getByLabel('Name of the document')).toHaveValue('My letter');
  await page.getByLabel('Keep a draft in this browser').uncheck();
  await page.reload();
  await expect(paper).toHaveText('');
  await expect(page.getByLabel('Keep a draft in this browser')).not.toBeChecked();
});

test('Text Editor opens files safely', async ({ page }) => {
  await page.goto('/document/text-editor/');
  const paper = page.getByRole('textbox', { name: 'Your text' });
  await openFile(page, await makeDocx());
  await expect(paper.locator('h1')).toHaveText('Yearly report');
  await expect(paper.locator('strong')).toHaveText('Strong');
  await expect(paper.locator('a')).toHaveCount(0);
  await openFile(page, textFile('bad.html', '<h2>Hi</h2><img src="https://example.com/x.png" onerror="alert(1)"><script>alert(2)</script><p>there</p>', 'text/html'));
  await expect(paper.locator('h2')).toHaveText('Hi');
  await expect(paper).toContainText('there');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(paper.locator('h1')).toHaveText('Yearly report');
  await openFile(page, textFile('list.md', '- a\n- b', 'text/markdown'));
  await expect(paper.locator('li')).toHaveCount(2);
  await openFile(page, textFile('photo.pdf', 'x'));
  await expect(page.locator('[data-error]')).toContainText('opens Word (.docx)');
});

test('Word File Viewer shows and converts a file', async ({ page }) => {
  await catchPrinting(page);
  await page.goto('/document/word-viewer/');
  await openFile(page, await makeDocx());
  const content = page.locator('[data-content]');
  await expect(content.locator('h1')).toHaveText('Yearly report');
  await expect(content.locator('u')).toHaveText('আমাদের কাজ');
  await expect(content.locator('td')).toHaveText(['Month', 'Total']);
  await expect(content.getByAltText('A chart')).toBeVisible();
  await expect(content.locator('a[href^="javascript"]')).toHaveCount(0);
  await expect(page.locator('[data-facts]')).toContainText('9 words');
  expect((await save(page, 'Download text')).bytes.toString()).toMatch(/^Yearly report\n+Strong আমাদের কাজ\n+bad link/);
  expect((await save(page, 'Download HTML')).bytes.toString()).toContain('data:image/png;base64');
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  expect(await printed(page)).toMatchObject({ title: 'report', text: expect.stringContaining('Yearly report') });

  await openFile(page, { name: 'old.doc', mimeType: 'application/msword', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) });
  await expect(page.locator('[data-status]')).toContainText('old Word file');
  await openFile(page, { name: 'broken.docx', mimeType: 'application/zip', buffer: Buffer.from('PK\u0003\u0004 nothing') });
  await expect(page.locator('[data-status]')).toContainText('can’t be opened');
  await openFile(page, textFile('a.docx', 'plain text'));
  await expect(page.locator('[data-status]')).toContainText('not a Word file');
});

test('Markdown Editor previews and saves', async ({ page }, info) => {
  await catchPrinting(page);
  await page.goto('/document/markdown-editor/');
  const input = page.getByLabel('Markdown text');
  const output = page.locator('[data-output]');
  await input.fill('# Title\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n- [x] done\n\n![Cat](https://example.com/cat.png) <img src=x onerror="alert(1)"><script>alert(1)</script>\n\n[go](javascript:alert(1)) https://example.com');
  if (info.project.name === 'phone') {
    await expect(output).toBeHidden();
    await page.locator('input[value="read"]').check();
  }
  await expect(output.locator('h1')).toHaveText('Title');
  await expect(output.locator('td')).toHaveText(['1', '2']);
  await expect(output.locator('input[type="checkbox"]')).toBeChecked();
  await expect(output).toContainText('[Picture: Cat]');
  await expect(output.locator('script, [onerror], a[href^="javascript"], img')).toHaveCount(0);
  await expect(output.locator('a[href="https://example.com"]')).toHaveAttribute('rel', /noopener/);
  const html = (await save(page, 'Download HTML')).bytes.toString();
  expect(html).toContain('<img src="https://example.com/cat.png" alt="Cat">');
  expect(html).not.toContain('alert');
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  expect((await printed(page)).text).toContain('Title');

  if (info.project.name === 'phone') await page.locator('input[value="write"]').check();
  await input.fill('hello world');
  await input.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(6, 11));
  await page.getByRole('button', { name: 'Bold' }).click();
  await expect(input).toHaveValue('hello **world**');
  await page.keyboard.press('Control+b');
  await expect(input).toHaveValue('hello world');
  await page.getByRole('button', { name: 'Heading' }).click();
  await expect(input).toHaveValue('## hello world');
  await page.getByRole('button', { name: 'Table' }).click();
  await expect(output.locator('table')).toHaveCount(1);
  await expect(page.locator('[data-saved]')).toHaveText('Draft saved.');
  await page.reload();
  await expect(input).toHaveValue(/^## hello world\n\n\| Name/);
  await openFile(page, textFile('notes.md', 'বাংলা *লেখা*', 'text/markdown'));
  const file = await save(page, 'Download Markdown');
  expect([file.name, file.bytes.toString()]).toEqual(['notes.md', 'বাংলা *লেখা*']);
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(input).toHaveValue('');
});

test('printing shows only the document', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'only Chromium can save a PDF in a test');
  await catchPrinting(page);
  await page.goto('/document/markdown-editor/');
  await page.getByLabel('Markdown text').fill('# Only this\n\nবাংলা text');
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await page.pdf()), verbosity: 0 }).promise;
  expect(pdf.numPages).toBe(1);
  const { items } = await (await pdf.getPage(1)).getTextContent();
  const text = items.map((item) => ('str' in item ? item.str : '')).join('');
  expect(text).toMatch(/^Only this/);
  expect(text).not.toContain('ToolNest');
});
