/**
 * Makes the paper around a signature clear. The paper of a photo is never
 * pure white, so the brightest part of the picture is taken as the paper.
 */
export function inkOnly(pixels: Uint8ClampedArray): void {
  const counts = new Uint32Array(256);
  const light = (at: number) => Math.round(pixels[at] * 0.299 + pixels[at + 1] * 0.587 + pixels[at + 2] * 0.114);
  let total = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3] < 128) continue;
    counts[light(at)] += 1;
    total += 1;
  }
  // A picture that already has a clear background holds only ink.
  if (total < (pixels.length / 4) * 0.95) return;
  let paper = 255;
  for (let seen = 0; paper > 0; paper -= 1) {
    seen += counts[paper];
    // Half of the pixels are brighter than this, and ink covers far less than half.
    if (seen >= total / 2) break;
  }
  const clear = paper * 0.86;
  const solid = paper * 0.6;
  for (let at = 0; at < pixels.length; at += 4) {
    const share = (clear - light(at)) / (clear - solid);
    pixels[at + 3] = Math.round(pixels[at + 3] * Math.min(1, Math.max(0, share)));
  }
}

/** The smallest box around everything that can be seen, or null for an empty picture. */
export function trimBox(pixels: Uint8ClampedArray, width: number, height: number) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] < 24) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
