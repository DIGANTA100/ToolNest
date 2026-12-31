export interface TextStats {
  words: number;
  /** Code points, the way most forms and social networks count. */
  characters: number;
  charactersNoSpaces: number;
  /** Letters as a reader sees them. "ক্ষি" is one letter but four characters. */
  visibleLetters: number;
  sentences: number;
  paragraphs: number;
  readingSeconds: number;
  speakingSeconds: number;
}

const READING_WPM = 220;
const SPEAKING_WPM = 130;

/** Scripts that are written without spaces between words. */
const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/**
 * Splits text into words. Vowel signs and joiners belong to the word around
 * them, so Bangla words such as "ক্ষুদ্র" are never cut into pieces.
 */
export function getWords(text: string): string[] {
  const chunks = text.split(/[\s​]+|[—–]|\.{2,}/u).filter((chunk) => /[\p{L}\p{N}]/u.test(chunk));
  return chunks.flatMap((chunk) => {
    if (!unspaced.test(chunk) || typeof Intl.Segmenter === 'undefined') return [chunk];
    return [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(chunk)]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment);
  });
}

function countVisible(text: string): number {
  const compact = text.replace(/\s/gu, '');
  if (typeof Intl.Segmenter === 'undefined') return [...compact.replace(/\p{M}/gu, '')].length;
  let count = 0;
  for (const _ of new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(compact)) count += 1;
  return count;
}

export function countText(text: string): TextStats {
  const words = getWords(text).length;
  const characters = [...text].length;
  // A sentence ends with . ! ? or the Bangla danda, but "3.14" is not an end.
  const sentences = text
    .split(/[.!?…।॥。！？]+(?=\s|$|["'”’)\]])|[।॥。！？]+|\n+/u)
    .filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
  return {
    words,
    characters,
    charactersNoSpaces: [...text.replace(/\s/gu, '')].length,
    visibleLetters: countVisible(text),
    sentences,
    paragraphs: text.split(/\n+/).filter((part) => part.trim()).length,
    readingSeconds: Math.round((words / READING_WPM) * 60),
    speakingSeconds: Math.round((words / SPEAKING_WPM) * 60),
  };
}

const common = new Set(
  (
    'a an and are as at be been but by for from had has have he her his i if in into is it its me my no not of on or our ' +
    'she so that the their them there they this to was we were what when which who will with would you your ' +
    'এ এই ও এবং আর কি কী কে যে সে তা না নয় হয় হয়ে করে করা থেকে জন্য সঙ্গে একটি একটা আমি তুমি আপনি তার তাদের আমার এর যা'
  ).split(' '),
);

/** The most used words, leaving out very common ones. */
export function topWords(text: string, limit = 8): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const raw of getWords(text.toLowerCase())) {
    const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');
    if (word.length < 2 || common.has(word) || /^\p{N}+$/u.test(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${seconds % 60} sec`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}
