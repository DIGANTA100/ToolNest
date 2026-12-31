import { decodeImage, encodeCanvas, releaseCanvas, scaleImage, type OutputType } from './canvas';

export interface CompressOptions {
  type: OutputType;
  /** 0 to 1. Ignored when a target size is set. */
  quality: number;
  /** Largest allowed result in bytes. */
  targetBytes?: number;
}

export interface CompressResult {
  blob: Blob;
  width: number;
  height: number;
  /** True when the picture had to be made smaller to reach the target. */
  resized: boolean;
  reachedTarget: boolean;
}

const LOWEST_QUALITY = 0.35;

/**
 * Finds the highest quality whose result fits the target. `encode` is passed
 * in so the search can be tested without a browser.
 */
export async function searchQuality(
  encode: (quality: number) => Promise<Blob>,
  targetBytes: number,
  steps = 7,
): Promise<Blob | null> {
  let low = LOWEST_QUALITY;
  let high = 0.95;
  const best = await encode(high);
  if (best.size <= targetBytes) return best;
  let fit: Blob | null = null;
  const smallest = await encode(low);
  if (smallest.size > targetBytes) return null;
  fit = smallest;
  for (let step = 0; step < steps; step += 1) {
    const middle = (low + high) / 2;
    const blob = await encode(middle);
    if (blob.size <= targetBytes) {
      fit = blob;
      low = middle;
    } else {
      high = middle;
    }
  }
  return fit;
}

export async function compressImage(file: Blob, options: CompressOptions): Promise<CompressResult> {
  const image = await decodeImage(file);
  const background = options.type === 'image/jpeg' ? '#ffffff' : undefined;
  try {
    let scale = 1;
    for (let round = 0; ; round += 1) {
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = scaleImage(image, width, height, background);
      const describe = (blob: Blob, reachedTarget: boolean): CompressResult => {
        releaseCanvas(canvas);
        return { blob, width, height, resized: scale < 1, reachedTarget };
      };
      const encode = (quality: number) => encodeCanvas(canvas, options.type, quality);

      if (!options.targetBytes) return describe(await encode(options.quality), true);

      const blob = await searchQuality(encode, options.targetBytes);
      if (blob) return describe(blob, true);

      const smallest = await encode(LOWEST_QUALITY);
      if (round >= 10 || Math.min(width, height) <= 32) return describe(smallest, false);
      releaseCanvas(canvas);
      // File size grows roughly with the number of pixels.
      scale *= Math.min(0.9, Math.sqrt(options.targetBytes / smallest.size) * 1.1);
    }
  } finally {
    image.close();
  }
}
