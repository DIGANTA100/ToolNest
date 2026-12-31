import { UserError } from '@/lib/errors';

/** Bytes to Base64 in parts, because very long argument lists fail. */
export function bytesToBase64(bytes: Uint8Array): string {
  let text = '';
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const plain = text
    .trim()
    .replace(/^data:[^,]*;base64,/i, '')
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/=+$/, '');
  const wrong = /[^A-Za-z0-9+/]/.exec(plain);
  if (wrong) throw new UserError(`This is not Base64: it contains “${wrong[0]}”.`);
  if (plain.length % 4 === 1) throw new UserError('This Base64 text is incomplete. Check that all of it was copied.');
  const binary = atob(plain);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function encodeBase64(text: string, urlSafe = false): string {
  const encoded = bytesToBase64(new TextEncoder().encode(text));
  return urlSafe ? encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : encoded;
}

/** The text, or null when the bytes are not text. */
export function bytesToText(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return /[\u0000-\u0008\u000e-\u001a]/.test(text) ? null : text;
  } catch {
    return null;
  }
}

/** `whole` keeps the characters that give a web address its structure. */
export function encodeUrl(text: string, whole: boolean): string {
  try {
    return whole ? encodeURI(text).replace(/%25([0-9a-f]{2})/gi, '%$1') : encodeURIComponent(text);
  } catch {
    throw new UserError('The text contains a broken character that can’t be encoded.');
  }
}

export function decodeUrl(text: string, plusIsSpace: boolean): string {
  const source = plusIsSpace ? text.replace(/\+/g, ' ') : text;
  const wrong = /%(?![0-9a-f]{2})/i.exec(source);
  if (wrong) {
    throw new UserError(`There is a % at character ${wrong.index + 1} without two hexadecimal digits after it.`);
  }
  try {
    return decodeURIComponent(source);
  } catch {
    throw new UserError('The codes in this text don’t form valid UTF-8 characters. A part may be missing.');
  }
}

/** Names and values after the question mark, decoded. */
export function queryParts(address: string): [string, string][] {
  const start = address.indexOf('?');
  if (start < 0) return [];
  return [...new URLSearchParams(address.slice(start + 1).split('#')[0])];
}

export interface Jwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

export function decodeJwt(token: string): Jwt {
  const parts = token.trim().replace(/^Bearer\s+/i, '').split('.');
  if (parts.length === 5) throw new UserError('This token is encrypted (JWE). It can’t be read without its key.');
  if (parts.length !== 3) {
    throw new UserError(`A JWT has three parts separated by dots. This text has ${parts.length}.`);
  }
  const read = (part: string, name: string) => {
    let value: unknown;
    try {
      value = JSON.parse(bytesToText(base64ToBytes(part)) ?? '');
    } catch {
      throw new UserError(`The ${name} of this token can’t be read. Check that the whole token was copied.`);
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new UserError(`The ${name} of this token is not a JSON object.`);
    }
    return value as Record<string, unknown>;
  };
  return { header: read(parts[0], 'header'), payload: read(parts[1], 'payload'), signature: parts[2] };
}
