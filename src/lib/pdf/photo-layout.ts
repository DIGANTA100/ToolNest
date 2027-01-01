/** Paper sizes in millimetres, upright. */
export const papers = {
  '4x6': [101.6, 152.4],
  '5x7': [127, 177.8],
  a4: [210, 297],
  letter: [215.9, 279.4],
} as const;
export type Paper = keyof typeof papers;

export interface SheetLayout {
  /** Millimetres. */
  page: [number, number];
  /** Top left corner of every photo, from the top left of the page. */
  places: [number, number][];
}

/** Puts as many photos as possible on the paper, with room for cutting between them. */
export function layoutSheet(paper: Paper, photo: [number, number], count = Infinity, gap = 2, margin = 3): SheetLayout {
  const [short, long] = papers[paper];
  const fit = (space: number, size: number) => Math.max(0, Math.floor((space - 2 * margin + gap) / (size + gap) + 1e-9));
  const plans = [
    [short, long],
    [long, short],
  ].map(([width, height]) => ({ width, height, columns: fit(width, photo[0]), rows: fit(height, photo[1]) }));
  const best = plans[1].columns * plans[1].rows > plans[0].columns * plans[0].rows ? plans[1] : plans[0];
  const total = Math.min(count, best.columns * best.rows);
  const rows = Math.ceil(total / Math.max(1, best.columns));
  const columns = Math.min(total, best.columns);
  const left = (best.width - columns * photo[0] - (columns - 1) * gap) / 2;
  const top = total < best.columns * best.rows ? margin : (best.height - rows * photo[1] - (rows - 1) * gap) / 2;
  const places = Array.from({ length: total }, (_, index): [number, number] => [
    left + (index % best.columns) * (photo[0] + gap),
    top + Math.floor(index / best.columns) * (photo[1] + gap),
  ]);
  return { page: [best.width, best.height], places };
}
