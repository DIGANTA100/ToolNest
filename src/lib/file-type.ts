export type FileKind = 'pdf' | 'jpg' | 'png' | 'webp' | 'gif' | 'bmp' | 'avif' | 'heic' | 'xlsx' | 'docx' | 'csv';

const latin = (bytes: Uint8Array) => String.fromCharCode(...bytes);

/**
 * Finds out what a file really is from its first bytes. File names and MIME
 * types can't be trusted: phones often save HEIC photos with a .jpg name.
 */
export function detectKind(head: Uint8Array): FileKind | null {
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpg';
  if (head[0] === 0x89 && latin(head.subarray(1, 4)) === 'PNG') return 'png';
  const start = latin(head.subarray(0, 12));
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'webp';
  if (start.startsWith('GIF8')) return 'gif';
  if (start.startsWith('BM')) return 'bmp';
  if (start.slice(4, 8) === 'ftyp') {
    const brands = latin(head.subarray(8, 40));
    if (/avif|avis/.test(brands)) return 'avif';
    if (/heic|heix|hevc|hevx|heim|heis|mif1|msf1/.test(brands)) return 'heic';
  }
  // The PDF header may sit anywhere in the first 1024 bytes.
  if (latin(head.subarray(0, 1024)).includes('%PDF-')) return 'pdf';
  return null;
}

/** Office files are ZIP files and tables are plain text, so their names decide. */
function detectByName(head: Uint8Array, name: string): FileKind | null {
  const extension = /\.(\w+)$/.exec(name.toLowerCase())?.[1] ?? '';
  const zip = head[0] === 0x50 && head[1] === 0x4b;
  // Old .xls and .doc files. They are let in, so that the tool can explain what to do.
  const old = head[0] === 0xd0 && head[1] === 0xcf;
  if ((zip || old) && /^(xlsx|xlsm|xltx|xls)$/.test(extension)) return 'xlsx';
  if ((zip || old) && /^(docx|docm|dotx|doc)$/.test(extension)) return 'docx';
  const wide = (head[0] === 0xff && head[1] === 0xfe) || (head[0] === 0xfe && head[1] === 0xff);
  if (/^(csv|tsv|tab|txt)$/.test(extension) && (wide || !head.includes(0))) return 'csv';
  return null;
}

export async function readKind(file: Blob): Promise<FileKind | null> {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  return detectKind(head) ?? detectByName(head, file instanceof File ? file.name : '');
}

export const kindLabels: Record<FileKind, string> = {
  pdf: 'PDF',
  jpg: 'JPG',
  png: 'PNG',
  webp: 'WebP',
  gif: 'GIF',
  bmp: 'BMP',
  avif: 'AVIF',
  heic: 'HEIC',
  xlsx: 'Excel (.xlsx)',
  docx: 'Word (.docx)',
  csv: 'CSV',
};
