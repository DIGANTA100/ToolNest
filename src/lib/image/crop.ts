import { createCanvas, encodeCanvas, releaseCanvas, type Canvas, type OutputType } from './canvas';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Quarter turns clockwise, then mirroring. */
export interface Turn {
  quarter: 0 | 1 | 2 | 3;
  flipX: boolean;
  flipY: boolean;
}

export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/** The largest centred box with this ratio, or the whole picture. */
export function startBox(bounds: Size, ratio: number | null): Box {
  if (!ratio) return { x: 0, y: 0, ...bounds };
  const width = Math.min(bounds.width, bounds.height * ratio);
  const height = width / ratio;
  return { x: (bounds.width - width) / 2, y: (bounds.height - height) / 2, width, height };
}

export function moveBox(box: Box, dx: number, dy: number, bounds: Size): Box {
  return {
    ...box,
    x: clamp(box.x + dx, 0, bounds.width - box.width),
    y: clamp(box.y + dy, 0, bounds.height - box.height),
  };
}

/** Drags one handle. The opposite side stays still and the ratio is kept. */
export function resizeBox(box: Box, handle: Handle, dx: number, dy: number, bounds: Size, ratio: number | null): Box {
  const smallest = Math.min(10, bounds.width, bounds.height);
  const [west, east, north, south] = ['w', 'e', 'n', 's'].map((side) => handle.includes(side));
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const middleX = box.x + box.width / 2;
  const middleY = box.y + box.height / 2;

  const roomX = west ? right : east ? bounds.width - box.x : 2 * Math.min(middleX, bounds.width - middleX);
  const roomY = north ? bottom : south ? bounds.height - box.y : 2 * Math.min(middleY, bounds.height - middleY);

  let width = clamp(box.width + (east ? dx : west ? -dx : 0), smallest, roomX);
  let height = clamp(box.height + (south ? dy : north ? -dy : 0), smallest, roomY);
  if (ratio) {
    if (west || east) {
      if (north || south) width = Math.max(width, height * ratio);
    } else {
      width = height * ratio;
    }
    width = Math.min(width, roomX, roomY * ratio);
    height = width / ratio;
  } else {
    if (!west && !east) width = box.width;
    if (!north && !south) height = box.height;
  }
  return {
    x: west ? right - width : east || !ratio ? box.x : middleX - width / 2,
    y: north ? bottom - height : south || !ratio ? box.y : middleY - height / 2,
    width,
    height,
  };
}

/** Rounds a box to whole pixels that stay inside the picture. */
export function wholePixels(box: Box, bounds: Size): Box {
  const x = clamp(Math.round(box.x), 0, bounds.width - 1);
  const y = clamp(Math.round(box.y), 0, bounds.height - 1);
  return {
    x,
    y,
    width: clamp(Math.round(box.width), 1, bounds.width - x),
    height: clamp(Math.round(box.height), 1, bounds.height - y),
  };
}

/** Always a plain object: the sides of an ImageBitmap are lost when it is spread. */
export const turnedSize = ({ width, height }: Size, { quarter }: Turn): Size =>
  quarter % 2 === 0 ? { width, height } : { width: height, height: width };

/** Draws the part of the turned picture inside `box`, at `scale`. */
export function drawTurned(image: ImageBitmap, turn: Turn, box: Box, scale = 1, background?: string): Canvas {
  const { canvas, context } = createCanvas(box.width * scale, box.height * scale);
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const { width, height } = turnedSize(image, turn);
  context.scale(scale, scale);
  context.translate(width / 2 - box.x, height / 2 - box.y);
  context.scale(turn.flipX ? -1 : 1, turn.flipY ? -1 : 1);
  context.rotate((turn.quarter * Math.PI) / 2);
  context.drawImage(image, -image.width / 2, -image.height / 2);
  return canvas;
}

export async function cropImage(image: ImageBitmap, turn: Turn, box: Box, type: OutputType): Promise<Blob> {
  const canvas = drawTurned(image, turn, box, 1, type === 'image/jpeg' ? '#ffffff' : undefined);
  const blob = await encodeCanvas(canvas, type, 0.94);
  releaseCanvas(canvas);
  return blob;
}
