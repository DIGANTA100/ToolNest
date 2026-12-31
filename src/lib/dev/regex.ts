export interface RegexMatch {
  index: number;
  text: string;
  groups: { name: string; value: string | null }[];
}

export interface RegexResult {
  matches: RegexMatch[];
  /** True when there were more matches than are listed. */
  cut: boolean;
  replaced: string | null;
}

export const MAX_MATCHES = 1000;

/** Without the g flag only the first match counts, as in JavaScript itself. */
export function runRegex(pattern: string, flags: string, text: string, replacement: string | null): RegexResult {
  const regex = new RegExp(pattern, flags);
  const search = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`);
  const matches: RegexMatch[] = [];
  let cut = false;
  for (const found of text.matchAll(search)) {
    if (matches.length === MAX_MATCHES) {
      cut = true;
      break;
    }
    const names = Object.entries(found.groups ?? {});
    const groups = found.slice(1).map((value, index) => ({ name: String(index + 1), value: value ?? null }));
    for (const [name, value] of names) groups.push({ name, value: value ?? null });
    matches.push({ index: found.index, text: found[0], groups });
    if (!flags.includes('g')) break;
  }
  return { matches, cut, replaced: replacement === null ? null : text.replace(regex, replacement) };
}
