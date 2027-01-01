import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import engineUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { UserError } from '@/lib/errors';
import { MODEL_SIZE, refineMask, toModelInput } from '@/lib/image/cutout';
import modelUrl from '@/models/u2netp.onnx?url';
import { serve, type Progress } from './protocol';

/** Size of both files after unpacking, for the progress bar. */
const TOTAL = 19_400_000;

async function load(urls: string[], progress: Progress): Promise<ArrayBuffer[]> {
  let received = 0;
  const loadOne = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`Status ${response.status}`);
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      chunks.push(part.value);
      received += part.value.length;
      progress(0.8 * Math.min(1, received / TOTAL), 'Loading the program');
    }
    return new Blob(chunks).arrayBuffer();
  };
  try {
    return await Promise.all(urls.map(loadOne));
  } catch {
    throw new UserError('The program could not be loaded. Check your internet connection and try again.');
  }
}

interface Request {
  /** The whole picture, squeezed into the square of the model. */
  small: Uint8ClampedArray;
  /** The picture in the size that the mask should have. */
  picture: Uint8ClampedArray;
  width: number;
  height: number;
}

serve({
  async findSubject({ small, picture, width, height }: Request, progress) {
    const [engine, model] = await load([engineUrl, modelUrl], progress);
    progress(0.8, 'Looking for the subject');
    env.wasm.wasmBinary = engine;
    // Several threads would need special headers for the whole site.
    env.wasm.numThreads = 1;
    const session = await InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] });
    const input = new Tensor('float32', toModelInput(small), [1, 3, MODEL_SIZE, MODEL_SIZE]);
    // The first output is the finished one; the others are steps on the way.
    const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
    progress(0.95, 'Following the edges');
    const mask = output.data as Float32Array;
    if (mask.reduce((a, b) => Math.max(a, b), 0) < 0.5) {
      throw new UserError('No clear subject was found. Use a picture where the subject stands out from the background.');
    }
    return refineMask(mask, MODEL_SIZE, picture, width, height);
  },
});
