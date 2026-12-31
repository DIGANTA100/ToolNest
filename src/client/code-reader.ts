import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { UserError, messages } from '@/lib/errors';
import type { FoundCode } from '@/lib/utility/scan';

// The library would load this file from a public server by default.
prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

const canvas = document.createElement('canvas');

/** `thorough` looks for turned, small and inverted codes, which takes longer. */
export async function readCodes(source: ImageBitmap | HTMLVideoElement, thorough: boolean): Promise<FoundCode[]> {
  const width = 'videoWidth' in source ? source.videoWidth : source.width;
  const height = 'videoHeight' in source ? source.videoHeight : source.height;
  if (!width || !height) return [];
  const scale = Math.min(1, (thorough ? 2600 : 1280) / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new UserError(messages.memory);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const found = await readBarcodes(pixels, { tryHarder: thorough, tryRotate: true, tryInvert: thorough, tryDownscale: true, maxNumberOfSymbols: thorough ? 20 : 1 });
  return found.filter((code) => code.isValid).map((code) => ({ format: String(code.format), text: code.text }));
}
