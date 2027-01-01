/** A change to a text field: what to replace, with what, and what to select after it. */
export interface Change {
  from: number;
  to: number;
  insert: string;
  /** Selection after the change, counted from the start of the text. */
  start: number;
  end: number;
}

/** Puts signs such as ** around the selection, or takes them away again. */
export function toggleAround(text: string, start: number, end: number, sign: string, example: string): Change {
  const size = sign.length;
  const selected = text.slice(start, end);
  if (start >= size && text.slice(start - size, start) === sign && text.slice(end, end + size) === sign) {
    return { from: start - size, to: end + size, insert: selected, start: start - size, end: end - size };
  }
  if (selected.length >= 2 * size && selected.startsWith(sign) && selected.endsWith(sign)) {
    const inner = selected.slice(size, -size);
    return { from: start, to: end, insert: inner, start, end: start + inner.length };
  }
  const trimmed = selected.trim();
  const inner = trimmed || example;
  // Spaces at the edges stay outside, otherwise Markdown doesn't see the signs.
  const from = trimmed ? start + (selected.length - selected.trimStart().length) : start;
  const to = trimmed ? from + trimmed.length : end;
  return { from, to, insert: sign + inner + sign, start: from + size, end: from + size + inner.length };
}

const signs = /^(\s*)(#{1,6} |> |- \[[ x]\] |[-*+] |\d+[.)] )/;

export type LineSign = '# ' | '## ' | '- ' | '1. ' | '> ' | '- [ ] ';

/** Starts every selected line with a sign, or removes it when all lines have it. */
export function toggleLines(text: string, start: number, end: number, sign: LineSign): Change {
  const from = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  // A selection that ends at the start of a line doesn't include that line.
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
  const next = text.indexOf('\n', last);
  const to = next === -1 ? text.length : next;
  const lines = text.slice(from, to).split('\n');
  const filled = lines.filter((line) => line.trim());
  const has = (line: string) => (sign === '1. ' ? /^\s*\d+[.)] /.test(line) : signs.exec(line)?.[2] === sign);
  const remove = filled.length > 0 && filled.every(has);
  let number = 0;
  const insert = lines
    .map((line) => {
      if (!line.trim() && lines.length > 1) return line;
      const bare = line.replace(signs, '$1');
      if (remove) return bare;
      number += 1;
      const space = /^\s*/.exec(bare)![0];
      return space + (sign === '1. ' ? `${number}. ` : sign) + bare.slice(space.length);
    })
    .join('\n');
  // A single cursor goes to the end of the line, ready to type on.
  return { from, to, insert, start: start === end ? from + insert.length : from, end: from + insert.length };
}

/** Puts a block on its own lines at the cursor. */
export function insertBlock(text: string, at: number, block: string): Change {
  const ahead = text.slice(0, at);
  const before = at === 0 || ahead.endsWith('\n\n') ? '' : ahead.endsWith('\n') ? '\n' : '\n\n';
  const end = at + before.length + block.length;
  return { from: at, to: at, insert: `${before}${block}\n\n`, start: end, end };
}
