export interface TextPiece {
  str: string;
  /** PDF matrix. The last two numbers are the position. */
  transform: number[];
  height: number;
  hasEOL: boolean;
}

/** Puts the pieces of a page back together as lines and paragraphs. */
export function joinText(pieces: TextPiece[]): string {
  let text = '';
  let lineY: number | null = null;
  let lineHeight = 0;
  let fresh = true;
  for (const { str, transform, height, hasEOL } of pieces) {
    if (str.trim() !== '') {
      const y = transform[5];
      if (fresh && lineY !== null && text !== '') {
        // A gap of almost two lines starts a new paragraph.
        const gap = Math.abs(lineY - y);
        if (gap > Math.max(height, lineHeight) * 1.75) text += '\n';
      }
      lineY = y;
      if (height > 0) lineHeight = height;
      fresh = false;
    }
    text += str;
    if (hasEOL) {
      text += '\n';
      fresh = true;
    }
  }
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t ]+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .normalize('NFC');
}
