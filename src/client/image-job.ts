import type { ImageJobs } from '@/lib/image/jobs';
import type { OutputType } from '@/lib/image/canvas';
import { runInWorker, type Progress } from '@/workers/protocol';
import type { FileItem, OutputFile } from './file-tool';

/** Older Safari versions have no canvas in workers. */
export function workerCanDraw(): boolean {
  try {
    return typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(1, 1).getContext('2d') !== null;
  } catch {
    return false;
  }
}

export async function imageJob<K extends keyof ImageJobs>(
  name: K,
  payload: Parameters<ImageJobs[K]>[0],
  signal: AbortSignal,
): Promise<Awaited<ReturnType<ImageJobs[K]>>> {
  if (workerCanDraw()) {
    const create = () => new Worker(new URL('../workers/image.worker.ts', import.meta.url), { type: 'module' });
    return runInWorker<any>(create, name, payload, { signal, progress: () => {} });
  }
  const { imageJobs } = await import('@/lib/image/jobs');
  return (imageJobs[name] as (input: unknown) => Promise<any>)(payload);
}

/** Handles pictures one after another, which keeps memory use low on phones. */
export async function forEachImage(
  items: FileItem[],
  { signal, progress }: { signal: AbortSignal; progress: Progress },
  work: (item: FileItem) => Promise<OutputFile>,
): Promise<OutputFile[]> {
  const results: OutputFile[] = [];
  for (const [index, item] of items.entries()) {
    signal.throwIfAborted();
    progress(index / items.length, `Working on picture ${index + 1} of ${items.length}`);
    results.push(await work(item));
  }
  return results;
}

let webp: boolean | undefined;

/** Safari can open WebP pictures but may not be able to save them. */
export function canSaveWebp(): boolean {
  if (webp === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    webp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  }
  return webp;
}

/** Turns off WebP choices that would fail in this browser. */
export function limitFormats(root: ParentNode): void {
  if (canSaveWebp()) return;
  for (const input of root.querySelectorAll<HTMLInputElement>('input[value="image/webp"]')) {
    input.disabled = true;
    const label = input.nextElementSibling?.querySelector('small');
    if (label) label.textContent = 'Not supported by this browser';
  }
}

export const typeOf = (item: FileItem): OutputType =>
  item.kind === 'png' ? 'image/png' : item.kind === 'webp' ? 'image/webp' : 'image/jpeg';
