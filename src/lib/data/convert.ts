import { JsonError, parseJson, type JsonNode } from '@/lib/dev/json';
import { UserError } from '@/lib/errors';
import { isPlainNumber } from './xlsx';

/** Gives every column a name of its own: empty and repeated ones are completed. */
export function columnNames(header: string[], width: number): string[] {
  const used = new Set<string>();
  return Array.from({ length: Math.max(width, header.length) }, (_, index) => {
    const base = (header[index] ?? '').trim() || `column${index + 1}`;
    let name = base;
    for (let number = 2; used.has(name); number += 1) name = `${base}_${number}`;
    used.add(name);
    return name;
  });
}

export interface ToJsonOptions {
  /** The first row holds the names of the columns. */
  header: boolean;
  /** Write numbers, true and false without quote marks, and empty cells as null. */
  types: boolean;
  indent: string;
}

/** The text is put together by hand, so numbers stay exactly as they were written. */
export function rowsToJson(rows: string[][], { header, types, indent }: ToJsonOptions): string {
  const value = (cell: string) => {
    if (types) {
      if (cell === '') return 'null';
      if (isPlainNumber(cell)) return cell;
      if (/^(true|false)$/i.test(cell)) return cell.toLowerCase();
    }
    return JSON.stringify(cell);
  };
  const line = indent ? '\n' : '';
  const list = (items: string[]) => (items.length === 0 ? '[]' : `[${line}${items.map((item) => indent + item).join(`,${line}`)}${line}]`);
  if (!header) return list(rows.map((row) => `[${row.map(value).join(indent ? ', ' : ',')}]`));

  const [first, ...body] = rows;
  const width = rows.reduce((most, row) => Math.max(most, row.length), 0);
  const names = columnNames(first, width).map((name) => JSON.stringify(name));
  const inner = indent + indent;
  const colon = indent ? ': ' : ':';
  return list(
    body.map((row) => {
      const entries = names.map((name, index) => `${indent && inner}${name}${colon}${value(row[index] ?? '')}`);
      return `{${line}${entries.join(`,${line}`)}${line}${indent}}`;
    }),
  );
}

export interface JsonTable {
  rows: string[][];
  /** Name of the list that was used, when the JSON is an object around a list. */
  from?: string;
  /** Two values wanted the same column, so one of them is missing. */
  clash: boolean;
}

const plain = (node: JsonNode) =>
  node.type !== 'raw' ? '' : node.text === 'null' ? '' : node.text[0] === '"' ? (JSON.parse(node.text) as string) : node.text;

const compact = (node: JsonNode): string => {
  if (node.type === 'raw') return node.text;
  if (node.type === 'array') return `[${node.items.map(compact).join(',')}]`;
  return `{${node.entries.map(([key, item]) => `${key}:${compact(item)}`).join(',')}}`;
};

/**
 * Turns JSON into a table. One object becomes one row, and a value inside
 * another object gets a column such as "address.city".
 */
export function jsonToRows(source: string, lists: 'join' | 'json'): JsonTable {
  let root: JsonNode;
  try {
    root = parseJson(source.replace(/^﻿/, ''));
  } catch (error) {
    if (error instanceof JsonError) throw new UserError(`Line ${error.line}, column ${error.column}: ${error.message}.`);
    throw error;
  }

  let from: string | undefined;
  if (root.type === 'object') {
    const candidates = root.entries.filter(([, item]) => item.type === 'array' && item.items.length > 0 && item.items.every((entry) => entry.type === 'object'));
    if (candidates.length === 1) {
      from = JSON.parse(candidates[0][0]) as string;
      root = candidates[0][1];
    }
  }
  if (root.type === 'raw') throw new UserError('This JSON is a single value. A table needs a list or an object.');
  const items = root.type === 'array' ? root.items : [root];
  if (items.length === 0) throw new UserError('This list is empty, so there is nothing to put into a table.');

  const listText = (node: Extract<JsonNode, { type: 'array' }>) =>
    lists === 'join' && node.items.every((item) => item.type === 'raw') ? node.items.map(plain).join('; ') : compact(node);

  if (items.every((item) => item.type === 'array')) {
    const rows = items.map((item) =>
      item.type === 'array' ? item.items.map((cell) => (cell.type === 'raw' ? plain(cell) : cell.type === 'array' ? listText(cell) : compact(cell))) : [],
    );
    return { rows, from, clash: false };
  }

  const columns = new Map<string, number>();
  let clash = false;
  const records = items.map((item) => {
    const record = new Map<number, string>();
    const put = (name: string, text: string) => {
      if (!columns.has(name)) columns.set(name, columns.size);
      const at = columns.get(name)!;
      if (record.has(at)) clash = true;
      record.set(at, text);
    };
    const visit = (node: JsonNode, path: string) => {
      if (node.type === 'raw') put(path || 'value', plain(node));
      else if (node.type === 'array') put(path || 'value', listText(node));
      else for (const [key, child] of node.entries) visit(child, path ? `${path}.${JSON.parse(key)}` : (JSON.parse(key) as string));
    };
    visit(item, '');
    return record;
  });
  const width = columns.size;
  if (width === 0) throw new UserError('The objects in this JSON are empty, so there is nothing to put into a table.');
  return {
    rows: [[...columns.keys()], ...records.map((record) => Array.from({ length: width }, (_, index) => record.get(index) ?? ''))],
    from,
    clash,
  };
}
