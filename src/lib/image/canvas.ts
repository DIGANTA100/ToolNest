import { messages, UserError } from '@/lib/errors';

export type OutputType = 'image/jpeg' | 'image/png' | 'image/webp';
export type Canvas = OffscreenCanvas | HTMLCanvasElement;
export type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

export const extensions: Record<OutputType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Works in a worker and, for older browsers, on the page. */
export function createCanvas(width: number, height: number): { canvas: Canvas; context: Context } {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  let canvas: Canvas;
  if (typeof OffscreenCanvas === 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
  } else {
    canvas = new OffscreenCanvas(w, h);
  }
  const context = canvas.getContext('2d') as Context | null;
  if (!context) throw new UserError(messages.memory);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

/** Decodes a picture and applies the rotation saved by the camera. */
export async function decodeImage(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    throw new UserError(messages.damagedImage);
  }
}

export async function encodeCanvas(canvas: Canvas, type: OutputType, quality?: number): Promise<Blob> {
  const blob =
    'convertToBlob' in canvas
      ? await canvas.convertToBlob({ type, quality })
      : await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob || blob.size === 0) throw new UserError(messages.memory);
  // Browsers that can't write a format return a PNG without any error.
  if (blob.type !== type) {
    throw new UserError(`This browser can’t save ${extensions[type].toUpperCase()} pictures. Choose JPG or PNG instead.`);
  }
  return blob;
}

/** Frees the pixels now instead of waiting for the garbage collector. */
export function releaseCanvas(canvas: Canvas): void {
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Draws a picture at a new size. Large reductions are done in halves, which
 * keeps fine detail that a single step would turn into jagged edges.
 */
export function scaleImage(
  source: ImageBitmap | Canvas,
  width: number,
  height: number,
  background?: string,
): Canvas {
  let current: ImageBitmap | Canvas = source;
  let w = source.width;
  let h = source.height;
  while (w / 2 > width && h / 2 > height) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    const step = createCanvas(w, h);
    step.context.drawImage(current, 0, 0, w, h);
    if (current !== source) releaseCanvas(current as Canvas);
    current = step.canvas;
  }
  const { canvas, context } = createCanvas(width, height);
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(current, 0, 0, canvas.width, canvas.height);
  if (current !== source) releaseCanvas(current as Canvas);
  return canvas;
}
