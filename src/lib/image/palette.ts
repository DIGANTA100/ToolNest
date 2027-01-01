import type { Rgb } from '@/lib/color';

interface Bin {
  count: number;
  /** Sums of red, green and blue. */
  sums: [number, number, number];
}

export interface PaletteColour {
  colour: Rgb;
  /** Part of the picture from 0 to 1. */
  share: number;
}

const mean = (bins: Bin[], channel: number) => bins.reduce((sum, bin) => sum + bin.sums[channel], 0) / bins.reduce((sum, bin) => sum + bin.count, 0);

/** The main colours, found by cutting the cloud of all colours in halves (median cut). */
export function findPalette(pixels: Uint8ClampedArray, size: number): PaletteColour[] {
  const bins = new Map<number, Bin>();
  let total = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3] < 128) continue;
    const key = ((pixels[at] >> 3) << 10) | ((pixels[at + 1] >> 3) << 5) | (pixels[at + 2] >> 3);
    let bin = bins.get(key);
    if (!bin) bins.set(key, (bin = { count: 0, sums: [0, 0, 0] }));
    bin.count += 1;
    for (let channel = 0; channel < 3; channel += 1) bin.sums[channel] += pixels[at + channel];
    total += 1;
  }
  if (total === 0) return [];

  const describe = (group: Bin[]) => {
    const count = group.reduce((sum, bin) => sum + bin.count, 0);
    const ranges = [0, 1, 2].map((channel) => {
      const middle = mean(group, channel);
      return group.reduce((sum, bin) => sum + bin.count * (bin.sums[channel] / bin.count - middle) ** 2, 0);
    });
    const channel = ranges.indexOf(Math.max(...ranges));
    return { group, count, channel, spread: ranges[channel] };
  };

  const groups = [describe([...bins.values()])];
  while (groups.length < size) {
    const widest = groups.reduce((best, group) => (group.spread > best.spread ? group : best));
    if (widest.group.length < 2) break;
    const { channel } = widest;
    const sorted = [...widest.group].sort((a, b) => a.sums[channel] / a.count - b.sums[channel] / b.count);
    const middle = mean(sorted, channel);
    let cut = sorted.findIndex((bin) => bin.sums[channel] / bin.count > middle);
    if (cut < 1) cut = 1;
    groups.splice(groups.indexOf(widest), 1, describe(sorted.slice(0, cut)), describe(sorted.slice(cut)));
  }
  return groups
    .map(({ group, count }) => {
      const [r, g, b] = [0, 1, 2].map((channel) => Math.round(mean(group, channel)));
      return { colour: { r, g, b, a: 1 }, share: count / total };
    })
    .sort((a, b) => b.share - a.share);
}

/** Average colour of a square around a point. */
export function averageAt(pixels: Uint8ClampedArray): Rgb {
  const sums = [0, 0, 0];
  let weight = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    const alpha = pixels[at + 3] / 255;
    weight += alpha;
    for (let channel = 0; channel < 3; channel += 1) sums[channel] += pixels[at + channel] * alpha;
  }
  const [r, g, b] = sums.map((sum) => (weight === 0 ? 0 : Math.round(sum / weight)));
  return { r, g, b, a: weight / (pixels.length / 4) };
}
