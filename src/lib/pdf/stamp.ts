import { degrees, rgb, StandardFonts, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from '@cantoo/pdf-lib';
import { UserError } from '@/lib/errors';
import type { Progress } from '@/workers/protocol';
import { loadPdf } from './document';

/**
 * The fonts that every PDF program brings along only know Western European
 * letters. Other text, such as Bangla, is drawn by the browser as a picture.
 */
export const isWestern = (text: string) => /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/.test(text);

export interface VisiblePage {
  width: number;
  height: number;
  /** Direction of text that looks straight, in degrees. */
  angle: number;
  /** Turns a point as the reader sees it, from the bottom left, into a point of the page. */
  at: (x: number, y: number) => { x: number; y: number };
}

/** Takes care of pages that are cropped or turned. */
export function visiblePage(page: PDFPage): VisiblePage {
  const box = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = angle === 90 || angle === 270;
  return {
    width: sideways ? box.height : box.width,
    height: sideways ? box.width : box.height,
    angle,
    at(x, y) {
      if (angle === 90) return { x: box.x + box.width - y, y: box.y + x };
      if (angle === 180) return { x: box.x + box.width - x, y: box.y + box.height - y };
      if (angle === 270) return { x: box.x + y, y: box.y + box.height - x };
      return { x: box.x + x, y: box.y + y };
    },
  };
}

export interface Picture {
  bytes: Uint8Array;
  type: 'jpg' | 'png';
  /** Size in points, for pictures of text. */
  width?: number;
  height?: number;
}

const embed = (document: PDFDocument, pictures: Picture[]): Promise<PDFImage[]> =>
  Promise.all(pictures.map(({ bytes, type }) => (type === 'jpg' ? document.embedJpg(bytes) : document.embedPng(bytes))));

export type Colour = [red: number, green: number, blue: number];

/* ---------- Page numbers ---------- */

export type NumberFormat = 'n' | 'n-of-total' | 'page-n' | 'page-n-of-total';

export interface NumberLabels {
  format: NumberFormat;
  language: 'en' | 'bn';
  /** Number on the first page that gets one. */
  start: number;
  /** First page that gets a number, for example 2 to leave out a cover. */
  from: number;
}

const bangla = (value: number) => String(value).replace(/\d/g, (digit) => String.fromCharCode(0x09e6 + Number(digit)));

/** One label for each page. Pages without a number get null. */
export function numberLabels(pages: number, { format, language, start, from }: NumberLabels): (string | null)[] {
  if (!Number.isInteger(from) || from < 1 || from > pages) throw new UserError(`Start on a page from 1 to ${pages}.`);
  if (!Number.isInteger(start) || start < 0 || start > 1_000_000) throw new UserError('Enter a whole number, 0 or more, for the first number.');
  const last = start + pages - from;
  const write = language === 'bn' ? bangla : String;
  const word = language === 'bn' ? 'পৃষ্ঠা' : 'Page';
  return Array.from({ length: pages }, (_, index) => {
    if (index + 1 < from) return null;
    const n = write(start + index + 1 - from);
    const total = write(last);
    if (format === 'n') return n;
    if (format === 'n-of-total') return `${n} / ${total}`;
    if (format === 'page-n') return `${word} ${n}`;
    return language === 'bn' ? `${word} ${n} / ${total}` : `${word} ${n} of ${total}`;
  });
}

export type Place = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`;

export interface NumberOptions {
  /** Text, or the position of a picture in `pictures`. */
  labels: (string | number | null)[];
  pictures: Picture[];
  place: Place;
  size: number;
  /** Distance from the edge of the page in points. */
  margin: number;
}

export async function addPageNumbers(bytes: Uint8Array, { labels, pictures, place, size, margin }: NumberOptions): Promise<Uint8Array> {
  const document = await loadPdf(bytes);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const images = await embed(document, pictures);
  const [side, align] = place.split('-');
  document.getPages().forEach((page, index) => {
    const label = labels[index];
    if (label === null || label === undefined) return;
    const view = visiblePage(page);
    const picture = typeof label === 'number' ? pictures[label] : null;
    const width = picture ? picture.width! : font.widthOfTextAtSize(label as string, size);
    const height = picture ? picture.height! : size * 0.72;
    const x = align === 'left' ? margin : align === 'right' ? view.width - margin - width : (view.width - width) / 2;
    const y = side === 'bottom' ? margin : view.height - margin - height;
    const spot = { ...view.at(x, y), rotate: degrees(view.angle) };
    if (picture) page.drawImage(images[label as number], { ...spot, width, height });
    else page.drawText(label as string, { ...spot, size, font, color: rgb(0.1, 0.1, 0.1) });
  });
  return document.save();
}

/* ---------- Watermark ---------- */

export interface WatermarkOptions {
  mark: { text: string } | { picture: Picture };
  layout: 'diagonal' | 'center' | 'tiles';
  /** Share of the page that the mark covers, 0 to 1. */
  scale: number;
  opacity: number;
  colour: Colour;
  /** Page numbers, starting at 1. */
  pages: number[];
}

const CAPITAL = 0.72;

export async function addWatermark(bytes: Uint8Array, options: WatermarkOptions, progress: Progress = () => {}): Promise<Uint8Array> {
  const document = await loadPdf(bytes);
  const { mark, layout, scale, opacity } = options;
  let font: PDFFont | undefined;
  let image: PDFImage | undefined;
  let shape: number;
  if ('text' in mark) {
    font = await document.embedFont(StandardFonts.HelveticaBold);
    shape = font.widthOfTextAtSize(mark.text, 1) / CAPITAL;
  } else {
    [image] = await embed(document, [mark.picture]);
    shape = image.width / image.height;
  }
  const colour = rgb(...options.colour);

  for (const [index, number] of options.pages.entries()) {
    if (index % 20 === 0) progress(index / options.pages.length);
    const page = document.getPage(number - 1);
    const view = visiblePage(page);
    const { width: W, height: H } = view;
    const turn = layout === 'diagonal' ? Math.atan2(H, W) : layout === 'tiles' ? Math.PI / 6 : 0;
    const length = layout === 'diagonal' ? Math.hypot(W, H) * 0.85 : layout === 'tiles' ? W * 0.55 : W;
    let width = length * scale;
    let height = width / shape;
    // A square logo would otherwise reach past the page.
    const most = (layout === 'tiles' ? 0.3 : 0.8) * Math.min(W, H) * Math.max(scale, 0.3);
    if (height > most) [width, height] = [most * shape, most];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

    const draw = (centerX: number, centerY: number) => {
      const spot = {
        ...view.at(centerX - (width / 2) * cos + (height / 2) * sin, centerY - (width / 2) * sin - (height / 2) * cos),
        rotate: degrees(view.angle + (turn * 180) / Math.PI),
        opacity,
      };
      if (image) page.drawImage(image, { ...spot, width, height });
      else page.drawText((mark as { text: string }).text, { ...spot, size: height / CAPITAL, font, color: colour });
    };

    if (layout !== 'tiles') {
      draw(W / 2, H / 2);
      continue;
    }
    const stepX = width + Math.max(40, width * 0.35);
    const stepY = height + Math.max(70, height * 1.5);
    const reach = Math.hypot(W, H) / 2;
    const rows = Math.ceil(reach / stepY);
    const columns = Math.ceil(reach / stepX) + 1;
    const edge = Math.hypot(width, height) / 2;
    for (let row = -rows; row <= rows; row += 1) {
      for (let column = -columns; column <= columns; column += 1) {
        const along = column * stepX + (row % 2 === 0 ? 0 : stepX / 2);
        const x = W / 2 + along * cos - row * stepY * sin;
        const y = H / 2 + along * sin + row * stepY * cos;
        if (x > -edge && x < W + edge && y > -edge && y < H + edge) draw(x, y);
      }
    }
  }
  return document.save();
}

/* ---------- Pictures at a chosen place ---------- */

export interface Placement {
  page: number;
  /** Position in the list of pictures. */
  picture: number;
  /** Left, top, width and height as shares of the visible page. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export function drawPlacements(document: PDFDocument, images: PDFImage[], placements: Placement[]): void {
  for (const { page: number, picture, x, y, width, height } of placements) {
    const page = document.getPage(number - 1);
    const view = visiblePage(page);
    page.drawImage(images[picture], {
      ...view.at(x * view.width, (1 - y - height) * view.height),
      width: width * view.width,
      height: height * view.height,
      rotate: degrees(view.angle),
    });
  }
}

export async function placePictures(bytes: Uint8Array, pictures: Picture[], placements: Placement[]): Promise<Uint8Array> {
  const document = await loadPdf(bytes);
  drawPlacements(document, await embed(document, pictures), placements);
  return document.save();
}

export { embed as embedPictures };
