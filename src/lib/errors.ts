/** An error whose message is written for the visitor. */
export class UserError extends Error {
  override name = 'UserError';
}

export const messages = {
  encrypted: 'This PDF is password protected. Open it with our Unlock PDF tool first, then try again.',
  damagedPdf: 'This PDF is damaged or incomplete, so it can’t be opened. Try downloading or exporting it again.',
  damagedImage: 'This picture can’t be opened. It may be damaged, or your browser may not support its format.',
  tooLarge:
    'This picture is too large for this browser. Close other tabs and try again, use a smaller picture or size, or use a computer.',
  memory:
    'Your device ran out of memory. Close other tabs, or try fewer or smaller files. A computer can handle larger files than a phone.',
  unknown: 'Something went wrong while processing the file. It may be damaged. Try again, or try another file.',
};

/** Turns any thrown value into a sentence that tells the visitor what to do. */
export function explain(error: unknown): string {
  if (error instanceof UserError) return error.message;
  if (!(error instanceof Error)) return messages.unknown;
  if (/encrypt|password/i.test(`${error.name} ${error.message}`)) return messages.encrypted;
  if (error instanceof RangeError || /memory|allocat/i.test(error.message)) return messages.memory;
  return messages.unknown;
}
