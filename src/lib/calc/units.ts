export interface Unit {
  id: string;
  name: string;
  symbol: string;
  /** How many base units one of these is. */
  factor: number;
  /** Added after multiplying. Only temperatures need it. */
  offset?: number;
}

export interface UnitGroup {
  id: string;
  name: string;
  units: Unit[];
  /** The pair shown first. */
  start: [string, string];
}

const unit = (id: string, name: string, symbol: string, factor: number, offset?: number): Unit => ({
  id,
  name,
  symbol,
  factor,
  offset,
});

const FOOT = 0.3048;
const SQUARE_FOOT = FOOT * FOOT;
const POUND = 0.45359237;
const GALLON = 3.785411784;
const IMPERIAL_GALLON = 4.54609;

export const unitGroups: UnitGroup[] = [
  {
    id: 'length',
    name: 'Length',
    start: ['ft', 'm'],
    units: [
      unit('mm', 'Millimetre', 'mm', 0.001),
      unit('cm', 'Centimetre', 'cm', 0.01),
      unit('m', 'Metre', 'm', 1),
      unit('km', 'Kilometre', 'km', 1000),
      unit('in', 'Inch', 'in', FOOT / 12),
      unit('ft', 'Foot', 'ft', FOOT),
      unit('yd', 'Yard', 'yd', FOOT * 3),
      unit('mi', 'Mile', 'mi', 1609.344),
      unit('nmi', 'Nautical mile', 'nmi', 1852),
    ],
  },
  {
    id: 'weight',
    name: 'Weight',
    start: ['kg', 'lb'],
    units: [
      unit('mg', 'Milligram', 'mg', 1e-6),
      unit('g', 'Gram', 'g', 0.001),
      unit('kg', 'Kilogram', 'kg', 1),
      unit('t', 'Tonne', 't', 1000),
      unit('oz', 'Ounce', 'oz', POUND / 16),
      unit('lb', 'Pound', 'lb', POUND),
      unit('st', 'Stone', 'st', POUND * 14),
      unit('tola', 'Tola', 'tola', 0.0116638038),
    ],
  },
  {
    id: 'temperature',
    name: 'Temperature',
    start: ['c', 'f'],
    units: [
      unit('c', 'Celsius', '°C', 1, 273.15),
      unit('f', 'Fahrenheit', '°F', 5 / 9, 459.67 * (5 / 9)),
      unit('k', 'Kelvin', 'K', 1, 0),
    ],
  },
  {
    id: 'area',
    name: 'Area and land',
    start: ['katha', 'sqft'],
    units: [
      unit('sqcm', 'Square centimetre', 'cm²', 0.0001),
      unit('sqm', 'Square metre', 'm²', 1),
      unit('ha', 'Hectare', 'ha', 10_000),
      unit('sqkm', 'Square kilometre', 'km²', 1_000_000),
      unit('sqin', 'Square inch', 'in²', SQUARE_FOOT / 144),
      unit('sqft', 'Square foot', 'ft²', SQUARE_FOOT),
      unit('sqyd', 'Square yard', 'yd²', SQUARE_FOOT * 9),
      unit('acre', 'Acre', 'acre', SQUARE_FOOT * 43_560),
      unit('decimal', 'Decimal (shotok)', 'decimal', SQUARE_FOOT * 435.6),
      unit('katha', 'Katha (Bangladesh)', 'katha', SQUARE_FOOT * 720),
      unit('bigha', 'Bigha (Bangladesh)', 'bigha', SQUARE_FOOT * 14_400),
    ],
  },
  {
    id: 'volume',
    name: 'Volume',
    start: ['l', 'gal'],
    units: [
      unit('ml', 'Millilitre', 'ml', 0.001),
      unit('l', 'Litre', 'L', 1),
      unit('m3', 'Cubic metre', 'm³', 1000),
      unit('tsp', 'Teaspoon (US)', 'tsp', GALLON / 768),
      unit('tbsp', 'Tablespoon (US)', 'tbsp', GALLON / 256),
      unit('cup', 'Cup (US)', 'cup', GALLON / 16),
      unit('floz', 'Fluid ounce (US)', 'fl oz', GALLON / 128),
      unit('gal', 'Gallon (US)', 'gal', GALLON),
      unit('igal', 'Gallon (UK)', 'gal', IMPERIAL_GALLON),
      unit('ft3', 'Cubic foot', 'ft³', FOOT ** 3 * 1000),
    ],
  },
  {
    id: 'speed',
    name: 'Speed',
    start: ['kmh', 'mph'],
    units: [
      unit('ms', 'Metre per second', 'm/s', 1),
      unit('kmh', 'Kilometre per hour', 'km/h', 1 / 3.6),
      unit('mph', 'Mile per hour', 'mph', 0.44704),
      unit('kn', 'Knot', 'kn', 1852 / 3600),
    ],
  },
  {
    id: 'time',
    name: 'Time',
    start: ['h', 'min'],
    units: [
      unit('ms', 'Millisecond', 'ms', 0.001),
      unit('s', 'Second', 's', 1),
      unit('min', 'Minute', 'min', 60),
      unit('h', 'Hour', 'h', 3600),
      unit('d', 'Day', 'days', 86_400),
      unit('wk', 'Week', 'weeks', 604_800),
      unit('yr', 'Year (365 days)', 'years', 31_536_000),
    ],
  },
  {
    id: 'data',
    name: 'Data size',
    start: ['mb', 'gb'],
    units: [
      unit('bit', 'Bit', 'bit', 0.125),
      unit('b', 'Byte', 'B', 1),
      unit('kb', 'Kilobyte', 'KB', 1e3),
      unit('mb', 'Megabyte', 'MB', 1e6),
      unit('gb', 'Gigabyte', 'GB', 1e9),
      unit('tb', 'Terabyte', 'TB', 1e12),
      unit('kib', 'Kibibyte (1,024 bytes)', 'KiB', 1024),
      unit('mib', 'Mebibyte', 'MiB', 1024 ** 2),
      unit('gib', 'Gibibyte', 'GiB', 1024 ** 3),
    ],
  },
];

export function convertUnit(value: number, from: Unit, to: Unit): number {
  if (from.id === to.id) return value;
  return (value * from.factor + (from.offset ?? 0) - (to.offset ?? 0)) / to.factor;
}
