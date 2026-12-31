export type FileKind = 'pdf' | 'jpg' | 'png' | 'webp' | 'gif' | 'bmp' | 'avif' | 'heic';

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

export async function readKind(file: Blob): Promise<FileKind | null> {
  return detectKind(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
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
};
