import { PDFDocument } from '@cantoo/pdf-lib';
import { messages, UserError } from '@/lib/errors';

/** Opens a PDF and turns library errors into messages for the visitor. */
export async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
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
