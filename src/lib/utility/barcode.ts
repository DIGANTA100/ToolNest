import { UserError } from '@/lib/errors';

export interface BarcodeKind {
  label: string;
  help: string;
  /** Returns the text to encode, or throws with an explanation. */
  prepare: (text: string) => string;
}

/** Last digit of EAN and UPC numbers: weights 3 and 1 from the right. */
export function checkDigit(digits: string): number {
  const sum = [...digits].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

function numeric(name: string, length: number) {
  return (text: string) => {
    const digits = text.replace(/[\s-]/g, '');
    if (!/^\d+$/.test(digits)) throw new UserError(`${name} holds digits only.`);
    if (digits.length === length - 1) return digits + checkDigit(digits);
    if (digits.length !== length) {
      throw new UserError(`${name} needs ${length - 1} digits, or ${length} with the check digit. You entered ${digits.length}.`);
    }
    const right = checkDigit(digits.slice(0, -1));
    if (right !== Number(digits.at(-1))) throw new UserError(`The last digit is a check digit and should be ${right}, not ${digits.at(-1)}.`);
    return digits;
  };
}

export const barcodeKinds: Record<string, BarcodeKind> = {
  CODE128: {
    label: 'Code 128 (letters and numbers)',
    help: 'For stock, tickets and labels. Holds English letters, digits and common signs.',
    prepare(text) {
      const wrong = /[^\x20-\x7e]/.exec(text);
      if (wrong) throw new UserError('Code 128 can’t hold this text. Use English letters, digits and common signs, or make a QR code instead.');
      if (text.length > 80) throw new UserError('This text is too long to scan well as a barcode. Use at most 80 characters, or make a QR code.');
      return text;
    },
  },
  EAN13: { label: 'EAN-13 (products)', help: 'For products in shops. Enter 12 digits and the check digit is added.', prepare: numeric('EAN-13', 13) },
  EAN8: { label: 'EAN-8 (small products)', help: 'For very small packages. Enter 7 digits and the check digit is added.', prepare: numeric('EAN-8', 8) },
  UPC: { label: 'UPC-A (products, North America)', help: 'For products in the United States and Canada. Enter 11 digits and the check digit is added.', prepare: numeric('UPC-A', 12) },
  CODE39: {
    label: 'Code 39 (older systems)',
    help: 'For older industrial scanners. Holds capital letters, digits, spaces and - . $ / + %.',
    prepare(text) {
      const upper = text.toUpperCase();
      if (!/^[0-9A-Z\-. $/+%]+$/.test(upper)) throw new UserError('Code 39 holds only capital letters, digits, spaces and - . $ / + %.');
      if (upper.length > 40) throw new UserError('Use at most 40 characters for Code 39.');
      return upper;
    },
  },
  ITF14: { label: 'ITF-14 (cartons)', help: 'For shipping boxes. Enter 13 digits and the check digit is added.', prepare: numeric('ITF-14', 14) },
};
