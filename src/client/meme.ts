import { createCanvas, type Canvas, type Context } from '@/lib/image/canvas';
import { wrapText } from './text-picture';

export interface MemeOptions {
  top: string;
  bottom: string;
  /** "over": outlined letters on the picture. "above": black text on a white strip. */
  style: 'over' | 'above';
  /** Largest letter height as a share of the picture's shorter side. */
  size: number;
  colour: string;
  capitals: boolean;
}

const fontOf = (style: MemeOptions['style'], size: number) =>
  style === 'over' ? `400 ${size}px Anton, 'Hind Siliguri', Impact, sans-serif` : `600 ${size}px 'Hind Siliguri', sans-serif`;

/** Fetches the letters that are needed, before anything is drawn. */
export async function prepareMeme({ top, bottom, style, capitals }: MemeOptions): Promise<void> {
  const text = `${top}${bottom}`;
  try {
    await Promise.all([
      document.fonts.load(fontOf(style, 20), capitals ? text.toLocaleUpperCase() : text),
      document.fonts.load("600 20px 'Hind Siliguri'", text),
    ]);
  } catch {
    /* Another font of the device is used instead. */
  }
}

/** The largest letters, up to the chosen size, with which the text fits its space. */
function fitText(context: Context, text: string, style: MemeOptions['style'], largest: number, width: number, height: number) {
  let size = largest;
  for (;;) {
    context.font = fontOf(style, size);
    const lines = wrapText(context, text, width);
    const line = size * 1.22;
    // A cut word is a sign that the letters are still too large.
    const whole = text.split(/\s+/).every((word) => context.measureText(word).width <= width);
    if ((lines.length * line <= height && whole) || size <= 8) return { lines, size, line };
    size = Math.max(8, size * 0.93);
  }
}

export function drawMeme(picture: ImageBitmap | Canvas, options: MemeOptions, scale = 1): Canvas {
  const width = Math.round(picture.width * scale);
  const height = Math.round(picture.height * scale);
  const prepare = (text: string) => (options.capitals ? text.toLocaleUpperCase() : text).trim();
  const [top, bottom] = [prepare(options.top), prepare(options.bottom)];
  const largest = Math.min(width, height) * options.size;
  const inner = width * 0.92;

  if (options.style === 'above') {
    const probe = createCanvas(1, 1).context;
    const text = [top, bottom].filter(Boolean).join('\n');
    const fitted = fitText(probe, text || ' ', 'above', largest * 0.7, inner, height);
    const pad = fitted.size * 0.6;
    const strip = text ? Math.round(fitted.lines.length * fitted.line + pad * 2) : 0;
    const { canvas, context } = createCanvas(width, height + strip);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, strip);
    context.drawImage(picture, 0, strip, width, height);
    context.font = fontOf('above', fitted.size);
    context.fillStyle = '#111111';
    fitted.lines.forEach((line, index) => context.fillText(line, width * 0.04, pad + index * fitted.line + fitted.size * 0.95));
    return canvas;
  }

  const { canvas, context } = createCanvas(width, height);
  context.drawImage(picture, 0, 0, width, height);
  const edge = Math.min(width, height) * 0.03;
  for (const [text, atTop] of [
    [top, true],
    [bottom, false],
  ] as const) {
    if (!text) continue;
    const { lines, size, line } = fitText(context, text, 'over', largest, inner, height * 0.42);
    context.font = fontOf('over', size);
    context.textAlign = 'center';
    context.lineJoin = 'round';
    context.lineWidth = size * 0.14;
    context.strokeStyle = options.colour === '#000000' ? '#ffffff' : '#000000';
    context.fillStyle = options.colour;
    lines.forEach((part, index) => {
      const y = atTop ? edge + size * 0.98 + index * line : height - edge - size * 0.12 - (lines.length - 1 - index) * line;
      context.strokeText(part, width / 2, y);
      context.fillText(part, width / 2, y);
    });
  }
  return canvas;
}
