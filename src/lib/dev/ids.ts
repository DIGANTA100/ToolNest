const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const layout = (digits: string) =>
  [digits.slice(0, 8), digits.slice(8, 12), digits.slice(12, 16), digits.slice(16, 20), digits.slice(20)].join('-');

/** RFC 9562. Version 4 is random; version 7 starts with the time, so it sorts by age. */
export function makeUuid(version: 4 | 7, now = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  if (version === 7) {
    for (let index = 0; index < 6; index += 1) bytes[index] = Math.floor(now / 2 ** (8 * (5 - index))) % 256;
  }
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return layout(hex(bytes));
}

export const hashNames = ['SHA-256', 'SHA-512', 'SHA-384', 'SHA-1'] as const;
export type HashName = (typeof hashNames)[number];

export async function hash(name: HashName, data: Uint8Array<ArrayBuffer>): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest(name, data)));
}
