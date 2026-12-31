/** A parsed value that keeps numbers and strings exactly as they were typed. */
export type JsonNode =
  | { type: 'raw'; text: string }
  | { type: 'array'; items: JsonNode[] }
  | { type: 'object'; entries: [key: string, value: JsonNode][] };

export class JsonError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
    readonly position: number,
  ) {
    super(message);
  }
}

const MAX_DEPTH = 1500;

/**
 * A strict JSON parser. It is used instead of JSON.parse because every
 * browser words its errors differently, and because JSON.parse changes long
 * numbers: 12345678901234567890 would become 12345678901234567000.
 */
export function parseJson(source: string): JsonNode {
  let at = 0;

  const fail = (message: string, position = at): never => {
    const before = source.slice(0, position).split('\n');
    throw new JsonError(message, before.length, before[before.length - 1].length + 1, position);
  };
  const skipSpace = () => {
    while (at < source.length && ' \t\n\r'.includes(source[at])) at += 1;
  };
  const describe = () => (at >= source.length ? 'the text ends here' : `found ${JSON.stringify(source[at])}`);

  function readString(): string {
    const start = at;
    at += 1;
    for (;;) {
      const char = source[at];
      if (char === undefined || char === '\n') fail('This text has no closing quote mark (")', start);
      if (char === '"') break;
      if (char < ' ') fail('A tab or control character inside text must be written as \\t or \\u0009');
      if (char === '\\') {
        if (source[at + 1] === 'u') {
          if (!/^[\da-f]{4}$/i.test(source.slice(at + 2, at + 6))) fail('\\u must be followed by four digits or letters from A to F');
          at += 4;
        } else if (!'"\\/bfnrt'.includes(source[at + 1] ?? ' ')) {
          fail('This backslash is not followed by a valid character. Write \\\\ for a plain backslash');
        }
        at += 1;
      }
      at += 1;
    }
    at += 1;
    return source.slice(start, at);
  }

  function readPlain(): JsonNode {
    const start = at;
    const word = /^[\w.+-]*/.exec(source.slice(at, at + 400))![0];
    if (['true', 'false', 'null'].includes(word)) {
      at += word.length;
      return { type: 'raw', text: word };
    }
    const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    number.lastIndex = at;
    const match = number.exec(source)?.[0];
    if (match && !/[\w.+-]/.test(source[at + match.length] ?? ' ')) {
      at += match.length;
      return { type: 'raw', text: match };
    }
    if (source[at] === "'") fail('Use double quote marks (") around text, not single ones');
    if (/^[-+.\d]/.test(word)) fail(`“${word}” is not a valid number`, start);
    if (/^(True|False|None|undefined|NaN)$/.test(word)) fail(`“${word}” is not valid JSON. Use true, false or null`, start);
    if (word) fail(`“${word}” needs double quote marks around it`, start);
    return fail(`A value is missing here: ${describe()}`);
  }

  function readValue(depth: number): JsonNode {
    if (depth > MAX_DEPTH) fail('This JSON is nested too deeply');
    skipSpace();
    if (source[at] === '"') return { type: 'raw', text: readString() };
    if (source[at] === '[') {
      const items: JsonNode[] = [];
      readList(']', () => items.push(readValue(depth + 1)));
      return { type: 'array', items };
    }
    if (source[at] === '{') {
      const entries: [string, JsonNode][] = [];
      readList('}', () => {
        if (source[at] !== '"') fail(`A name in double quote marks is expected here: ${describe()}`);
        const key = readString();
        skipSpace();
        if (source[at] !== ':') fail(`A colon (:) is missing after ${key}: ${describe()}`);
        at += 1;
        entries.push([key, readValue(depth + 1)]);
      });
      return { type: 'object', entries };
    }
    return readPlain();
  }

  function readList(close: string, readItem: () => void): void {
    const start = at;
    at += 1;
    skipSpace();
    if (source[at] === close) {
      at += 1;
      return;
    }
    for (;;) {
      readItem();
      skipSpace();
      if (source[at] === close) {
        at += 1;
        return;
      }
      if (at >= source.length) fail(`This ${source[start]} is never closed with ${close}`, start);
      if (source[at] !== ',') fail(`A comma or ${close} is missing here: ${describe()}`);
      const comma = at;
      at += 1;
      skipSpace();
      if (source[at] === close) fail(`Remove this comma. Nothing comes after it before ${close}`, comma);
    }
  }

  skipSpace();
  if (at >= source.length) fail('There is no JSON here yet');
  const node = readValue(0);
  skipSpace();
  if (at < source.length) fail(`There is extra text after the end of the JSON: ${describe()}`);
  return node;
}

export function printJson(node: JsonNode, indent: string, sortKeys = false): string {
  const newline = indent ? '\n' : '';
  const print = (value: JsonNode, level: string): string => {
    if (value.type === 'raw') return value.text;
    const inner = level + indent;
    if (value.type === 'array') {
      if (value.items.length === 0) return '[]';
      return `[${newline}${value.items.map((item) => inner + print(item, inner)).join(`,${newline}`)}${newline}${level}]`;
    }
    if (value.entries.length === 0) return '{}';
    const entries = sortKeys
      ? [...value.entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      : value.entries;
    const colon = indent ? ': ' : ':';
    return `{${newline}${entries.map(([key, item]) => inner + key + colon + print(item, inner)).join(`,${newline}`)}${newline}${level}}`;
  };
  return print(node, '');
}

/** Names that appear twice in one object. Most programs keep only the last. */
export function repeatedKeys(node: JsonNode): string[] {
  const found = new Set<string>();
  const visit = (value: JsonNode) => {
    if (value.type === 'array') value.items.forEach(visit);
    if (value.type === 'object') {
      const seen = new Set<string>();
      for (const [key, item] of value.entries) {
        if (seen.has(key)) found.add(key);
        seen.add(key);
        visit(item);
      }
    }
  };
  visit(node);
  return [...found];
}
