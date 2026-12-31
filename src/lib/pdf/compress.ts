import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  type PDFContext,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { unzlibSync } from 'fflate';
import { createCanvas, encodeCanvas, releaseCanvas, scaleImage, type Canvas } from '@/lib/image/canvas';
import { readOrientation } from '@/lib/image/orientation';
import type { Progress } from '@/workers/protocol';
import { loadPdf, newPdf } from './document';

export interface PdfCompressOptions {
  /** JPG quality, 0 to 1. */
  quality: number;
  /** Pictures are reduced so their longest side is at most this many pixels. */
  maxSide: number;
}

const name = (value: PDFObject | undefined) => (value instanceof PDFName ? value.decodeText() : undefined);
const number = (value: PDFObject | undefined) => (value instanceof PDFNumber ? value.asNumber() : undefined);

/** Returns 1 for grey, 3 for RGB, and undefined for anything else. */
function colourChannels(context: PDFContext, value: PDFObject | undefined): 1 | 3 | undefined {
  const space = context.lookup(value);
  const simple = name(space);
  if (simple === 'DeviceRGB' || simple === 'CalRGB') return 3;
  if (simple === 'DeviceGray' || simple === 'CalGray') return 1;
  if (space instanceof PDFArray && name(space.lookup(0)) === 'ICCBased') {
    const profile = space.lookup(1);
    const count = profile instanceof PDFRawStream ? number(profile.dict.lookup(PDFName.of('N'))) : undefined;
    return count === 1 || count === 3 ? count : undefined;
  }
  return undefined;
}

/** Reverses the PNG row filters that PDF writers use to shrink pictures. */
export function undoPredictor(data: Uint8Array, rowBytes: number, pixelBytes: number): Uint8Array {
  const rows = Math.floor(data.length / (rowBytes + 1));
  const output = new Uint8Array(rows * rowBytes);
  for (let row = 0; row < rows; row += 1) {
    const filter = data[row * (rowBytes + 1)];
    const input = row * (rowBytes + 1) + 1;
    const start = row * rowBytes;
    for (let index = 0; index < rowBytes; index += 1) {
      const left = index >= pixelBytes ? output[start + index - pixelBytes] : 0;
      const up = row > 0 ? output[start + index - rowBytes] : 0;
      const corner = row > 0 && index >= pixelBytes ? output[start + index - rowBytes - pixelBytes] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      output[start + index] = data[input + index] + guess;
    }
  }
  return output;
}

function rawPixels(stream: PDFRawStream, width: number, height: number, channels: 1 | 3): ImageData | null {
  const params = stream.dict.lookup(PDFName.of('DecodeParms'));
  const settings = params instanceof PDFArray ? params.lookup(0) : params;
  const predictor = settings instanceof PDFDict ? (number(settings.lookup(PDFName.of('Predictor'))) ?? 1) : 1;
  let data: Uint8Array = unzlibSync(stream.getContents());
  if (predictor >= 10) data = undoPredictor(data, width * channels, channels);
  else if (predictor !== 1) return null;
  if (data.length < width * height * channels) return null;

  const image = new ImageData(width, height);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const from = pixel * channels;
    image.data[pixel * 4] = data[from];
    image.data[pixel * 4 + 1] = data[from + (channels === 3 ? 1 : 0)];
    image.data[pixel * 4 + 2] = data[from + (channels === 3 ? 2 : 0)];
    image.data[pixel * 4 + 3] = 255;
  }
  return image;
}

/** Opens a picture from the PDF, or returns null for kinds we leave alone. */
async function readPicture(context: PDFContext, stream: PDFRawStream): Promise<ImageBitmap | Canvas | null> {
  const { dict } = stream;
  const get = (key: string) => dict.lookup(PDFName.of(key));
  const width = number(get('Width'));
  const height = number(get('Height'));
  const channels = colourChannels(context, dict.get(PDFName.of('ColorSpace')));
  const isStencil = get('ImageMask') instanceof PDFBool && (get('ImageMask') as PDFBool).asBoolean();
  // Colour-key masks and remapped colours depend on exact pixel values.
  if (!width || !height || !channels || isStencil || get('Decode') || get('Mask') instanceof PDFArray) return null;
  if (number(get('BitsPerComponent')) !== 8 || width * height < 10_000) return null;

  const filter = get('Filter');
  const filters = filter instanceof PDFArray ? filter.asArray().map((item) => name(item)) : [name(filter)];
  if (filters.length !== 1) return null;
  if (filters[0] === 'DCTDecode') {
    const jpeg = stream.getContents() as Uint8Array<ArrayBuffer>;
    // PDF readers ignore the camera rotation but browsers apply it.
    if (readOrientation(jpeg) !== 1) return null;
    return createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' });
  }
  if (filters[0] === 'FlateDecode') {
    const pixels = rawPixels(stream, width, height, channels);
    if (!pixels) return null;
    const { canvas, context: drawing } = createCanvas(width, height);
    drawing.putImageData(pixels, 0, 0);
    return canvas;
  }
  return null;
}

/**
 * Makes a PDF smaller by saving its pictures again as smaller JPGs. Text,
 * links and vector drawings are untouched.
 */
export async function compressPdf(
  bytes: Uint8Array,
  options: PdfCompressOptions,
  progress: Progress = () => {},
): Promise<{ bytes: Uint8Array; pictures: number }> {
  const document = await loadPdf(bytes);
  const { context } = document;
  const pictures = context
    .enumerateIndirectObjects()
    .filter(
      (entry): entry is [PDFRef, PDFRawStream] =>
        entry[1] instanceof PDFRawStream && name(entry[1].dict.lookup(PDFName.of('Subtype'))) === 'Image',
    );

  let changed = 0;
  for (const [index, [ref, stream]] of pictures.entries()) {
    progress(index / (pictures.length + 1), `Checking picture ${index + 1} of ${pictures.length}`);
    try {
      const picture = await readPicture(context, stream);
      if (!picture) continue;
      const scale = Math.min(1, options.maxSide / Math.max(picture.width, picture.height));
      const canvas = scaleImage(picture, picture.width * scale, picture.height * scale);
      const jpeg = new Uint8Array(await (await encodeCanvas(canvas, 'image/jpeg', options.quality)).arrayBuffer());
      const [width, height] = [canvas.width, canvas.height];
      releaseCanvas(canvas);
      if ('close' in picture) picture.close();
      if (jpeg.length >= stream.getContents().length * 0.95) continue;

      const dict = stream.dict.clone(context);
      const greyscale = colourChannels(context, dict.get(PDFName.of('ColorSpace'))) === 1;
      dict.set(PDFName.of('Width'), PDFNumber.of(width));
      dict.set(PDFName.of('Height'), PDFNumber.of(height));
      dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      dict.delete(PDFName.of('DecodeParms'));
      // Browsers always write colour JPGs, even for a grey picture.
      if (greyscale) dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
      context.assign(ref, PDFRawStream.of(dict, jpeg));
      changed += 1;
    } catch {
      // A picture that can't be read stays exactly as it was.
    }
  }
  progress(0.95, 'Saving the smaller PDF');
  return { bytes: await document.save(), pictures: changed };
}

/** Builds a PDF whose pages are pictures of the original pages. */
export async function pagesFromJpegs(
  pages: { jpeg: Uint8Array; width: number; height: number }[],
): Promise<Uint8Array> {
  const document = await newPdf();
  for (const { jpeg, width, height } of pages) {
    const image = await document.embedJpg(jpeg);
    document.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  }
  return document.save();
}
