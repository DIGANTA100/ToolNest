import { compressPdf, pagesFromJpegs } from '@/lib/pdf/compress';
import { imagesToPdf } from '@/lib/pdf/from-images';
import { countPages, mergePdfs } from '@/lib/pdf/merge';
import { organizePdf, rotatePdf, splitPdf } from '@/lib/pdf/pages';
import { serve } from './protocol';

serve({
  countPages: (payload) => countPages(payload.bytes),
  merge: (payload, progress) => mergePdfs(payload.files, progress),
  split: (payload, progress) => splitPdf(payload.bytes, payload.groups, progress),
  rotate: (payload) => rotatePdf(payload.bytes, payload.plan),
  organize: (payload) => organizePdf(payload.bytes, payload.plan),
  fromImages: (payload, progress) => imagesToPdf(payload.pictures, payload.layout, progress),
  compress: (payload, progress) => compressPdf(payload.bytes, payload.options, progress),
  fromJpegs: (payload) => pagesFromJpegs(payload.pages),
});
