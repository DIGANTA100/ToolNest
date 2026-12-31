export type TimestampUnit = 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds';

const perSecond: Record<TimestampUnit, number> = {
  seconds: 1,
  milliseconds: 1e3,
  microseconds: 1e6,
  nanoseconds: 1e9,
};

/** The unit follows from the number of digits: today's time has 10 in seconds. */
export function guessUnit(digits: number): TimestampUnit {
  if (digits <= 11) return 'seconds';
  if (digits <= 14) return 'milliseconds';
  return digits <= 17 ? 'microseconds' : 'nanoseconds';
}

export interface ReadTimestamp {
  date: Date;
  unit: TimestampUnit;
}

export function readTimestamp(text: string, unit?: TimestampUnit): ReadTimestamp | null {
  const plain = text.trim().replace(/[,_\s]/g, '');
  const match = /^([+-]?)(\d+)(?:\.\d+)?$/.exec(plain);
  if (!match) return null;
  const chosen = unit ?? guessUnit(match[2].length);
  const date = new Date(Math.floor((Number(plain) / perSecond[chosen]) * 1000));
  return Number.isNaN(date.getTime()) ? null : { date, unit: chosen };
}

const steps: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_556_952],
  ['month', 2_629_746],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
];

export function relativeTime(date: Date, now = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const [unit, size] = steps.find(([, length]) => Math.abs(seconds) >= length) ?? steps[steps.length - 1];
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.trunc(seconds / size), unit);
}
