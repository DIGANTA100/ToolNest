import { degrees, PDFDocument, PDFName } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { messages } from '@/lib/errors';
import { fillForm } from '@/lib/pdf/form';
import { lockState, protectPdf, unlockPdf } from '@/lib/pdf/security';
import { addPageNumbers, addWatermark, isWestern, numberLabels, visiblePage } from '@/lib/pdf/stamp';
import { joinText } from '@/lib/pdf/text';

async function sample(pages: number, rotate = 0): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (let page = 1; page <= pages; page += 1) {
    const added = document.addPage([300, 400]);
    added.drawText(`Page ${page}`, { x: 20, y: 200 });
    added.setRotation(degrees(rotate));
  }
  return document.save();
}

/** Text with its position, read by PDF.js. */
async function read(bytes: Uint8Array, password?: string) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), password, verbosity: 0 }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const view = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    pages.push(
      items.filter((item): item is any => 'str' in item && item.str.trim() !== '').map((item) => {
        const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
        return { text: item.str as string, x: Math.round(x), y: Math.round(y) };
      }),
    );
  }
  return pages;
}

describe('page numbers', () => {
  it('makes labels', () => {
    expect(numberLabels(3, { format: 'page-n-of-total', language: 'en', start: 1, from: 2 })).toEqual([null, 'Page 1 of 2', 'Page 2 of 2']);
    expect(numberLabels(2, { format: 'n-of-total', language: 'bn', start: 9, from: 1 })).toEqual(['৯ / ১০', '১০ / ১০']);
    expect(() => numberLabels(2, { format: 'n', language: 'en', start: 1, from: 3 })).toThrow('from 1 to 2');
    expect(() => numberLabels(2, { format: 'n', language: 'en', start: 1.5, from: 1 })).toThrow('whole number');
  });

  it.each([0, 90, 180, 270])('sits at the bottom of a page turned by %i degrees', async (rotate) => {
    const output = await addPageNumbers(await sample(2, rotate), { labels: [null, '2'], pictures: [], place: 'bottom-left', size: 12, margin: 30 });
    const [first, second] = await read(output);
    expect(first).toHaveLength(1);
    const height = rotate % 180 === 0 ? 400 : 300;
    expect(second.find((item) => item.text === '2')).toEqual({ text: '2', x: 30, y: height - 30 });
  });

  it('respects the visible part of a cropped page', async () => {
    const document = await PDFDocument.load(await sample(1));
    const page = document.getPage(0);
    page.setCropBox(50, 60, 200, 100);
    page.setRotation(degrees(-90));
    const view = visiblePage(page);
    expect([view.width, view.height, view.angle]).toEqual([100, 200, 270]);
    expect(view.at(0, 0)).toEqual({ x: 50, y: 160 });
  });
});

describe('watermark', () => {
  it('marks only the chosen pages', async () => {
    const base = { mark: { text: 'DRAFT' }, scale: 0.6, opacity: 0.3, colour: [1, 0, 0] as [number, number, number] };
    const pages = await read(await addWatermark(await sample(2, 90), { ...base, layout: 'diagonal', pages: [2] }));
    expect(pages[0]).toHaveLength(1);
    expect(pages[1].filter((item) => item.text === 'DRAFT')).toHaveLength(1);
    const [tiled] = await read(await addWatermark(await sample(1), { ...base, layout: 'tiles', scale: 0.4, pages: [1] }));
    expect(tiled.filter((item) => item.text === 'DRAFT').length).toBeGreaterThan(8);
  });

  it('knows which text needs a picture', () => {
    expect(isWestern('Café – 5 €')).toBe(true);
    expect(isWestern('খসড়া')).toBe(false);
    expect(isWestern('a → b')).toBe(false);
  });
});

describe('passwords', () => {
  it.each(['secret', 'পাসওয়ার্ড ১'])('locks and unlocks with %s', async (password) => {
    const locked = await protectPdf(await sample(2), password);
    expect(await lockState(locked)).toBe('locked');
    expect(new TextDecoder('latin1').decode(locked)).toContain('/AESV3');
    // Another program can open it with the password only.
    await expect(read(locked)).rejects.toThrow(/password/i);
    expect((await read(locked, password))[1][0].text).toBe('Page 2');
    await expect(unlockPdf(locked, 'wrong')).rejects.toThrow('password is wrong');
    await expect(unlockPdf(locked, '')).rejects.toThrow('Enter the password');
    const open = await unlockPdf(locked, password);
    expect(await lockState(open)).toBe('open');
    expect((await read(open))[1][0].text).toBe('Page 2');
  });

  it('removes limits from files that open without a password', async () => {
    const document = await PDFDocument.load(await sample(1));
    document.encrypt({ ownerPassword: 'owner', userPassword: '', permissions: { printing: false } });
    const limited = await document.save();
    expect(await lockState(limited)).toBe('limited');
    expect(await lockState(await unlockPdf(limited, ''))).toBe('open');
  });

  it('opens files with older methods', async () => {
    for (const algorithm of ['AES-128', 'RC4-128', 'RC4-40'] as const) {
      const document = await PDFDocument.load(await sample(1));
      document.encrypt({ userPassword: 'old', ownerPassword: 'x', algorithm, allowWeakCryptography: true });
      const open = await unlockPdf(await document.save(), 'old');
      expect((await read(open))[0][0].text, algorithm).toBe('Page 1');
    }
  });

  it('locks archive files and reports damaged ones', async () => {
    const document = await PDFDocument.load(await sample(1));
    const xml = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description></rdf:RDF></x:xmpmeta>';
    document.catalog.set(PDFName.of('Metadata'), document.context.register(document.context.stream(xml, { Type: 'Metadata', Subtype: 'XML' })));
    const locked = await protectPdf(await document.save(), 'a');
    expect(await lockState(locked)).toBe('locked');
    await expect(lockState(new TextEncoder().encode('%PDF-1.7 nonsense'))).rejects.toThrow(messages.damagedPdf);
  });
});

describe('forms', () => {
  async function formFile() {
    const document = await PDFDocument.create();
    const page = document.addPage([300, 400]);
    const form = document.getForm();
    form.createTextField('name').addToPage(page, { x: 20, y: 300, width: 200, height: 20 });
    form.createTextField('bangla').addToPage(page, { x: 20, y: 270, width: 200, height: 20 });
    form.createCheckBox('agree').addToPage(page, { x: 20, y: 240, width: 15, height: 15 });
    const radio = form.createRadioGroup('size');
    radio.addOptionToPage('small', page, { x: 20, y: 200, width: 15, height: 15 });
    radio.addOptionToPage('large', page, { x: 60, y: 200, width: 15, height: 15 });
    const city = form.createDropdown('city');
    city.addOptions(['Dhaka', 'Khulna']);
    city.addToPage(page, { x: 20, y: 160, width: 100, height: 20 });
    return document.save();
  }

  it('fills every kind of field', async () => {
    const source = await formFile();
    const values = [
      { name: 'name', value: 'Mina' },
      { name: 'agree', value: true },
      { name: 'size', value: '1' },
      { name: 'city', value: 'Khulna' },
      { name: 'missing', value: 'x' },
    ];
    const filled = await PDFDocument.load(await fillForm(source, { values, pictures: [], placements: [], replaced: ['bangla'], flatten: false }));
    const form = filled.getForm();
    expect(form.getTextField('name').getText()).toBe('Mina');
    expect(form.getCheckBox('agree').isChecked()).toBe(true);
    expect(form.getRadioGroup('size').getSelected()).toBe('large');
    expect(form.getDropdown('city').getSelected()).toEqual(['Khulna']);
    expect(form.getFieldMaybe('bangla')).toBeUndefined();

    const flat = await fillForm(source, { values, pictures: [], placements: [], replaced: [], flatten: true });
    expect((await PDFDocument.load(flat)).getForm().getFields()).toHaveLength(0);
    expect((await read(flat))[0].map((item) => item.text)).toEqual(expect.arrayContaining(['Mina', 'Khulna']));
  });

  it('names a field that can not take a value', async () => {
    await expect(
      fillForm(await formFile(), { values: [{ name: 'size', value: '9' }], pictures: [], placements: [], replaced: [], flatten: false }),
    ).rejects.toThrow('“size”');
  });
});

it('joins text into lines and paragraphs', () => {
  const piece = (str: string, y: number, hasEOL = true) => ({ str, transform: [10, 0, 0, 10, 0, y], height: 10, hasEOL });
  expect(joinText([piece('One ', 100, false), piece('line  ', 100), piece('next', 88), piece('', 88), piece('New paragraph', 60)])).toBe('One line\nnext\n\nNew paragraph');
  expect(joinText([])).toBe('');
  expect(joinText([piece('ইংের\0জি', 100)])).toBe('ইংের\uFFFDজি');
});
