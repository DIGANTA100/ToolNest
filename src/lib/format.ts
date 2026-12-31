export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1023.5 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : Number(value.toFixed(value >= 10 ? 1 : 2))} ${units[unit]}`;
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

/** File name without its extension. */
export const baseName = (name: string) => name.replace(/\.[^.]+$/, '') || 'file';

/** Makes text safe to use as a file name on every system. Bangla is kept. */
export function safeName(text: string, fallback: string): string {
  const cleaned = text
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\.(pdf|jpe?g|png|webp|svg|txt)$/i, '')
    .replace(/^[. ]+|[. ]+$/g, '');
  return cleaned || fallback;
}

/** Describes a change in size, for example "1.2 MB to 300 KB, 75% smaller". */
export function sizeChange(before: number, after: number): string {
  const sizes = `${formatBytes(before)} to ${formatBytes(after)}`;
  if (before === 0 || after === before) return sizes;
  const percent = Math.round(Math.abs(1 - after / before) * 100);
  return `${sizes}, ${percent}% ${after < before ? 'smaller' : 'larger'}`;
}

/** Gives every name in a list a unique value so files in a ZIP never collide. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const extension = dot > 0 ? name.slice(dot) : '';
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n += 1) candidate = `${stem} (${n})${extension}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}
