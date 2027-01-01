import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  TextRun,
  type IParagraphOptions,
  type ParagraphChild,
} from 'docx';
import type { DocNode } from './model';

const headings = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3] as const;
const alignments = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED } as const;
const MONO = 'Courier New';
/** One step to the right, in twentieths of a point. */
const STEP = 567;
const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** Characters that are not allowed in the XML of a Word file. */
const clean = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '');

function runs(nodes: DocNode[] = []): ParagraphChild[] {
  return nodes.map((node) => {
    if (node.type === 'hardBreak') return new TextRun({ break: 1 });
    const has = (type: string) => node.marks?.some((mark) => mark.type === type) || undefined;
    const link = node.marks?.find((mark) => mark.type === 'link')?.attrs?.href as string | undefined;
    const run = new TextRun({
      text: clean(node.text ?? ''),
      bold: has('bold'),
      italics: has('italic'),
      strike: has('strike'),
      underline: has('underline') && !link ? {} : undefined,
      font: has('code') && MONO,
      style: link ? 'Hyperlink' : undefined,
    });
    return link ? new ExternalHyperlink({ link, children: [run] }) : run;
  });
}

interface Place {
  /** How far lists are nested, or -1 outside of lists. */
  level: number;
  quote: boolean;
}

/** Turns the document of the text editor into a Word file. */
export async function toDocx(document: DocNode, title: string): Promise<Blob> {
  // Each numbered list gets its own counter, so the next one starts again.
  const lists: { reference: string; start: number }[] = [];

  function blocks(nodes: DocNode[] = [], place: Place, first: Partial<IParagraphOptions> = {}): Paragraph[] {
    return nodes.flatMap((node, index) => {
      const shared: Partial<IParagraphOptions> = {
        ...(place.quote
          ? { border: { left: { style: BorderStyle.SINGLE, size: 18, space: 10, color: 'AAAAAA' } }, indent: { left: STEP * (place.level + 2) } }
          : {}),
        ...(place.level >= 0 ? (index === 0 ? first : { indent: { left: STEP * (place.level + 1) } }) : {}),
        alignment: alignments[node.attrs?.textAlign as keyof typeof alignments],
      };
      switch (node.type) {
        case 'heading':
          return [new Paragraph({ ...shared, heading: headings[Math.min(3, node.attrs?.level ?? 1) - 1], children: runs(node.content) })];
        case 'bulletList':
        case 'orderedList': {
          const level = Math.min(8, place.level + 1);
          let reference = 'bullets';
          if (node.type === 'orderedList') {
            reference = `numbers-${lists.length}`;
            lists.push({ reference, start: node.attrs?.start ?? 1 });
          }
          return (node.content ?? []).flatMap((item) => blocks(item.content, { ...place, level }, { numbering: { reference, level } }));
        }
        case 'blockquote':
          return blocks(node.content, { ...place, quote: true });
        case 'codeBlock':
          return (node.content?.[0]?.text ?? '')
            .split('\n')
            .map(
              (line) =>
                new Paragraph({
                  ...shared,
                  spacing: { after: 0 },
                  shading: { type: ShadingType.CLEAR, fill: 'F2F2F2' },
                  children: [new TextRun({ text: clean(line), font: MONO, size: 20 })],
                }),
            )
            .concat(new Paragraph({}));
        case 'horizontalRule':
          return [new Paragraph({ thematicBreak: true })];
        default:
          return [new Paragraph({ ...shared, children: runs(node.content) })];
      }
    });
  }

  const children = blocks(document.content, { level: -1, quote: false });
  const indent = (level: number) => ({ paragraph: { indent: { left: STEP * (level + 1), hanging: STEP / 2 } } });
  const heading = (size: number, before: number) => ({ run: { size, bold: true }, paragraph: { spacing: { before, after: 100 }, keepNext: true } });
  const file = new Document({
    title: clean(title),
    creator: '',
    lastModifiedBy: '',
    styles: {
      default: {
        document: {
          // Word uses the "cs" font for scripts such as Bangla.
          run: { font: { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Nirmala UI' }, size: 22 },
          paragraph: { spacing: { after: 140, line: 276 } },
        },
        heading1: heading(36, 280),
        heading2: heading(28, 240),
        heading3: heading(24, 200),
      },
    },
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: LEVELS.map((level) => ({ level, format: LevelFormat.BULLET, text: ['•', '◦', '▪'][level % 3], alignment: AlignmentType.LEFT, style: indent(level) })),
        },
        ...lists.map(({ reference, start }) => ({
          reference,
          levels: LEVELS.map((level) => ({ level, start, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: AlignmentType.LEFT, style: indent(level) })),
        })),
      ],
    },
    sections: [{ children }],
  });
  return Packer.toBlob(file);
}
