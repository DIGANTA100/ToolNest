import { runInWorker, type Progress } from '@/workers/protocol';
import { el } from './dom';

export const createDataWorker = () => new Worker(new URL('../workers/data.worker.ts', import.meta.url), { type: 'module' });

/** Runs one job on a table in a worker so the page never freezes. */
export function dataJob<T>(name: string, payload: unknown, options: { signal?: AbortSignal; progress?: Progress } = {}): Promise<T> {
  return runInWorker<T>(createDataWorker, name, payload, {
    signal: options.signal ?? new AbortController().signal,
    progress: options.progress ?? (() => {}),
  });
}

/** Cells can hold whole articles. Only the beginning is shown. */
export const shorten = (text: string, length = 200) => (text.length > length ? `${text.slice(0, length)}…` : text);

export function fillTable(table: HTMLTableElement, rows: string[][], columns: number): void {
  const shown = Math.min(columns, 30);
  table.replaceChildren(
    el('tbody', {}, ...rows.map((row) => el('tr', {}, ...Array.from({ length: shown }, (_, index) => el('td', {}, shorten(row[index] ?? '', 80)))))),
  );
}
