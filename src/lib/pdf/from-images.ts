import type { Progress } from '@/workers/protocol';
import { newPdf } from './document';

export interface PdfPicture {
  bytes: Uint8Array;
  type: 'jpg' | 'png';
}

export interface PictureLayout {
  /** "fit" makes each page the size of its picture. */
  size: 'a4' | 'letter' | 'fit';
  orientation: 'auto' | 'portrait' | 'landscape';
  /** Margin in millimetres. */
  margin: number;
}

const POINTS_PER_MM = 72 / 25.4;
const sizes = { a4: [595.28, 841.89], letter: [612, 792] } as const;

/** Works out the page size and where the picture goes, in PDF points. */
export function placePicture(width: number, height: number, layout: PictureLayout) {
  const margin = Math.max(0, layout.margin) * POINTS_PER_MM;
  if (layout.size === 'fit') {
    // Screens and cameras describe pictures at 96 pixels to an inch.
    const w = width * 0.75;
    const h = height * 0.75;
    return { page: [w + margin * 2, h + margin * 2] as [number, number], x: margin, y: margin, width: w, height: h };
  }
  const [short, long] = sizes[layout.size];
  const landscape = layout.orientation === 'landscape' || (layout.orientation === 'auto' && width > height);
  const page: [number, number] = landscape ? [long, short] : [short, long];
  const scale = Math.min((page[0] - margin * 2) / width, (page[1] - margin * 2) / height);
  const w = width * scale;
  const h = height * scale;
  return { page, x: (page[0] - w) / 2, y: (page[1] - h) / 2, width: w, height: h };
}

export async function imagesToPdf(
  pictures: PdfPicture[],
  layout: PictureLayout,
  progress: Progress = () => {},
): Promise<Uint8Array> {
  const document = await newPdf();
  for (const [index, picture] of pictures.entries()) {
    progress(index / pictures.length, `Adding picture ${index + 1} of ${pictures.length}`);
    const image = picture.type === 'jpg' ? await document.embedJpg(picture.bytes) : await document.embedPng(picture.bytes);
    const { page, ...box } = placePicture(image.width, image.height, layout);
    document.addPage(page).drawImage(image, box);
  }
  return document.save();
}
