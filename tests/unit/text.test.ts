import { describe, expect, it } from 'vitest';
import { countText, formatDuration, getWords, topWords } from '@/lib/text/count';

describe('countText', () => {
  it('returns zeros for empty text', () => {
    expect(countText('')).toMatchObject({ words: 0, characters: 0, sentences: 0, paragraphs: 0 });
    expect(countText('  \n ').words).toBe(0);
  });

  it('counts English', () => {
    expect(countText('Hello, world! It costs 3.14 dollars.\nA well-known fact.')).toMatchObject({
      words: 9,
      sentences: 3,
      paragraphs: 2,
    });
  });

  it('counts Bangla words with joined letters and vowel signs', () => {
    expect(getWords('ক্ষুদ্র ঋণ প্রকল্প।')).toEqual(['ক্ষুদ্র', 'ঋণ', 'প্রকল্প।']);
    expect(countText('আমি ভাত খাই। তুমি কী খাও?')).toMatchObject({ words: 6, sentences: 2 });
  });

  it('separates characters from visible letters', () => {
    expect(countText('ক্ষি')).toMatchObject({ characters: 4, visibleLetters: 1 });
    expect(countText('a b')).toMatchObject({ characters: 3, charactersNoSpaces: 2 });
    expect(countText('👨‍👩‍👧').visibleLetters).toBe(1);
  });

  it('counts languages that are written without spaces', () => {
    expect(countText('我喜欢学习').words).toBeGreaterThan(1);
  });

  it('ignores loose punctuation', () => {
    expect(countText('one - two & three').words).toBe(3);
  });
});

describe('topWords', () => {
  it('skips common words and single uses', () => {
    expect(topWords('The river and the river bank by a river. Bank!')).toEqual([
      { word: 'river', count: 3 },
      { word: 'bank', count: 2 },
    ]);
  });
});

it('formats durations', () => {
  expect(formatDuration(42)).toBe('42 sec');
  expect(formatDuration(125)).toBe('2 min 5 sec');
  expect(formatDuration(3720)).toBe('1 hr 2 min');
});
