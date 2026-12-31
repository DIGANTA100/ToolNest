import type { Tool } from '@/data/tools';

const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

function scoreWord(word: string, tool: Tool): number {
  const name = normalise(tool.name).split(' ');
  const keywords = tool.keywords.flatMap((keyword) => normalise(keyword).split(' '));
  if (name.includes(word)) return 12;
  if (name.some((part) => part.startsWith(word))) return 9;
  if (keywords.includes(word)) return 7;
  if (keywords.some((part) => part.startsWith(word))) return 5;
  if (word.length > 2 && normalise(tool.description).includes(word)) return 2;
  return 0;
}

/** Words that carry no meaning in a search such as "how to merge a pdf". */
const fillers = new Set(
  'a an the to how my for of in and tool online free'.split(' '),
);

export function searchTools(query: string, tools: Tool[], limit = 8): Tool[] {
  const phrase = normalise(query);
  if (!phrase) return [];
  const all = phrase.split(' ');
  const useful = all.filter((word) => !fillers.has(word));
  const words = useful.length > 0 ? useful : all;

  return tools
    .map((tool) => {
      const scores = words.map((word) => scoreWord(word, tool));
      if (scores.includes(0)) return { tool, score: 0 };
      const exact = [tool.name, ...tool.keywords].map(normalise).includes(words.join(' '));
      return { tool, score: scores.reduce((sum, value) => sum + value, exact ? 20 : 0) };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .slice(0, limit)
    .map((entry) => entry.tool);
}
