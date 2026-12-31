/** Browsers still list some places under names that are no longer used. */
const renamed: Record<string, string> = {
  'Asia/Calcutta': 'Kolkata',
  'Asia/Katmandu': 'Kathmandu',
  'Asia/Rangoon': 'Yangon',
  'Asia/Saigon': 'Ho Chi Minh City',
  'Europe/Kiev': 'Kyiv',
  'America/Buenos_Aires': 'Buenos Aires',
  'Atlantic/Faeroe': 'Faroe',
  'America/Godthab': 'Nuuk',
};

const regions: Record<string, string> = { America: 'Americas', Asia: 'Asia', Europe: 'Europe', Africa: 'Africa', Australia: 'Australia', Pacific: 'Pacific', Atlantic: 'Atlantic', Indian: 'Indian Ocean', Antarctica: 'Antarctica', Arctic: 'Arctic' };

export function zoneLabel(zone: string): string {
  if (zone === 'UTC') return 'UTC';
  const parts = zone.split('/');
  const city = renamed[zone] ?? parts.slice(1).reverse().join(', ').replaceAll('_', ' ');
  return `${city || zone} (${regions[parts[0]] ?? parts[0]})`;
}

export function allZones(): string[] {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Asia/Dhaka', 'Europe/London', 'America/New_York', 'Asia/Tokyo'];
  return ['UTC', ...zones.filter((zone) => zone !== 'UTC')].sort((a, b) => zoneLabel(a).localeCompare(zoneLabel(b)));
}

/** Minutes that a zone is ahead of UTC at a certain moment. */
export function offsetAt(zone: string, time: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(time);
  const get = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((wall - Math.floor(time / 1000) * 1000) / 60_000);
}

/** The moment when clocks in `zone` show this time. `text` looks like 2024-05-01T09:30. */
export function momentIn(zone: string, text: string): number | null {
  const wall = Date.parse(`${text}Z`);
  if (Number.isNaN(wall)) return null;
  // The offset depends on the moment, so a first guess is corrected once.
  const guess = wall - offsetAt(zone, wall) * 60_000;
  return wall - offsetAt(zone, guess) * 60_000;
}

/** The time on clocks in `zone`, in the form that a date field needs. */
export function wallTime(zone: string, time: number): string {
  return new Date(time + offsetAt(zone, time) * 60_000).toISOString().slice(0, 16);
}

export function offsetLabel(minutes: number): string {
  const size = Math.abs(minutes);
  const rest = size % 60;
  return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(size / 60)}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
}
