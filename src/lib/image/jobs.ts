import { compressImage } from './compress';

/** Every picture job by name, shared by the worker and the page fallback. */
export const imageJobs = {
  compress: (payload: { file: Blob; options: Parameters<typeof compressImage>[1] }) =>
    compressImage(payload.file, payload.options),
};

export type ImageJobs = typeof imageJobs;
