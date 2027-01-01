/**
 * Reads and removes the hidden details of a photo. The picture data itself is
 * copied byte for byte, so nothing is compressed again.
 */
import { UserError } from '@/lib/errors';

export type PhotoKind = 'jpg' | 'png' | 'webp';

export interface PhotoDetails {
  /** Name and value of every detail that can be shown. */
  facts: [string, string][];
  /** Latitude and longitude in degrees. */
  place?: [number, number];
  /** Kinds of hidden data that were found, in plain words. */
  found: string[];
  orientation: number;
}

interface Part {
  /** Where the part starts and ends, including its header. */
  from: number;
  to: number;
  name: string;
  /** Where its content starts and ends. */
  start: number;
  end: number;
}

const damaged = () => new UserError('This picture seems to be damaged, so its details can’t be removed safely.');
const latin = (bytes: Uint8Array) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
const startsWith = (bytes: Uint8Array, at: number, text: string) => latin(bytes.subarray(at, at + text.length)) === text;
const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function join(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    result.set(part, at);
    at += part.length;
  }
  return result;
}

/* Splitting the three file formats into parts */

function jpegParts(bytes: Uint8Array): Part[] {
  const parts: Part[] = [];
  let at = 2;
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) throw damaged();
    const from = at;
    // Any number of 0xff bytes may stand before a marker.
    while (bytes[at] === 0xff) at += 1;
    const marker = bytes[at];
    at += 1;
    if (marker === undefined) throw damaged();
    if (marker === 0xd9) {
      parts.push({ from, to: at, name: 'end', start: at, end: at });
      return parts;
    }
    if (at + 2 > bytes.length) throw damaged();
    const start = at + 2;
    const end = at + ((bytes[at] << 8) | bytes[at + 1]);
    if (end < start || end > bytes.length) throw damaged();
    at = end;
    if (marker === 0xda) {
      // Picture data goes on until the next marker. 0xff00 and restarts belong to it.
      while (at < bytes.length && !(bytes[at] === 0xff && bytes[at + 1] !== 0 && bytes[at + 1] !== 0xff && !(bytes[at + 1] >= 0xd0 && bytes[at + 1] <= 0xd7))) at += 1;
    }
    const name = marker === 0xfe ? 'comment' : marker >= 0xe0 && marker <= 0xef ? `app${marker - 0xe0}` : 'picture';
    parts.push({ from, to: at, name, start, end });
  }
  // Cameras sometimes leave out the end marker.
  return parts;
}

function pngParts(bytes: Uint8Array): Part[] {
  const view = viewOf(bytes);
  const parts: Part[] = [];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const end = at + 8 + view.getUint32(at);
    if (end + 4 > bytes.length) throw damaged();
    const name = latin(bytes.subarray(at + 4, at + 8));
    parts.push({ from: at, to: end + 4, name, start: at + 8, end });
    at = end + 4;
    if (name === 'IEND') return parts;
  }
  throw damaged();
}

function webpParts(bytes: Uint8Array): Part[] {
  const view = viewOf(bytes);
  const total = Math.min(bytes.length, 8 + view.getUint32(4, true));
  const parts: Part[] = [];
  let at = 12;
  while (at + 8 <= total) {
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size;
    if (end > total) throw damaged();
    const to = Math.min(total, end + (size % 2));
    parts.push({ from: at, to, name: latin(bytes.subarray(at, at + 4)), start: at + 8, end });
    at = to;
  }
  if (parts.length === 0) throw damaged();
  return parts;
}

const split = { jpg: jpegParts, png: pngParts, webp: webpParts };

/* Reading EXIF */

const names: Record<number, string> = {
  0x010e: 'Description',
  0x010f: 'Camera maker',
  0x0110: 'Camera model',
  0x0131: 'Software',
  0x0132: 'Changed on',
  0x013b: 'Author',
  0x8298: 'Copyright',
  0x9003: 'Taken on',
  0xa430: 'Camera owner',
  0xa431: 'Camera serial number',
  0xa434: 'Lens',
};

function readTiff(tiff: Uint8Array, details: PhotoDetails): void {
  if (tiff.length < 8) return;
  const view = viewOf(tiff);
  const little = view.getUint16(0) === 0x4949;
  const sizes = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8];
  const place: Record<number, string | number[]> = {};

  const read = (offset: number, gps: boolean, depth: number) => {
    if (offset < 8 || offset + 2 > tiff.length || depth > 2) return;
    const count = view.getUint16(offset, little);
    for (let index = 0; index < count; index += 1) {
      const entry = offset + 2 + index * 12;
      if (entry + 12 > tiff.length) return;
      const tag = view.getUint16(entry, little);
      const type = view.getUint16(entry + 2, little);
      const length = view.getUint32(entry + 4, little);
      const bytes = (sizes[type] ?? 1) * length;
      const at = bytes > 4 ? view.getUint32(entry + 8, little) : entry + 8;
      if (at + bytes > tiff.length) continue;
      if (!gps && (tag === 0x8769 || tag === 0x8825)) {
        read(view.getUint32(entry + 8, little), tag === 0x8825, depth + 1);
      } else if (!gps && tag === 0x0112) {
        const value = view.getUint16(at, little);
        if (value >= 1 && value <= 8) details.orientation = value;
      } else if (gps && type === 5 && length === 3) {
        place[tag] = [0, 1, 2].map((part) => view.getUint32(at + part * 8, little) / (view.getUint32(at + part * 8 + 4, little) || 1));
      } else if (type === 2) {
        const text = new TextDecoder().decode(tiff.subarray(at, at + length)).split('\0')[0].trim();
        if (gps) place[tag] = text;
        else if (names[tag] && text) details.facts.push([names[tag], tag === 0x9003 || tag === 0x0132 ? text.replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3') : text]);
      }
    }
  };
  read(view.getUint32(4, little), false, 0);

  const degrees = (reference: number, value: number, negative: string) => {
    const parts = place[value];
    if (!Array.isArray(parts)) return null;
    const sum = parts[0] + parts[1] / 60 + parts[2] / 3600;
    return place[reference] === negative ? -sum : sum;
  };
  const latitude = degrees(1, 2, 'S');
  const longitude = degrees(3, 4, 'W');
  if (latitude !== null && longitude !== null && (latitude !== 0 || longitude !== 0)) details.place = [latitude, longitude];
}

const exifHeader = 'Exif\0\0';
const tiffOf = (bytes: Uint8Array, { start, end }: Part) => bytes.subarray(startsWith(bytes, start, exifHeader) ? start + 6 : start, end);

/** What a part that is not needed to show the picture holds, or null when it is needed. */
function describe(kind: PhotoKind, bytes: Uint8Array, part: Part): string | null {
  const has = (text: string) => startsWith(bytes, part.start, text);
  if (kind === 'jpg') {
    if (part.name === 'picture' || part.name === 'end') return null;
    if (part.name === 'comment') return 'Comment';
    if (part.name === 'app0' && has('JFIF\0')) return null;
    if (part.name === 'app0') return 'Small preview picture';
    if (part.name === 'app1') return has(exifHeader) ? 'Camera details (EXIF)' : 'Editing details (XMP)';
    if (part.name === 'app2' && has('ICC_PROFILE\0')) return null;
    if (part.name === 'app2' && has('MPF\0')) return 'Extra pictures or video';
    if (part.name === 'app11') return 'Origin record (C2PA)';
    if (part.name === 'app13') return 'Caption and press details (IPTC)';
    // Without this part the colours of some pictures turn out wrong.
    if (part.name === 'app14' && has('Adobe')) return null;
    return 'Data of the camera or app';
  }
  if (kind === 'png') {
    if (/^[A-Z]/.test(part.name) || /^(tRNS|gAMA|cHRM|sRGB|iCCP|cICP|mDCV|cLLI|sBIT|bKGD|pHYs|hIST|sPLT|acTL|fcTL|fdAT)$/.test(part.name)) return null;
    if (part.name === 'eXIf') return 'Camera details (EXIF)';
    if (part.name === 'tIME') return 'Date of the last change';
    if (part.name === 'caBX') return 'Origin record (C2PA)';
    if (/^(tEXt|zTXt|iTXt)$/.test(part.name)) return has('XML:com.adobe.xmp') ? 'Editing details (XMP)' : 'Text notes';
    return 'Data of the camera or app';
  }
  if (/^(VP8 |VP8L|VP8X|ALPH|ANIM|ANMF|ICCP)$/.test(part.name)) return null;
  if (part.name === 'EXIF') return 'Camera details (EXIF)';
  if (part.name === 'XMP ') return 'Editing details (XMP)';
  return 'Data of the camera or app';
}

export function readDetails(bytes: Uint8Array, kind: PhotoKind): PhotoDetails {
  const details: PhotoDetails = { facts: [], found: [], orientation: 1 };
  const parts = split[kind](bytes);
  for (const part of parts) {
    const text = describe(kind, bytes, part);
    if (!text) continue;
    if (!details.found.includes(text)) details.found.push(text);
    if (text.includes('EXIF')) readTiff(tiffOf(bytes, part), details);
    else if (text === 'Comment') details.facts.push(['Comment', latin(bytes.subarray(part.start, part.end)).replace(/\0+$/, '').slice(0, 300)]);
    else if (part.name === 'tEXt') {
      const [name, value = ''] = latin(bytes.subarray(part.start, part.end)).split('\0');
      details.facts.push([name, value.slice(0, 300)]);
    }
  }
  // Phones hide videos and second pictures after the end of a photo.
  if (bytes.length - parts.at(-1)!.to > 16 && !details.found.includes('Extra pictures or video')) details.found.push('Extra pictures or video');
  details.facts = details.facts.filter(([name, value], index, all) => value && all.findIndex((other) => other[0] === name) === index);
  return details;
}

/* Writing */

/** EXIF with nothing but the direction of the picture, which viewers need. */
function directionOnly(orientation: number): Uint8Array {
  return new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]);
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

const text = (value: string): Uint8Array => Uint8Array.from(value, (letter) => letter.charCodeAt(0));

function number32(value: number, little: boolean): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, little);
  return bytes;
}

/** A copy without hidden details. Colours, size and direction stay the same. */
export function removeDetails(bytes: Uint8Array, kind: PhotoKind): Uint8Array {
  const { orientation } = readDetails(bytes, kind);
  const kept = split[kind](bytes).filter((part) => describe(kind, bytes, part) === null);
  const copy = (part: Part) => bytes.slice(part.from, part.to);
  const turned = orientation !== 1;
  const exif = directionOnly(orientation);

  if (kind === 'jpg') {
    const first = kept[0]?.name === 'app0' ? [copy(kept.shift()!)] : [];
    const direction = turned ? [new Uint8Array([0xff, 0xe1, 0, exif.length + 8]), text(exifHeader), exif] : [];
    return join([bytes.slice(0, 2), ...first, ...direction, ...kept.map(copy)]);
  }
  if (kind === 'png') {
    const body = join([text('eXIf'), exif]);
    const direction = turned ? [number32(exif.length, false), body, number32(crc32(body), false)] : [];
    const [header, ...rest]: Uint8Array[] = kept.map(copy);
    return join([bytes.slice(0, 8), header, ...direction, ...rest]);
  }
  const chunks = kept.map((part): Uint8Array => {
    const chunk = copy(part);
    // The header says which extra parts follow.
    if (part.name === 'VP8X') chunk[8] = (chunk[8] & ~0x0c) | (turned ? 0x08 : 0);
    return chunk;
  });
  if (turned) chunks.push(text('EXIF'), number32(exif.length, true), exif);
  const body = join([text('WEBP'), ...chunks]);
  return join([text('RIFF'), number32(body.length, true), body]);
}

/** Writes the print resolution into the header of a JPG made by the browser. */
export function setJpegDensity(bytes: Uint8Array, dotsPerInch: number): Uint8Array {
  const copy = bytes.slice();
  if (copy[2] === 0xff && copy[3] === 0xe0 && startsWith(copy, 6, 'JFIF\0')) {
    copy[13] = 1;
    copy.set([dotsPerInch >> 8, dotsPerInch & 255, dotsPerInch >> 8, dotsPerInch & 255], 14);
    return copy;
  }
  const header = new Uint8Array([0xff, 0xe0, 0, 16, ...text('JFIF\0'), 1, 2, 1, dotsPerInch >> 8, dotsPerInch & 255, dotsPerInch >> 8, dotsPerInch & 255, 0, 0]);
  return join([copy.subarray(0, 2), header, copy.subarray(2)]);
}
