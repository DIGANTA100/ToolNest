export interface CleanOptions {
  /** Remove spaces at both ends of a line and repeated spaces inside it. */
  spaces: boolean;
  empty: boolean;
  duplicates: boolean;
  ignoreCase: boolean;
  order: 'keep' | 'az' | 'za' | 'short' | 'reverse' | 'shuffle';
}

export interface CleanResult {
  text: string;
  before: number;
  after: number;
  duplicates: number;
}

/** Numbers inside lines sort by value, so "item 2" comes before "item 10". */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'variant' });

export function cleanLines(text: string, options: CleanOptions, random: () => number = Math.random): CleanResult {
  const source = text === '' ? [] : text.split(/\r\n|\r|\n/);
  let lines = source;
  if (options.spaces) lines = lines.map((line) => line.replace(/[^\S\n]+/g, ' ').trim());
  if (options.empty) lines = lines.filter((line) => line.trim() !== '');
  let duplicates = 0;
  if (options.duplicates) {
    const seen = new Set<string>();
    lines = lines.filter((line) => {
      // Empty lines separate paragraphs, so they are not treated as repeats.
      if (line.trim() === '') return true;
      const key = (options.ignoreCase ? line.toLocaleLowerCase() : line).normalize('NFC');
      if (seen.has(key)) {
        duplicates += 1;
        return false;
      }
      seen.add(key);
      return true;
    });
  }
  lines = [...lines];
  if (options.order === 'az') lines.sort(collator.compare);
  if (options.order === 'za') lines.sort((a, b) => collator.compare(b, a));
  if (options.order === 'short') lines.sort((a, b) => [...a].length - [...b].length);
  if (options.order === 'reverse') lines.reverse();
  if (options.order === 'shuffle') {
    for (let index = lines.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [lines[index], lines[other]] = [lines[other], lines[index]];
    }
  }
  return { text: lines.join('\n'), before: source.length, after: lines.length, duplicates };
}
