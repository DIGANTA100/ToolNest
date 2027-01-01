import { explain, UserError } from '@/lib/errors';

export type Progress = (fraction: number, label?: string) => void;

export type WorkerReply =
  | { type: 'progress'; fraction: number; label?: string }
  | { type: 'done'; result: unknown }
  | { type: 'error'; message: string };

type Handler = (payload: any, progress: Progress) => Promise<unknown>;

/** Called inside a worker: answers one request by running the named handler. */
export function serve(handlers: Record<string, Handler>): void {
  const scope = self as unknown as {
    onmessage: (event: MessageEvent) => void;
    postMessage: (message: WorkerReply, transfer?: Transferable[]) => void;
  };
  scope.onmessage = async ({ data }) => {
    try {
      const result = await handlers[data.name](data.payload, (fraction, label) =>
        scope.postMessage({ type: 'progress', fraction, label }),
      );
      const items = Array.isArray(result) ? result : [result];
      const transfer = items.filter((item) => item instanceof Uint8Array).map((item) => item.buffer);
      scope.postMessage({ type: 'done', result }, transfer);
    } catch (error) {
      scope.postMessage({ type: 'error', message: explain(error) });
    }
  };
}

/** Called on the page: runs one job in a fresh worker and always closes it. */
export function runInWorker<T>(
  create: () => Worker,
  name: string,
  payload: unknown,
  options: { signal: AbortSignal; progress: Progress; transfer?: Transferable[] },
): Promise<T> {
  const worker = create();
  return new Promise<T>((resolve, reject) => {
    options.signal.throwIfAborted();
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (data.type === 'progress') options.progress(data.fraction, data.label);
      if (data.type === 'done') resolve(data.result as T);
      if (data.type === 'error') reject(new UserError(data.message));
    };
    worker.onerror = (event) => {
      event.preventDefault();
      reject(new UserError(explain(new Error(event.message))));
    };
    worker.postMessage({ name, payload }, options.transfer ?? []);
  }).finally(() => worker.terminate());
}

/** A worker that stays open and answers requests one after another. */
export function openWorker(create: () => Worker) {
  const worker = create();
  let last: Promise<unknown> = Promise.resolve();
  return {
    call<T>(name: string, payload: unknown, transfer: Transferable[] = []): Promise<T> {
      const next = last.then(
        () =>
          new Promise<T>((resolve, reject) => {
            worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
              if (data.type === 'done') resolve(data.result as T);
              if (data.type === 'error') reject(new UserError(data.message));
            };
            worker.onerror = (event) => {
              event.preventDefault();
              reject(new UserError(explain(new Error(event.message))));
            };
            worker.postMessage({ name, payload }, transfer);
          }),
      );
      last = next.catch(() => undefined);
      return next;
    },
    close: () => worker.terminate(),
  };
}
