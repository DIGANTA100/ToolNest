/** The model always looks at a square of this size. */
export const MODEL_SIZE = 320;

const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

/** Turns RGBA pixels into the numbers the model expects: one colour after the other. */
export function toModelInput(pixels: Uint8ClampedArray): Float32Array<ArrayBuffer> {
  const count = pixels.length / 4;
  let brightest = 1;
  for (let i = 0; i < pixels.length; i += 1) if (i % 4 !== 3 && pixels[i] > brightest) brightest = pixels[i];
  const input = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    for (let c = 0; c < 3; c += 1) input[c * count + i] = (pixels[i * 4 + c] / brightest - MEAN[c]) / SPREAD[c];
  }
  return input;
}

/** Average of the square around each value. The time doesn't depend on the radius. */
function boxBlur(source: Float32Array, width: number, height: number, radius: number): Float32Array {
  const rows = new Float32Array(source.length);
  const result = new Float32Array(source.length);
  const pass = (from: Float32Array, to: Float32Array, lines: number, length: number, lineStep: number, step: number) => {
    for (let line = 0; line < lines; line += 1) {
      const start = line * lineStep;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < Math.min(radius, length); i += 1) {
        sum += from[start + i * step];
        count += 1;
      }
      for (let i = 0; i < length; i += 1) {
        if (i + radius < length) {
          sum += from[start + (i + radius) * step];
          count += 1;
        }
        if (i - radius - 1 >= 0) {
          sum -= from[start + (i - radius - 1) * step];
          count -= 1;
        }
        to[start + i * step] = sum / count;
      }
    }
  };
  pass(source, rows, height, width, width, 1);
  pass(rows, result, width, height, 1, width);
  return result;
}

/** Enlarges the small mask without visible steps. */
function enlarge(mask: Float32Array, size: number, width: number, height: number): Float32Array {
  const result = new Float32Array(width * height);
  const place = (index: number, length: number) => {
    const at = Math.min(size - 1, Math.max(0, ((index + 0.5) * size) / length - 0.5));
    const low = Math.min(size - 2, Math.floor(at));
    return [low, at - low] as const;
  };
  const columns = Array.from({ length: width }, (_, x) => place(x, width));
  for (let y = 0; y < height; y += 1) {
    const [row, down] = place(y, height);
    for (let x = 0; x < width; x += 1) {
      const [column, right] = columns[x];
      const i = row * size + column;
      const top = mask[i] * (1 - right) + mask[i + 1] * right;
      const bottom = mask[i + size] * (1 - right) + mask[i + size + 1] * right;
      result[y * width + x] = top * (1 - down) + bottom * down;
    }
  }
  return result;
}

/**
 * Turns the small, soft mask of the model into one that follows the edges in
 * the picture ("guided filter"). Returns 0 for background to 255 for subject.
 */
export function refineMask(mask: Float32Array, size: number, picture: Uint8ClampedArray, width: number, height: number): Uint8Array<ArrayBuffer> {
  const count = width * height;
  const alpha = enlarge(mask, size, width, height);
  const light = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    light[i] = (0.299 * picture[i * 4] + 0.587 * picture[i * 4 + 1] + 0.114 * picture[i * 4 + 2]) / 255;
  }
  const radius = Math.max(1, Math.round((1.5 * Math.max(width, height)) / size));
  const blur = (values: Float32Array) => boxBlur(values, width, height, radius);
  const product = (a: Float32Array, b: Float32Array) => a.map((value, i) => value * b[i]);

  const meanLight = blur(light);
  const meanAlpha = blur(alpha);
  const both = blur(product(light, alpha));
  const squares = blur(product(light, light));
  const slope = new Float32Array(count);
  const offset = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const variance = squares[i] - meanLight[i] * meanLight[i];
    slope[i] = (both[i] - meanLight[i] * meanAlpha[i]) / (variance + 0.0005);
    offset[i] = meanAlpha[i] - slope[i] * meanLight[i];
  }
  const meanSlope = blur(slope);
  const meanOffset = blur(offset);
  const result = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const value = meanSlope[i] * light[i] + meanOffset[i];
    // Almost clear and almost solid parts become fully clear and solid.
    result[i] = Math.round(255 * Math.min(1, Math.max(0, (value - 0.1) / 0.8)));
  }
  return result;
}
