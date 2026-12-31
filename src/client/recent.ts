const KEY = 'toolnest:recent';
const LIMIT = 6;

/** Recently opened tools. The list is kept on the visitor's device only. */
export function getRecent(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecent(id: string): void {
  try {
    const next = [id, ...getRecent().filter((item) => item !== id)].slice(0, LIMIT);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Storage is blocked or full. The list is a convenience, so carry on. */
  }
}
