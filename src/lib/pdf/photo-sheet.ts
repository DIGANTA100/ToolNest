import { rgb } from '@cantoo/pdf-lib';
import { newPdf } from './document';
import type { SheetLayout } from './photo-layout';

const POINTS = 72 / 25.4;

/** A PDF in real size, with thin lines for cutting. */
export async function photoSheet(jpeg: Uint8Array, photo: [number, number], { page, places }: SheetLayout): Promise<Uint8Array> {
  const document = await newPdf();
  const image = await document.embedJpg(jpeg);
  const sheet = document.addPage([page[0] * POINTS, page[1] * POINTS]);
  for (const [x, y] of places) {
    const box = { x: x * POINTS, y: (page[1] - y - photo[1]) * POINTS, width: photo[0] * POINTS, height: photo[1] * POINTS };
    sheet.drawImage(image, box);
    sheet.drawRectangle({ ...box, borderWidth: 0.25, borderColor: rgb(0.6, 0.6, 0.6) });
  }
  return document.save();
}
