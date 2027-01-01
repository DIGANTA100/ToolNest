import { releaseCanvas, scaleImage, type Canvas, type Context } from '@/lib/image/canvas';
import { MODEL_SIZE } from '@/lib/image/cutout';
import { runInWorker, type Progress } from '@/workers/protocol';

const pixelsOf = (canvas: Canvas) => (canvas.getContext('2d') as Context).getImageData(0, 0, canvas.width, canvas.height).data;

/** Finds the main subject. Returns how solid each pixel of `picture` is, from 0 to 255. */
export async function findSubject(picture: Canvas, options: { signal: AbortSignal; progress: Progress }): Promise<Uint8Array> {
  // Clear parts of a PNG would otherwise look black to the model.
  const square = scaleImage(picture, MODEL_SIZE, MODEL_SIZE, '#ffffff');
  const payload = { small: pixelsOf(square), picture: pixelsOf(picture), width: picture.width, height: picture.height };
  releaseCanvas(square);
  const create = () => new Worker(new URL('../workers/cutout.worker.ts', import.meta.url), { type: 'module' });
  return runInWorker(create, 'findSubject', payload, { ...options, transfer: [payload.small.buffer, payload.picture.buffer] });
}
