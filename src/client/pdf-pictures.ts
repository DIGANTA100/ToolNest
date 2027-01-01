import type { PDFPageProxy } from 'pdfjs-dist';
import { messages, UserError } from '@/lib/errors';

interface PdfImage {
  width: number;
  height: number;
  /** Set when the browser could decode the picture by itself. */
  bitmap?: CanvasImageSource;
  data?: Uint8Array | Uint8ClampedArray;
  /** 1: one bit per pixel, 2: RGB, 3: RGBA. */
  kind?: number;
}

/** Spreads the pixel formats of PDF.js to RGBA. */
export function toRgba({ width, height, data, kind }: Required<Pick<PdfImage, 'width' | 'height' | 'data' | 'kind'>>): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(width * height * 4);
  if (kind === 3) {
    pixels.set(data.subarray(0, pixels.length));
  } else if (kind === 2) {
    for (let from = 0, to = 0; to < pixels.length; from += 3, to += 4) {
      pixels[to] = data[from];
      pixels[to + 1] = data[from + 1];
      pixels[to + 2] = data[from + 2];
      pixels[to + 3] = 255;
    }
  } else {
    const row = (width + 7) >> 3;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const to = (y * width + x) * 4;
        pixels.fill((data[y * row + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0, to, to + 3);
        pixels[to + 3] = 255;
      }
    }
  }
  return pixels;
}

function toCanvas(image: PdfImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  if (!context) throw new UserError(messages.memory);
  if (image.bitmap) context.drawImage(image.bitmap, 0, 0);
  else if (image.data && image.kind) context.putImageData(new ImageData(toRgba(image as Required<PdfImage>), image.width, image.height), 0, 0);
  return canvas;
}

/** Every picture that a page shows, in the order it is drawn. */
export async function* picturesOf(page: PDFPageProxy, smallest: number): AsyncGenerator<HTMLCanvasElement> {
  const { OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { fnArray, argsArray } = await page.getOperatorList();
  const seen = new Set<string>();
  for (const [index, operation] of fnArray.entries()) {
    let image: PdfImage | null = null;
    if (operation === OPS.paintInlineImageXObject) image = argsArray[index][0] as PdfImage;
    else if (operation === OPS.paintImageXObject || operation === OPS.paintImageXObjectRepeat) {
      const id = argsArray[index][0] as string;
      if (seen.has(id)) continue;
      seen.add(id);
      const store = id.startsWith('g_') ? page.commonObjs : page.objs;
      image = await new Promise<PdfImage | null>((resolve) => store.get(id, resolve));
    }
    if (!image || Math.min(image.width, image.height) < smallest || (!image.bitmap && !image.data)) continue;
    yield toCanvas(image);
  }
}
