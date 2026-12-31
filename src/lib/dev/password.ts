import { UserError } from '@/lib/errors';

export const characterSets = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
};

export type CharacterSet = keyof typeof characterSets;

export interface PasswordOptions {
  length: number;
  sets: CharacterSet[];
  /** Leaves out characters that are easy to mix up, such as l, 1 and I. */
  avoidLookalikes: boolean;
}

const lookalikes = /[Il1O0o|S5B8Z2]/g;

/** A fair random whole number from 0 up to `limit`, from the secure generator. */
export function randomBelow(limit: number): number {
  const range = 2 ** 32;
  // Values from the uneven tail are thrown away, or small results would come
  // up slightly more often.
  const fairEnd = range - (range % limit);
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= fairEnd);
  return buffer[0] % limit;
}

function pools({ sets, avoidLookalikes }: PasswordOptions): string[] {
  return sets.map((set) => (avoidLookalikes ? characterSets[set].replace(lookalikes, '') : characterSets[set]));
}

export function makePassword(options: PasswordOptions): string {
  const groups = pools(options);
  if (groups.length === 0) throw new UserError('Choose at least one kind of character.');
  if (!Number.isInteger(options.length) || options.length < 6 || options.length > 128) {
    throw new UserError('Choose a length between 6 and 128.');
  }
  const all = groups.join('');
  // Drawing again until every kind appears keeps each valid password equally likely.
  for (;;) {
    const password = Array.from({ length: options.length }, () => all[randomBelow(all.length)]).join('');
    if (groups.every((group) => [...password].some((char) => group.includes(char)))) return password;
  }
}

/** Bits of randomness: each extra bit doubles the number of guesses needed. */
export function passwordBits(options: PasswordOptions): number {
  const size = pools(options).join('').length;
  return size === 0 ? 0 : Math.floor(options.length * Math.log2(size));
}

export function describeStrength(bits: number): string {
  if (bits < 45) return 'Weak';
  if (bits < 65) return 'Fair';
  if (bits < 90) return 'Strong';
  return 'Very strong';
}
