import { UserError } from '@/lib/errors';

/** Accepts Bangla digits and the dashes that phone keyboards insert. */
const normalise = (text: string) =>
  text
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/[–—−]/g, '-')
    .replace(/[;،]/g, ',');

/**
 * Reads page ranges such as "1-3, 5, 8-" and returns one list of page
 * numbers, starting at 1, for each part. "8-" means page 8 to the end, and
 * "5-3" runs backwards.
 */
export function parseRanges(text: string, total: number): number[][] {
  const parts = normalise(text)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) throw new UserError('Enter the pages you want, for example 1-3, 5.');

  return parts.map((part) => {
    const match = /^(\d*)\s*(-?)\s*(\d*)$/.exec(part);
    if (!match || (!match[1] && !match[3])) {
      throw new UserError(`“${part}” is not a page range. Write ranges like this: 1-3, 5, 8-10.`);
    }
    const start = match[1] ? Number(match[1]) : 1;
    const end = match[2] ? (match[3] ? Number(match[3]) : total) : start;
    for (const page of [start, end]) {
      if (page < 1 || page > total) {
        throw new UserError(`Page ${page} does not exist. This PDF has ${total} ${total === 1 ? 'page' : 'pages'}.`);
      }
    }
    const step = start <= end ? 1 : -1;
    return Array.from({ length: Math.abs(end - start) + 1 }, (_, index) => start + index * step);
  });
}

/** Cuts pages 1 to `total` into groups of `size`. */
export function chunkPages(total: number, size: number): number[][] {
  if (!Number.isInteger(size) || size < 1) throw new UserError('Enter a whole number of pages, 1 or more.');
  const groups: number[][] = [];
  for (let start = 1; start <= total; start += size) {
    groups.push(Array.from({ length: Math.min(size, total - start + 1) }, (_, index) => start + index));
  }
  return groups;
}

/** Short label for a group of pages, for example "4-9" or "2,5,7". */
export function describePages(pages: number[]): string {
  if (pages.length === 1) return String(pages[0]);
  const consecutive = pages.every((page, index) => index === 0 || Math.abs(page - pages[index - 1]) === 1);
  if (consecutive) return `${pages[0]}-${pages[pages.length - 1]}`;
  return pages.length <= 4 ? pages.join(',') : `${pages[0]}-and-${pages.length - 1}-more`;
}
