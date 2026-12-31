/**
 * Shows a number the way a person would write it: no 0.30000000000000004,
 * thousands separated, and very large or small values in scientific form.
 */
export function formatNumber(value: number, digits = 10): string {
  if (!Number.isFinite(value)) return '–';
  if (value === 0) return '0';
  const size = Math.abs(value);
  if (size >= 1e15 || size < 1e-7) {
    const [mantissa, exponent] = value.toExponential(6).split('e');
    return `${Number(mantissa)} × 10^${Number(exponent)}`;
  }
  return Number(value.toPrecision(digits)).toLocaleString('en', { maximumFractionDigits: 12 });
}

/** Reads a number typed by a person. Accepts commas and Bangla digits. */
export function readNumber(text: string): number | null {
  const plain = text
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/[−–]/g, '-')
    .replace(/[,\s%]/g, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(plain)) return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

export const percentOf = (percent: number, whole: number) => (whole * percent) / 100;

export const asPercent = (part: number, whole: number) => (whole === 0 ? null : (part / whole) * 100);

/** Growth is measured against the size of the start, so -10 to -5 is a rise. */
export const percentChange = (from: number, to: number) => (from === 0 ? null : ((to - from) / Math.abs(from)) * 100);

export const addPercent = (value: number, percent: number) => value * (1 + percent / 100);
