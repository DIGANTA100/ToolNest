import type { OutputType } from './canvas';
import { compressImage, type CompressOptions } from './compress';
import { convertImage, type ConvertOptions } from './convert';
import { resizeImage, type ResizeRequest } from './resize';

/** Every picture job by name, shared by the worker and the page fallback. */
export const imageJobs = {
  compress: (payload: { file: Blob; options: CompressOptions }) => compressImage(payload.file, payload.options),
  convert: (payload: { file: Blob; options: ConvertOptions }) => convertImage(payload.file, payload.options),
  resize: (payload: { file: Blob; request: ResizeRequest; type: OutputType }) =>
    resizeImage(payload.file, payload.request, payload.type),
};

export type ImageJobs = typeof imageJobs;
