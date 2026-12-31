/** Small words that stay lower case inside an English title. */
const small = new Set('a an and as at but by for from in into nor of off on or over per the to up via vs with'.split(' '));

const capitalise = (word: string) => word.replace(/\p{L}/u, (letter) => letter.toUpperCase());

function titleCase(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const parts = line.toLowerCase().split(/(\s+)/);
      const words = parts.filter((part) => part.trim());
      let index = -1;
      return parts
        .map((part) => {
          if (!part.trim()) return part;
          index += 1;
          const edge = index === 0 || index === words.length - 1;
          return !edge && small.has(part) ? part : capitalise(part);
        })
        .join('');
    })
    .join('\n');
}

const sentenceCase = (text: string) =>
  text
    .toLowerCase()
    .replace(/(^|[.!?।]\s+|\n\s*)(["'“‘(]*)(\p{L})/gu, (_, before, quote, letter) => before + quote + letter.toUpperCase())
    .replace(/\bi\b(?=$|[\s'’,.!?;:])/g, 'I');

/** Splits "someName", "some_name" and "Some name" into words. */
function codeWords(text: string): string[] {
  return text
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

/** Code styles treat each line as one name. */
const eachLine = (text: string, build: (words: string[]) => string) =>
  text
    .split('\n')
    .map((line) => build(codeWords(line)))
    .join('\n');

export const caseStyles = {
  sentence: { label: 'Sentence case', convert: sentenceCase },
  lower: { label: 'lower case', convert: (text: string) => text.toLowerCase() },
  upper: { label: 'UPPER CASE', convert: (text: string) => text.toUpperCase() },
  title: { label: 'Title Case', convert: titleCase },
  capital: {
    label: 'Capitalize Each Word',
    convert: (text: string) => text.toLowerCase().replace(/\S+/gu, capitalise),
  },
  toggle: {
    label: 'tOGGLE cASE',
    convert: (text: string) =>
      [...text].map((char) => (char === char.toUpperCase() ? char.toLowerCase() : char.toUpperCase())).join(''),
  },
  camel: {
    label: 'camelCase',
    convert: (text: string) =>
      eachLine(text, (words) => words.map((word, index) => (index ? capitalise(word) : word)).join('')),
  },
  pascal: { label: 'PascalCase', convert: (text: string) => eachLine(text, (words) => words.map(capitalise).join('')) },
  snake: { label: 'snake_case', convert: (text: string) => eachLine(text, (words) => words.join('_')) },
  kebab: { label: 'kebab-case', convert: (text: string) => eachLine(text, (words) => words.join('-')) },
  constant: {
    label: 'CONSTANT_CASE',
    convert: (text: string) => eachLine(text, (words) => words.join('_').toUpperCase()),
  },
} as const;

export type CaseStyle = keyof typeof caseStyles;
