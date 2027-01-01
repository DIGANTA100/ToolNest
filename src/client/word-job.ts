import { runInWorker } from '@/workers/protocol';

export interface WordContent {
  /** Raw HTML. It has to go through cleanHtml before it is shown. */
  html: string;
  /** Number of pictures in a format that browsers can't show. */
  skipped: number;
}

/** Reads a .docx file in a worker. */
export function readWord(file: Blob): Promise<WordContent> {
  const create = () => new Worker(new URL('../workers/word.worker.ts', import.meta.url), { type: 'module' });
  return runInWorker<WordContent>(create, 'read', { file }, { signal: new AbortController().signal, progress: () => {} });
}
