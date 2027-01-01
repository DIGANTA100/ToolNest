import { createCanvas, releaseCanvas, scaleImage, type Canvas, type Context } from './canvas';
import { wholePixels, type Box, type Size } from './crop';

export type HideEffect = 'blur' | 'pixels' | 'black';

/** How many blocks are left across the shorter side of an area. */
export const strengths = { light: 12, medium: 7, strong: 4 } as const;
export type Strength = keyof typeof strengths;

/** Columns and rows that remain of an area, so that its content is really gone. */
export function blocksFor({ width, height }: Size, strength: Strength): Size {
  const block = Math.max(2, Math.min(width, height) / strengths[strength]);
  return { width: Math.max(1, Math.round(width / block)), height: Math.max(1, Math.round(height / block)) };
}

/**
 * Hides one area. Blur and pixels both reduce the area to a few average
 * colours first, so the original can't be worked out from the saved file.
 */
export function hideArea(context: Context, source: Canvas, area: Box, effect: HideEffect, strength: Strength): void {
  const box = wholePixels(area, source);
  if (effect === 'black') {
    context.fillStyle = '#000000';
    context.fillRect(box.x, box.y, box.width, box.height);
    return;
  }
  const part = createCanvas(box.width, box.height);
  part.context.drawImage(source, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
  const blocks = blocksFor(box, strength);
  const small = scaleImage(part.canvas, blocks.width, blocks.height);
  releaseCanvas(part.canvas);
  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  context.imageSmoothingEnabled = effect === 'blur';
  context.imageSmoothingQuality = 'high';
  if (effect === 'blur') {
    // Growing in steps gives soft transitions in every browser.
    let current: Canvas = small;
    while (current.width * 2 < box.width || current.height * 2 < box.height) {
      const larger = scaleImage(current, Math.min(box.width, current.width * 2), Math.min(box.height, current.height * 2));
      releaseCanvas(current);
      current = larger;
    }
    context.drawImage(current, box.x, box.y, box.width, box.height);
    releaseCanvas(current);
  } else {
    context.drawImage(small, box.x, box.y, box.width, box.height);
    releaseCanvas(small);
  }
  context.restore();
}
