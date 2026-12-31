import { diffArrays } from 'diff';

export interface DiffPart {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export interface CompareOptions {
  by: 'words' | 'lines' | 'letters';
  ignoreCase: boolean;
  ignoreSpaces: boolean;
}

function split(text: string, by: CompareOptions['by']): string[] {
  if (by === 'lines') return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  // A word keeps its vowel signs and joiners, so Bangla letters stay whole.
  if (by === 'words') return text.match(/[\p{L}\p{M}\p{N}‌‍]+|\s+|[^\p{L}\p{M}\p{N}\s‌‍]/gu) ?? [];
  if (typeof Intl.Segmenter === 'undefined') return [...text];
  return [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(text)].map((part) => part.segment);
}

/** Compares two texts. Returns null when they are too different to compare in time. */
export function compareTexts(before: string, after: string, options: CompareOptions): DiffPart[] | null {
  const key = (token: string) => {
    let value = options.ignoreCase ? token.toLowerCase() : token;
    if (options.ignoreSpaces) value = value.replace(/\s+/g, ' ').replace(options.by === 'lines' ? /^ | $/g : /$^/, '');
    return value;
  };
  const clean = (text: string) => text.replace(/\r\n?/g, '\n');
  const changes = diffArrays(split(clean(before), options.by), split(clean(after), options.by), {
    comparator: (left, right) => key(left) === key(right),
    timeout: 6000,
  });
  if (!changes) return null;
  return changes.map((change) => ({
    type: change.added ? 'added' : change.removed ? 'removed' : 'same',
    text: change.value.join(''),
  }));
}

export function countChanges(parts: DiffPart[]): { added: number; removed: number } {
  const words = (type: DiffPart['type']) =>
    parts
      .filter((part) => part.type === type)
      .reduce((sum, part) => sum + (part.text.match(/[\p{L}\p{M}\p{N}‌‍]+/gu)?.length ?? 0), 0);
  return { added: words('added'), removed: words('removed') };
}
