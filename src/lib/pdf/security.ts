import { PDFDict, PDFDocument, PDFInvalidObject, PDFName, PDFRawStream, type PDFObject } from '@cantoo/pdf-lib';
import { messages, UserError } from '@/lib/errors';
import { loadPdf } from './document';

/** Locks a PDF with AES-256, the strongest method that PDF programs support. */
export async function protectPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) throw new UserError('Enter a password first.');
  if (new TextEncoder().encode(password).length > 127) throw new UserError('This password is too long. Use at most 127 characters, or about 42 in Bangla.');
  const document = await loadPdf(bytes);
  // Files for archives (PDF/A) say that they are never locked. That note must
  // go, or the file would contradict itself.
  const lock = () => document.encrypt({ userPassword: password, ownerPassword: password, algorithm: 'AES-256' });
  try {
    lock();
  } catch (error) {
    if (!(error instanceof Error) || !/PDF\/A/.test(error.message)) throw error;
    document.catalog.delete(PDFName.of('Metadata'));
    lock();
  }
  return document.save();
}

export type LockState = 'open' | 'limited' | 'locked';

async function tryPassword(bytes: Uint8Array, password: string): Promise<PDFDocument | null> {
  try {
    const document = await PDFDocument.load(bytes, { updateMetadata: false, password });
    document.getPageCount();
    return document;
  } catch (error) {
    const text = error instanceof Error ? error.message : '';
    if (/password/i.test(text)) return null;
    if (/encrypt|crypt/i.test(text)) throw new UserError('This PDF is locked in a way that this tool can’t open, for example with a certificate.');
    throw new UserError(messages.damagedPdf);
  }
}

/** "limited" files open without a password, but forbid printing or copying. */
export async function lockState(bytes: Uint8Array): Promise<LockState> {
  try {
    await loadPdf(bytes);
    return 'open';
  } catch (error) {
    if (!(error instanceof UserError) || error.message !== messages.encrypted) throw error;
  }
  return (await tryPassword(bytes, '')) ? 'limited' : 'locked';
}

const has = (dict: PDFDict, ...keys: string[]) => keys.every((key) => dict.has(PDFName.of(key)));

/**
 * The library keeps the old file index and the lock itself as loose objects.
 * Some programs would find them and ask for the password again.
 */
function isLockRemains(object: PDFObject): boolean {
  if (object instanceof PDFDict) return has(object, 'Filter', 'O', 'U', 'P');
  if (object instanceof PDFRawStream) return ['/XRef', '/ObjStm'].includes(String(object.dict.get(PDFName.of('Type'))));
  if (!(object instanceof PDFInvalidObject)) return false;
  const bytes = new Uint8Array(object.sizeInBytes());
  object.copyBytesInto(bytes, 0);
  return /\/Type\s*\/XRef/.test(new TextDecoder('latin1').decode(bytes));
}

export async function unlockPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const document = await tryPassword(bytes, password);
  if (!document) throw new UserError(password ? 'This password is wrong. Check capital letters and the language of your keyboard.' : 'Enter the password of this PDF.');
  for (const [ref, object] of document.context.enumerateIndirectObjects()) if (isLockRemains(object)) document.context.delete(ref);
  return document.save();
}
