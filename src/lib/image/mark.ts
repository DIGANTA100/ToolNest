import type { Canvas, Context } from './canvas';
import type { Size } from './crop';

export const positions = ['top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right'] as const;
export type Position = (typeof positions)[number];

export interface MarkOptions {
  position: Position | 'tiles';
  /** Width of the mark as a share of the picture's width, from 0 to 1. */
  scale: number;
  opacity: number;
  /** Distance from the edge as a share of the shorter side. */
  margin: number;
}

/** Size and places of the mark. Tiles are given by their middle. */
export function placeMark(picture: Size, mark: Size, options: MarkOptions) {
  const shape = mark.width / mark.height;
  // A tall mark is limited by the height, so it never leaves the picture.
  const width = Math.min(picture.width * options.scale, picture.height * options.scale * shape);
  const height = width / shape;
  const margin = Math.min(picture.width, picture.height) * options.margin;
  if (options.position !== 'tiles') {
    const { position } = options;
    const x = position.endsWith('left') ? margin : position.endsWith('right') ? picture.width - width - margin : (picture.width - width) / 2;
    const y = position.startsWith('top') ? margin : position.startsWith('bottom') ? picture.height - height - margin : (picture.height - height) / 2;
    return { width, height, places: [[x, y]] as [number, number][] };
  }
  const stepX = width * 1.35;
  const stepY = Math.max(height * 2.6, width * 0.45);
  const reach = Math.hypot(picture.width, picture.height) / 2 + width;
  const places: [number, number][] = [];
  for (let row = -Math.ceil(reach / stepY); row * stepY <= reach; row += 1) {
    for (let column = -Math.ceil(reach / stepX); column * stepX <= reach; column += 1) {
      places.push([column * stepX + (row % 2 === 0 ? 0 : stepX / 2), row * stepY]);
    }
  }
  return { width, height, places };
}

/** Draws a text or logo on a picture, once or as a slanted pattern. */
export function drawMark(context: Context, picture: Size, mark: Canvas | ImageBitmap, options: MarkOptions): void {
  const { width, height, places } = placeMark(picture, mark, options);
  context.save();
  context.globalAlpha = options.opacity;
  context.imageSmoothingQuality = 'high';
  if (options.position === 'tiles') {
    context.translate(picture.width / 2, picture.height / 2);
    context.rotate(-Math.PI / 6);
    for (const [x, y] of places) context.drawImage(mark, x - width / 2, y - height / 2, width, height);
  } else {
    context.drawImage(mark, places[0][0], places[0][1], width, height);
  }
  context.restore();
}
