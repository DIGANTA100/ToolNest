import { PDFDocument } from '@cantoo/pdf-lib';
import { messages, UserError } from '@/lib/errors';

/** Looks for the mark that closes a file, or an older version inside it. */
function hasEnding(bytes: Uint8Array): boolean {
  const endings = ['%%EOF', 'startxref'].map((text) => [...text].map((letter) => letter.charCodeAt(0)));
  for (let at = bytes.length - 1; at >= 0; at -= 1) {
    for (const codes of endings) {
      if (bytes[at] === codes[0] && codes.every((code, index) => bytes[at + index] === code)) return true;
    }
  }
  return false;
}

/**
 * True for a download that stopped halfway. The library would open such a file
 * with the pages that it finds, and the others would be lost without a word.
 */
export function isCutOff(bytes: Uint8Array): boolean {
  const read = (part: Uint8Array) => new TextDecoder('latin1').decode(part);
  if (read(bytes.subarray(-1024)).includes('%%EOF')) return false;
  // Files for fast web view have a first closing mark near the start, but also say how long they are.
  const start = read(bytes.subarray(0, 1024));
  const length = /\/Linearized/.test(start) ? Number(/\/L\s+(\d+)/.exec(start)?.[1] ?? 0) : 0;
  return bytes.length < length || !hasEnding(bytes);
}

/** Opens a PDF and turns library errors into messages for the visitor. */
export async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
  if (isCutOff(bytes)) throw new UserError(messages.damagedPdf);
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(bytes, { updateMetadata: false });
    // Damaged files sometimes open but fail as soon as the pages are read.
    document.getPageCount();
  } catch (error) {
    const encrypted = error instanceof Error && /encrypt/i.test(`${error.name} ${error.message}`);
    throw new UserError(encrypted ? messages.encrypted : messages.damagedPdf);
  }
  if (document.getPageCount() === 0) throw new UserError('This PDF has no pages.');
  return document;
}

export async function newPdf(): Promise<PDFDocument> {
  const document = await PDFDocument.create();
  document.setProducer('ToolNest');
  document.setCreator('ToolNest');
  return document;
}
