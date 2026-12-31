import qrcode from 'qrcode-generator';
import { UserError } from '@/lib/errors';

export type Correction = 'L' | 'M' | 'Q' | 'H';

/** The dark squares of a code, row by row. */
export type QrGrid = boolean[][];

export function makeQr(text: string, correction: Correction): QrGrid {
  if (!text) throw new UserError('Enter something to put in the code.');
  // Bangla and other scripts need UTF-8, which phones expect.
  qrcode.stringToBytes = (value: string) => [...new TextEncoder().encode(value)];
  const code = qrcode(0, correction);
  try {
    code.addData(text, 'Byte');
    code.make();
  } catch {
    throw new UserError('That is too much text for one QR code. Shorten it, or put it on a web page and use the link.');
  }
  const size = code.getModuleCount();
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, column) => code.isDark(row, column)));
}

export interface QrStyle {
  dark: string;
  light: string;
  /** Empty squares around the code. Scanners need about four. */
  margin: number;
}

/** Joins the dark squares into one SVG path, one run for each row. */
export function qrPath(grid: QrGrid, margin: number): string {
  let path = '';
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (!row[x]) continue;
      const start = x;
      while (row[x + 1]) x += 1;
      path += `M${start + margin} ${y + margin}h${x - start + 1}v1h-${x - start + 1}z`;
    }
  });
  return path;
}

export function qrSvg(grid: QrGrid, { dark, light, margin }: QrStyle): string {
  const size = grid.length + margin * 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 10}" height="${size * 10}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="${light}"/><path d="${qrPath(grid, margin)}" fill="${dark}"/></svg>`
  );
}

export interface WifiDetails {
  name: string;
  password: string;
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export function wifiText({ name, password, security, hidden }: WifiDetails): string {
  if (!name.trim()) throw new UserError('Enter the name of the Wi-Fi network.');
  if (security !== 'nopass' && !password) throw new UserError('Enter the Wi-Fi password, or choose “No password”.');
  const escape = (text: string) => text.replace(/[\\;,:"]/g, '\\$&');
  const secret = security === 'nopass' ? '' : `P:${escape(password)};`;
  return `WIFI:T:${security};S:${escape(name)};${secret}${hidden ? 'H:true;' : ''};`;
}

export interface ContactDetails {
  first: string;
  last: string;
  phone: string;
  email: string;
  company: string;
  website: string;
}

export function contactText(details: ContactDetails): string {
  const value = Object.fromEntries(
    Object.entries(details).map(([key, text]) => [key, text.trim().replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')]),
  ) as Record<keyof ContactDetails, string>;
  if (!value.first && !value.last) throw new UserError('Enter a first or last name.');
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${value.last};${value.first};;;`,
    `FN:${[value.first, value.last].filter(Boolean).join(' ')}`,
    value.company && `ORG:${value.company}`,
    value.phone && `TEL;TYPE=CELL:${value.phone}`,
    value.email && `EMAIL:${value.email}`,
    value.website && `URL:${value.website}`,
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\r\n');
}

/** Adds https:// when someone types an address without it. */
export function linkText(text: string): string {
  const link = text.trim();
  if (!link) throw new UserError('Enter a web address.');
  const full = /^[a-z][a-z\d+.-]*:/i.test(link) ? link : `https://${link}`;
  if (!URL.canParse(full)) throw new UserError('That is not a web address. It should look like example.com/page.');
  return full;
}

/** Contrast between two #rrggbb colours, from 1 (same) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, blue] = [1, 3, 5].map((at) => {
      const part = parseInt(hex.slice(at, at + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  };
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Scanners expect dark squares on a clearly lighter background. */
export function scanWarning(dark: string, light: string): string | null {
  if (contrast(dark, light) < 4) return 'These colours are too close together. Many phones won’t be able to scan the code.';
  if (contrast(dark, '#ffffff') < contrast(light, '#ffffff')) {
    return 'The squares are lighter than the background. Some scanner apps can’t read that.';
  }
  return null;
}
