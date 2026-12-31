export interface BmiBand {
  label: string;
  /** Lowest BMI of this band. */
  from: number;
}

/** WHO groups for adults. */
const general: BmiBand[] = [
  { label: 'Underweight', from: 0 },
  { label: 'Normal weight', from: 18.5 },
  { label: 'Overweight', from: 25 },
  { label: 'Obesity', from: 30 },
];

/** Points for action that a WHO expert group suggested for Asian adults in 2004. */
const asian: BmiBand[] = [
  { label: 'Underweight', from: 0 },
  { label: 'Normal range', from: 18.5 },
  { label: 'Increased risk', from: 23 },
  { label: 'High risk', from: 27.5 },
];

export const bmiBands = { general, asian };
export type BmiScale = keyof typeof bmiBands;

export const bmi = (kilograms: number, metres: number) => kilograms / metres ** 2;

export const bandOf = (value: number, scale: BmiScale) => bmiBands[scale].findLast((band) => value >= band.from)!;

/** Weights in kilograms that fall inside the normal band for a height. */
export function normalWeight(metres: number, scale: BmiScale): [number, number] {
  return [bmiBands[scale][1].from * metres ** 2, bmiBands[scale][2].from * metres ** 2];
}
