const opening = 'lorem ipsum dolor sit amet consectetur adipiscing elit'.split(' ');
const words = (
  'sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ' +
  'ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum ' +
  'fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id ' +
  'est laborum vitae justo egestas mauris pellentesque habitant morbi tristique senectus netus malesuada fames turpis ' +
  'viverra accumsan lacus vestibulum rhoncus mattis integer feugiat scelerisque varius praesent sapien massa convallis'
).split(' ');

const pick = (random: () => number, low: number, high: number) => low + Math.floor(random() * (high - low + 1));

function makeWords(count: number, classic: boolean, random: () => number): string[] {
  const list = classic ? opening.slice(0, count) : [];
  while (list.length < count) {
    const next = words[pick(random, 0, words.length - 1)];
    if (next !== list.at(-1)) list.push(next);
  }
  return list;
}

function sentence(classic: boolean, random: () => number): string {
  const list = makeWords(pick(random, classic ? 10 : 6, 15), classic, random);
  const comma = list.length > 9 ? pick(random, 4, list.length - 4) : -1;
  const text = list.map((word, index) => (index === comma ? `${word},` : word)).join(' ');
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

export type LoremUnit = 'paragraphs' | 'sentences' | 'words';

export function loremIpsum(unit: LoremUnit, count: number, classic = true, random: () => number = Math.random): string {
  if (unit === 'words') return makeWords(count, classic, random).join(' ');
  const sentences = (amount: number, first: boolean) =>
    Array.from({ length: amount }, (_, index) => sentence(first && index === 0, random)).join(' ');
  if (unit === 'sentences') return sentences(count, classic);
  return Array.from({ length: count }, (_, index) => sentences(pick(random, 4, 7), classic && index === 0)).join('\n\n');
}
