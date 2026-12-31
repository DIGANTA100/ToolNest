/** Red, green and blue from 0 to 255, and opacity from 0 to 1. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const byte = (value: number) => Math.round(clamp(value, 0, 255));
const round = (value: number, digits = 0) => Number(value.toFixed(digits));

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const amount = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return 255 * (l - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [channel(0), channel(8), channel(4)];
}

/** Hue in degrees; everything else from 0 to 1. */
export function rgbToHsl({ r, g, b }: Rgb): [number, number, number] {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const spread = max - min;
  const l = (max + min) / 2;
  if (spread === 0) return [0, 0, l];
  const s = spread / (1 - Math.abs(2 * l - 1));
  const h = max === red ? ((green - blue) / spread + 6) % 6 : max === green ? (blue - red) / spread + 2 : (red - green) / spread + 4;
  return [h * 60, s, l];
}

function rgbToHsv(colour: Rgb): [number, number, number] {
  const max = Math.max(colour.r, colour.g, colour.b) / 255;
  const min = Math.min(colour.r, colour.g, colour.b) / 255;
  return [rgbToHsl(colour)[0], max === 0 ? 0 : (max - min) / max, max];
}

/** The simple formula without a printer profile. */
function rgbToCmyk({ r, g, b }: Rgb): [number, number, number, number] {
  const k = 1 - Math.max(r, g, b) / 255;
  if (k === 1) return [0, 0, 0, 1];
  const part = (value: number) => (1 - value / 255 - k) / (1 - k);
  return [part(r), part(g), part(b), k];
}

const linear = (value: number) => {
  const part = value / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
};

function rgbToOklch({ r, g, b }: Rgb): [number, number, number] {
  const [red, green, blue] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(a, bb);
  const hue = chroma < 0.0002 ? 0 : ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
  return [lightness, chroma, hue];
}

const cssNames: Record<string, string> = {
  black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00', orange: 'ffa500',
  purple: '800080', pink: 'ffc0cb', brown: 'a52a2a', gray: '808080', grey: '808080', cyan: '00ffff', magenta: 'ff00ff',
  lime: '00ff00', navy: '000080', teal: '008080', olive: '808000', maroon: '800000', silver: 'c0c0c0', gold: 'ffd700',
  indigo: '4b0082', violet: 'ee82ee', turquoise: '40e0d0', tomato: 'ff6347', salmon: 'fa8072', crimson: 'dc143c',
};

/** Reads #hex, rgb(), hsl() and common colour names. */
export function parseColor(text: string): Rgb | null {
  const input = text.trim().toLowerCase();
  const digits = cssNames[input] ?? /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(input)?.[1];
  if (digits) {
    const full = digits.length < 6 ? [...digits].map((digit) => digit + digit).join('') : digits;
    const at = (index: number) => parseInt(full.slice(index, index + 2), 16);
    return { r: at(0), g: at(2), b: at(4), a: full.length === 8 ? at(6) / 255 : 1 };
  }
  const call = /^(rgb|hsl)a?\(([^()]+)\)$/.exec(input) ?? (/^\d[\d\s,.%]*$/.test(input) ? [input, 'rgb', input] : null);
  if (!call) return null;
  const parts = call[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4 || parts.some((part) => !/^[+-]?[\d.]+(%|deg)?$/.test(part))) return null;
  const numbers = parts.map((part) => parseFloat(part));
  if (numbers.some(Number.isNaN)) return null;
  const a = parts[3] ? clamp(numbers[3] / (parts[3].endsWith('%') ? 100 : 1), 0, 1) : 1;
  if (call[1] === 'hsl') {
    const [r, g, b] = hslToRgb(numbers[0], clamp(numbers[1], 0, 100) / 100, clamp(numbers[2], 0, 100) / 100);
    return { r: byte(r), g: byte(g), b: byte(b), a };
  }
  const [r, g, b] = parts.slice(0, 3).map((part, index) => byte(part.endsWith('%') ? numbers[index] * 2.55 : numbers[index]));
  return { r, g, b, a };
}

const two = (value: number) => byte(value).toString(16).padStart(2, '0');

export const toHex = ({ r, g, b, a }: Rgb) => `#${two(r)}${two(g)}${two(b)}${a < 1 ? two(a * 255) : ''}`;

/** The colour in every notation, ready to paste into a style sheet. */
export function describeColor(colour: Rgb): [string, string][] {
  const { r, g, b } = colour;
  const alpha = colour.a < 1 ? ` / ${round(colour.a, 2)}` : '';
  const percent = (value: number) => `${round(value * 100)}%`;
  const [h, s, l] = rgbToHsl(colour);
  const [, hsvS, hsvV] = rgbToHsv(colour);
  const [okL, okC, okH] = rgbToOklch(colour);
  return [
    ['HEX', toHex(colour)],
    ['RGB', `rgb(${r} ${g} ${b}${alpha})`],
    ['HSL', `hsl(${round(h) % 360} ${percent(s)} ${percent(l)}${alpha})`],
    ['HSV', `${round(h) % 360}°, ${percent(hsvS)}, ${percent(hsvV)}`],
    ['CMYK', rgbToCmyk(colour).map(percent).join(', ')],
    ['OKLCH', `oklch(${round(okL * 100, 1)}% ${round(okC, 3)} ${round(okH, 1)}${alpha})`],
  ];
}

const luminance = ({ r, g, b }: Rgb) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** WCAG contrast from 1 to 21. */
export function contrast(one: Rgb, other: Rgb): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
