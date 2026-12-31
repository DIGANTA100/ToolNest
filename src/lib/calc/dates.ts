/**
 * Calendar dates without a time or time zone, so daylight saving never adds
 * or removes a day.
 */
export interface Day {
  year: number;
  month: number;
  day: number;
}

const MS_PER_DAY = 86_400_000;

/** Reads "2024-02-29". Returns null for dates that don't exist. */
export function parseDay(text: string): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const valid = year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
  return valid ? { year, month, day } : null;
}

export const today = (now = new Date()): Day => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  day: now.getDate(),
});

export const toText = ({ year, month, day }: Day) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Number of days since a fixed point, for simple subtraction. */
export function dayNumber({ year, month, day }: Day): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.round(date.getTime() / MS_PER_DAY);
}

export const weekday = (value: Day) => (((dayNumber(value) + 4) % 7) + 7) % 7;

export const weekdayName = (value: Day) =>
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday(value)];

function addMonths({ year, month, day }: Day, count: number): Day {
  const total = year * 12 + (month - 1) + count;
  const next = { year: Math.floor(total / 12), month: (total % 12) + 1 };
  return { ...next, day: Math.min(day, daysInMonth(next.year, next.month)) };
}

/** Full years, months and days from one date to a later one. */
export function between(start: Day, end: Day): { years: number; months: number; days: number } {
  let months = (end.year - start.year) * 12 + end.month - start.month;
  if (end.day < start.day) months -= 1;
  const days = dayNumber(end) - dayNumber(addMonths(start, months));
  return { years: Math.floor(months / 12), months: months % 12, days };
}

/** The next birthday on or after `on`. 29 February becomes 1 March in common years. */
export function nextBirthday(birth: Day, on: Day): { date: Day; inDays: number; turns: number } {
  for (const year of [on.year, on.year + 1]) {
    const exists = birth.day <= daysInMonth(year, birth.month);
    const date = exists ? { ...birth, year } : { year, month: birth.month + 1, day: 1 };
    const inDays = dayNumber(date) - dayNumber(on);
    if (inDays >= 0 && year > birth.year) return { date, inDays, turns: year - birth.year };
  }
  return nextBirthday(birth, { ...on, year: on.year + 1, month: 1, day: 1 });
}

/** Counts days that are not in `weekend` (0 is Sunday), from start up to but not including end. */
export function workingDays(start: Day, end: Day, weekend: number[], includeEnd = false): number {
  const total = dayNumber(end) - dayNumber(start) + (includeEnd ? 1 : 0);
  const weeks = Math.floor(total / 7);
  let count = weeks * (7 - weekend.length);
  const first = weekday(start);
  for (let extra = 0; extra < total % 7; extra += 1) {
    if (!weekend.includes((first + extra) % 7)) count += 1;
  }
  return count;
}
