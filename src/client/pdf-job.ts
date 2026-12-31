import { plural } from '@/lib/format';
import { runInWorker, type Progress } from '@/workers/protocol';
import type { FileItem } from './file-tool';

const createWorker = () => new Worker(new URL('../workers/pdf.worker.ts', import.meta.url), { type: 'module' });

interface JobOptions {
  signal?: AbortSignal;
  progress?: Progress;
  transfer?: Uint8Array[];
}

/** Runs one PDF job in a worker so the page never freezes. */
export function pdfJob<T>(name: string, payload: unknown, options: JobOptions = {}): Promise<T> {
  return runInWorker<T>(createWorker, name, payload, {
    signal: options.signal ?? new AbortController().signal,
    progress: options.progress ?? (() => {}),
    transfer: options.transfer?.map((bytes) => bytes.buffer as ArrayBuffer),
  });
}

export const readBytes = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

export const pdfBlob = (bytes: Uint8Array) =>
  new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });

const pageCounts = new WeakMap<FileItem, number>();

/** Page count found when the file was added. */
export const pageCountOf = (item: FileItem) => pageCounts.get(item) ?? 0;

/** `inspect` step for PDF tools: checks that the file opens and counts pages. */
export async function inspectPdf(item: FileItem): Promise<string> {
  const bytes = await readBytes(item.file);
  const count = await pdfJob<number>('countPages', { bytes }, { transfer: [bytes] });
  pageCounts.set(item, count);
  return plural(count, 'page');
}
