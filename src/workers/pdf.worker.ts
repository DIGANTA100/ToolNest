import { compressPdf, pagesFromJpegs } from '@/lib/pdf/compress';
import { imagesToPdf } from '@/lib/pdf/from-images';
import { countPages, mergePdfs } from '@/lib/pdf/merge';
import { fillForm } from '@/lib/pdf/form';
import { organizePdf, rotatePdf, splitPdf } from '@/lib/pdf/pages';
import { photoSheet } from '@/lib/pdf/photo-sheet';
import { lockState, protectPdf, unlockPdf } from '@/lib/pdf/security';
import { addPageNumbers, addWatermark, placePictures } from '@/lib/pdf/stamp';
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
  pageNumbers: (payload) => addPageNumbers(payload.bytes, payload.options),
  watermark: (payload, progress) => addWatermark(payload.bytes, payload.options, progress),
  placePictures: (payload) => placePictures(payload.bytes, payload.pictures, payload.placements),
  protect: (payload) => protectPdf(payload.bytes, payload.password),
  lockState: (payload) => lockState(payload.bytes),
  unlock: (payload) => unlockPdf(payload.bytes, payload.password),
  fillForm: (payload) => fillForm(payload.bytes, payload.options),
  photoSheet: (payload) => photoSheet(payload.jpeg, payload.photo, payload.layout),
});
