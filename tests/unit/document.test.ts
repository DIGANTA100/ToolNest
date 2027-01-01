import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { toDocx } from '@/lib/document/docx';
import { htmlPage, toPlainText, type DocNode } from '@/lib/document/model';
import { insertBlock, toggleAround, toggleLines, type Change } from '@/lib/text/markdown';

const text = (value: string, ...marks: string[]): DocNode => ({ type: 'text', text: value, marks: marks.map((type) => ({ type })) });
const paragraph = (...content: DocNode[]): DocNode => ({ type: 'paragraph', content });
const item = (...content: DocNode[]): DocNode => ({ type: 'listItem', content });
const link: DocNode = { type: 'text', text: 'link', marks: [{ type: 'link', attrs: { href: 'https://example.com/?a=1&b=2' } }] };

const sample: DocNode = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1, textAlign: 'center' }, content: [text('Plan & <goals>')] },
    paragraph(text('Bold', 'bold'), text(' and '), link, { type: 'hardBreak' }, text('বাংলা', 'italic', 'underline')),
    {
      type: 'bulletList',
      content: [item(paragraph(text('one'))), item(paragraph(text('two')), { type: 'orderedList', attrs: { start: 1 }, content: [item(paragraph(text('deep')))] })],
    },
    { type: 'orderedList', attrs: { start: 3 }, content: [item(paragraph(text('three'))), item(paragraph(text('four')))] },
    { type: 'blockquote', content: [paragraph(text('wise')), paragraph(text('words'))] },
    { type: 'codeBlock', content: [text('a\n  b')] },
    { type: 'horizontalRule' },
    paragraph(text('end')),
  ],
};

it('toPlainText keeps lists, quotes and lines', () => {
  expect(toPlainText(sample)).toBe(
    'Plan & <goals>\n\nBold and link\nবাংলা\n\n• one\n• two\n  1. deep\n\n3. three\n4. four\n\n> wise\n> \n> words\n\na\n  b\n\n----------\n\nend',
  );
});

it('htmlPage escapes the title', () => {
  expect(htmlPage('A </title><script>', '<p>x</p>')).toContain('<title>A &lt;/title&gt;&lt;script&gt;</title>');
});

describe('toDocx', () => {
  const partsOf = async (document: DocNode) => {
    const files = unzipSync(new Uint8Array(await (await toDocx(document, 'Plan')).arrayBuffer()));
    return (name: string) => strFromU8(files[`word/${name}`]);
  };

  it('writes formatting, links, lists and Bangla', async () => {
    const part = await partsOf(sample);
    const xml = part('document.xml');
    expect(xml).toContain('Plan &amp; &lt;goals&gt;');
    expect(xml).toContain('w:val="Heading1"');
    expect(xml).toContain('<w:jc w:val="center"/>');
    expect(xml).toMatch(/<w:b\/>.{0,120}Bold/);
    expect(xml).toMatch(/<w:i\/>.{0,120}<w:u .{0,120}বাংলা/);
    expect(part('_rels/document.xml.rels')).toContain('https://example.com/?a=1&amp;b=2');
    expect(xml.match(/<w:numPr>/g)).toHaveLength(5);
    expect(part('numbering.xml')).toContain('<w:start w:val="3"/>');
    expect(part('styles.xml')).toContain('Nirmala UI');
  });

  it('leaves out characters that would damage the file', async () => {
    const part = await partsOf({ type: 'doc', content: [paragraph(text('a\u0000\u000bb'))] });
    expect(part('document.xml')).toContain('>ab<');
  });
});

describe('Markdown buttons', () => {
  /** Shows the text after the change, with the selection in square marks. */
  const apply = (value: string, { from, to, insert, start, end }: Change) => {
    const result = value.slice(0, from) + insert + value.slice(to);
    return `${result.slice(0, start)}«${result.slice(start, end)}»${result.slice(end)}`;
  };
  const around = (value: string, start: number, end: number) => apply(value, toggleAround(value, start, end, '**', 'bold'));
  const lines = (value: string, start: number, end: number, sign: Parameters<typeof toggleLines>[3]) => apply(value, toggleLines(value, start, end, sign));

  it('puts signs around words and removes them', () => {
    expect(around('say hello now', 4, 9)).toBe('say **«hello»** now');
    expect(around('say hello now', 3, 10)).toBe('say **«hello»** now');
    expect(around('say **hello** now', 6, 11)).toBe('say «hello» now');
    expect(around('say **hello** now', 4, 13)).toBe('say «hello» now');
    expect(around('', 0, 0)).toBe('**«bold»**');
  });

  it('changes whole lines', () => {
    expect(lines('one\ntwo\nthree', 1, 6, '- ')).toBe('«- one\n- two»\nthree');
    expect(lines('- one\n- two', 0, 11, '- ')).toBe('«one\ntwo»');
    expect(lines('- one\n\n- two', 0, 12, '1. ')).toBe('«1. one\n\n2. two»');
    expect(lines('title', 2, 2, '## ')).toBe('## title«»');
    expect(lines('# title', 2, 2, '## ')).toBe('## title«»');
    expect(lines('', 0, 0, '- [ ] ')).toBe('- [ ] «»');
    expect(lines('a\nb\n', 0, 2, '> ')).toBe('«> a»\nb\n');
  });

  it('puts blocks on their own lines', () => {
    expect(apply('text', insertBlock('text', 4, '---'))).toBe('text\n\n---«»\n\n');
    expect(apply('a\nb', insertBlock('a\nb', 2, '---'))).toBe('a\n\n---«»\n\nb');
  });
});
