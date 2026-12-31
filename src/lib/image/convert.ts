import { decodeImage, encodeCanvas, releaseCanvas, scaleImage, type OutputType } from './canvas';

export interface ConvertOptions {
  type: OutputType;
  /** 0 to 1. PNG ignores it. */
  quality?: number;
  /** Colour behind transparent areas. JPG always needs one. */
  background?: string;
}

export async function convertImage(file: Blob, options: ConvertOptions): Promise<Blob> {
  const image = await decodeImage(file);
  try {
    const background = options.type === 'image/jpeg' ? (options.background ?? '#ffffff') : options.background;
    const canvas = scaleImage(image, image.width, image.height, background);
    const blob = await encodeCanvas(canvas, options.type, options.quality);
    releaseCanvas(canvas);
    return blob;
  } finally {
    image.close();
  }
}
