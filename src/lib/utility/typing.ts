export type TypingLanguage = 'en' | 'bn';

export const passages: Record<TypingLanguage, string[]> = {
  en: [
    'The ferry left the city just before sunrise. A few people stood at the rail and watched the lights grow small behind them. On the lower deck a man sold tea from a steel kettle, and the smell of ginger drifted up the stairs. By the time the sun was above the trees, everyone had found a place to sit, and strangers were sharing biscuits as if they had known each other for years.',
    'My grandfather kept a notebook in which he wrote the weather every single day. He noted the first mango flowers, the day the river reached the third step, and the evening when the frogs began to sing. When I read it now, I can almost hear the rain he wrote about. It taught me that small things are worth writing down, because nobody else will remember them for you.',
    'A good repair starts with looking, not with tools. Before you open anything, watch how it fails and listen to the sound it makes. Take a photo of every step, so that you can put the parts back in the same order. Work slowly, keep the screws in a cup, and stop when you are tired. Most things that are thrown away need only a clean contact or a new wire.',
    'The school library had one window, and the best chair stood right below it. Whoever came first could read there until the bell rang. I found maps of countries I could not pronounce, a book about bees, and a story with the last page missing. For weeks I made up my own endings. I still think that some of them were better than the real one.',
  ],
  bn: [
    'সকালের প্রথম আলো নদীর জলে পড়তেই ঘাটে মানুষের ভিড় বাড়তে থাকে। কেউ মাছ কিনতে এসেছে, কেউ ওপারে যাবে। এক কোণে বসে এক বৃদ্ধ মাঝি নৌকার ছেঁড়া পাল সেলাই করছেন। তাঁর পাশে ছোট একটি ছেলে চুপ করে বসে দেখছে। বাতাসে ভেজা মাটির গন্ধ, দূরে একটি লঞ্চের ভেঁপু শোনা যায়। দিন শুরু হয় ধীরে ধীরে।',
    'আমাদের গ্রামের স্কুলের সামনে একটি বড় বটগাছ আছে। গরমের দিনে সেই গাছের ছায়ায় বসে আমরা অঙ্ক করতাম। শিক্ষক বলতেন, ভুল করতে ভয় পেয়ো না, ভুল থেকেই শেখা যায়। আজ শহরে বসে কাজ করতে করতে সেই কথা মনে পড়ে। মনে হয়, গাছটি এখনও দাঁড়িয়ে আছে, আর নতুন ছেলেমেয়েরা তার নিচে বসে গল্প করছে।',
    'বৃষ্টি নামলে মা রান্নাঘরের জানালা খুলে দিতেন। টিনের চালে বৃষ্টির শব্দ শুনতে শুনতে আমরা খিচুড়ি খেতাম। বিদ্যুৎ চলে গেলে হারিকেন জ্বলত, আর দাদি পুরনো দিনের গল্প বলতেন। কোনো গল্পই পুরো শেষ হতো না, কারণ আমরা তার আগেই ঘুমিয়ে পড়তাম। সেই অসমাপ্ত গল্পগুলো আজও আমার সবচেয়ে প্রিয়।',
  ],
};

const letters = (text: string) => [...text.normalize('NFC')].length;

export interface TypingScore {
  /** Correct characters per minute, divided by five. */
  speed: number;
  /** Share of typed characters that belong to correct words, from 0 to 100. */
  accuracy: number;
  correctWords: number;
  wrongWords: number;
}

/**
 * Compares word by word. Single letters would be unfair for Bangla, where
 * a letter changes its shape while the next one is being typed.
 */
export function scoreTyping(target: string, typed: string, seconds: number): TypingScore {
  const wanted = target.normalize('NFC').split(/\s+/);
  const words = typed.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  const unfinished = !/\s$/.test(typed);
  let correct = 0;
  let total = 0;
  let correctWords = 0;
  let wrongWords = 0;
  words.forEach((word, index) => {
    const last = index === words.length - 1;
    const goal = wanted[index] ?? '';
    // The word that was being typed when time ran out counts as far as it is right.
    const right = last && unfinished ? goal.startsWith(word) : word === goal;
    const size = letters(word) + (last && unfinished ? 0 : 1);
    total += size;
    if (right) {
      correct += size;
      correctWords += 1;
    } else wrongWords += 1;
  });
  return {
    speed: seconds > 0 ? (correct / 5) * (60 / seconds) : 0,
    accuracy: total === 0 ? 0 : (correct / total) * 100,
    correctWords,
    wrongWords,
  };
}
