import { createCanvas, encodeCanvas, releaseCanvas, type Context } from '@/lib/image/canvas';
import type { Picture } from '@/lib/pdf/stamp';

export interface TextStyle {
  /** Letter size in points. */
  size: number;
  colour?: string;
  weight?: 400 | 600;
  family?: string;
  /** Cuts away the empty space around the letters. */
  tight?: boolean;
  /** Draws a thin line around the letters, light or dark to match the colour. */
  edge?: boolean;
}

/** Sharp enough for printing: four pixels for each point. */
const RATIO = 4;
const MAX_SIDE = 4000;

const fontOf = ({ size, weight = 400, family = "'Hind Siliguri'" }: TextStyle, ratio: number) => `${weight} ${size * ratio}px ${family}, sans-serif`;

/** Fonts are fetched only when text on the page uses them, so this asks for them. */
export async function prepareFont(style: TextStyle, text: string): Promise<void> {
  try {
    await document.fonts.load(fontOf({ ...style, size: 20 }, 1), text);
  } catch {
    /* Another font of the device is used instead. */
  }
}

/** Draws one line of text. The browser takes care of scripts such as Bangla. */
export async function drawText(text: string, style: TextStyle): Promise<{ canvas: HTMLCanvasElement | OffscreenCanvas; width: number; height: number }> {
  await prepareFont(style, text);
  const probe = createCanvas(1, 1);
  probe.context.font = fontOf(style, 1);
  const shape = probe.context.measureText(text);
  const pad = style.edge ? style.size * 0.05 : 0;
  const left = pad + (style.tight ? shape.actualBoundingBoxLeft : 0);
  const right = pad + (style.tight ? shape.actualBoundingBoxRight : shape.width);
  const up = pad + (style.tight ? shape.actualBoundingBoxAscent : style.size * 1.05);
  const down = pad + (style.tight ? shape.actualBoundingBoxDescent : style.size * 0.35);
  const width = Math.max(1, left + right);
  const height = Math.max(1, up + down);
  const ratio = Math.min(RATIO, MAX_SIDE / Math.max(width, height));
  const { canvas, context } = createCanvas(Math.ceil(width * ratio), Math.ceil(height * ratio));
  context.font = fontOf(style, ratio);
  const colour = style.colour ?? '#1a1a1a';
  if (pad > 0) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
    context.strokeStyle = r * 0.3 + g * 0.59 + b * 0.11 > 128 ? '#000000' : '#ffffff';
    context.lineWidth = pad * 2 * ratio;
    context.lineJoin = 'round';
    context.strokeText(text, left * ratio, up * ratio);
  }
  context.fillStyle = colour;
  context.fillText(text, left * ratio, up * ratio);
  return { canvas, width, height };
}

export async function textPicture(text: string, style: TextStyle): Promise<Picture> {
  const { canvas, width, height } = await drawText(text, style);
  const blob = await encodeCanvas(canvas, 'image/png');
  releaseCanvas(canvas);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'png', width, height };
}

/** Breaks text into lines that fit, and cuts words that are longer than a line. */
export function wrapText(context: Pick<Context, 'measureText'>, text: string, width: number): string[] {
  const lines: string[] = [];
  const letters = (word: string) =>
    typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(word)].map((part) => part.segment) : [...word];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/(?<=\s)/)) {
      if (context.measureText((line + word).trimEnd()).width <= width) {
        line += word;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = '';
      for (const letter of letters(word)) {
        if (line && context.measureText((line + letter).trimEnd()).width > width) {
          lines.push(line);
          line = '';
        }
        line += letter;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** Fills a box of `width` × `height` points with text, for form fields. */
export async function boxPicture(text: string, width: number, height: number, multiline: boolean): Promise<Picture> {
  const style = { size: multiline ? 11 : Math.min(12, height * 0.66) };
  await prepareFont(style, text);
  const { canvas, context } = createCanvas(width * RATIO, height * RATIO);
  const draw = (size: number) => {
    context.font = fontOf({ size }, RATIO);
    return multiline ? wrapText(context, text, (width - 4) * RATIO) : [text];
  };
  let { size } = style;
  let lines = draw(size);
  const fits = () => lines.length * size * 1.35 <= height && lines.every((line) => context.measureText(line).width <= (width - 4) * RATIO);
  while (size > 4 && !fits()) {
    size -= 0.5;
    lines = draw(size);
  }
  context.fillStyle = '#000000';
  context.textBaseline = multiline ? 'top' : 'middle';
  lines.forEach((line, index) => context.fillText(line, 2 * RATIO, multiline ? (2 + index * size * 1.35) * RATIO : (height / 2) * RATIO));
  const blob = await encodeCanvas(canvas, 'image/png');
  releaseCanvas(canvas);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'png', width, height };
}
