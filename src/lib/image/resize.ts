import { UserError } from '@/lib/errors';
import { decodeImage, encodeCanvas, releaseCanvas, scaleImage, type OutputType } from './canvas';

export interface ResizeRequest {
  mode: 'pixels' | 'percent';
  /** Blank sides are worked out from the other one. */
  width?: number;
  height?: number;
  percent?: number;
  keepRatio: boolean;
}

/** Longest side allowed, so that phones don't run out of memory. */
export const MAX_SIDE = 12_000;

/** Works out the new size of a picture that is `width` by `height` now. */
export function newSize(width: number, height: number, request: ResizeRequest): { width: number; height: number } {
  let w: number;
  let h: number;
  if (request.mode === 'percent') {
    const percent = request.percent ?? 0;
    if (!(percent >= 1 && percent <= 500)) throw new UserError('Enter a percentage between 1 and 500.');
    w = (width * percent) / 100;
    h = (height * percent) / 100;
  } else {
    const wanted = [request.width || undefined, request.height || undefined];
    if (!wanted[0] && !wanted[1]) throw new UserError('Enter a width, a height, or both.');
    if (wanted.some((side) => side !== undefined && !(side >= 1))) throw new UserError('Width and height must be 1 pixel or more.');
    if (request.keepRatio || !wanted[0] || !wanted[1]) {
      // With both sides given, the picture is made to fit inside them.
      const scale = Math.min((wanted[0] ?? Infinity) / width, (wanted[1] ?? Infinity) / height);
      w = width * scale;
      h = height * scale;
    } else {
      [w, h] = wanted as [number, number];
    }
  }
  const size = { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
  if (Math.max(size.width, size.height) > MAX_SIDE) {
    throw new UserError(`That would be ${size.width} × ${size.height} px. The longest side can be ${MAX_SIDE.toLocaleString('en')} px.`);
  }
  return size;
}

export async function resizeImage(
  file: Blob,
  request: ResizeRequest,
  type: OutputType,
  quality = 0.92,
): Promise<{ blob: Blob; width: number; height: number; from: { width: number; height: number } }> {
  const image = await decodeImage(file);
  try {
    const size = newSize(image.width, image.height, request);
    const canvas = scaleImage(image, size.width, size.height, type === 'image/jpeg' ? '#ffffff' : undefined);
    const blob = await encodeCanvas(canvas, type, quality);
    releaseCanvas(canvas);
    return { blob, ...size, from: { width: image.width, height: image.height } };
  } finally {
    image.close();
  }
}
