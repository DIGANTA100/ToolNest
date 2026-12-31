import { randomBelow } from '@/lib/dev/password';
import { UserError } from '@/lib/errors';

/** Takes `count` items in a random order. Every item can come up once. */
export function pickItems<T>(items: T[], count: number, below: (limit: number) => number = randomBelow): T[] {
  const pool = [...items];
  const chosen: T[] = [];
  while (chosen.length < count && pool.length > 0) {
    const index = below(pool.length);
    chosen.push(pool[index]);
    pool[index] = pool[pool.length - 1];
    pool.pop();
  }
  return chosen;
}

export function randomNumbers(
  low: number,
  high: number,
  count: number,
  unique: boolean,
  below: (limit: number) => number = randomBelow,
): number[] {
  if (![low, high].every(Number.isSafeInteger)) throw new UserError('Enter whole numbers for the smallest and largest number.');
  if (low > high) throw new UserError('The smallest number is larger than the largest number.');
  const range = high - low + 1;
  if (range > 2 ** 32) throw new UserError('This range is too large. Use a range of at most 4 billion numbers.');
  if (!Number.isInteger(count) || count < 1 || count > 1000) throw new UserError('Choose from 1 to 1,000 numbers.');
  if (!unique) return Array.from({ length: count }, () => low + below(range));
  if (count > range) throw new UserError(`There are only ${range.toLocaleString('en')} different numbers in this range.`);
  const seen = new Set<number>();
  if (count > range / 2) return pickItems(Array.from({ length: range }, (_, index) => low + index), count, below);
  while (seen.size < count) seen.add(low + below(range));
  return [...seen];
}
