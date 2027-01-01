import type { Worker as TesseractWorker } from 'tesseract.js';
import { UserError } from '@/lib/errors';

export type OcrLanguage = 'eng' | 'ben';

const BASE = '/vendor/tesseract';

/** Reads text in pictures. The program and the language files come from our own site. */
export async function createReader(languages: OcrLanguage[], signal: AbortSignal, onProgress: (share: number) => void) {
  const { createWorker, OEM } = await import('tesseract.js');
  let worker: TesseractWorker;
  try {
    const options = {
      workerPath: `${BASE}/worker.min.js`,
      corePath: BASE,
      langPath: BASE,
      // A worker from a blob address would not be allowed by our security rules.
      workerBlobURL: false,
      // The browser's normal cache is enough; nothing else is stored.
      cacheMethod: 'none',
      logger: ({ status, progress }) => {
        if (status === 'recognizing text') onProgress(progress);
      },
      errorHandler: () => {},
    } satisfies Parameters<typeof createWorker>[2];
    // The engine writes notes about its work to the console unless they go to a file.
    const config = { debug_file: '/dev/null' } as Parameters<typeof createWorker>[3];
    worker = await createWorker(languages, OEM.LSTM_ONLY, options, config);
  } catch {
    throw new UserError('The text recognition could not be loaded. Check your internet connection and try again.');
  }
  // Stopping the worker is the only way to cancel a page that is being read.
  signal.addEventListener('abort', () => void worker.terminate(), { once: true });

  return {
    async read(picture: HTMLCanvasElement): Promise<{ text: string; confidence: number }> {
      const stopped = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
      const { data } = await Promise.race([worker.recognize(picture, { rotateAuto: true }), stopped]);
      return { text: data.text.trim(), confidence: data.confidence };
    },
    close: () => void worker.terminate(),
  };
}
