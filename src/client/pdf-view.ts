import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { messages, UserError } from '@/lib/errors';
import { checkCanvas, encodeCanvas, type OutputType } from '@/lib/image/canvas';

/** Older phones fail on canvases larger than about 16 million pixels. */
const MAX_PIXELS = 16_000_000;

/** Opens a PDF for drawing. PDF.js is downloaded on the first call. */
export async function openPdf(data: Uint8Array): Promise<PDFDocumentProxy> {
  // The legacy build also runs on phones with an older browser.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const base = '/vendor/pdfjs/';
  try {
    return await pdfjs.getDocument({
      data,
      cMapUrl: `${base}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${base}standard_fonts/`,
      wasmUrl: `${base}wasm/`,
      iccUrl: `${base}iccs/`,
      verbosity: 0,
    }).promise;
  } catch (error) {
    const locked = error instanceof Error && error.name === 'PasswordException';
    throw new UserError(locked ? messages.encrypted : messages.damagedPdf);
  }
}

export interface DrawnPage {
  canvas: HTMLCanvasElement;
  /** Page size in PDF points, after rotation. */
  width: number;
  height: number;
  /** True when the page had to be drawn smaller than asked. */
  reduced: boolean;
}

/** Draws a page at `scale`, where 1 means 72 pixels to an inch. `forms` leaves out form fields. */
export async function drawPage(page: PDFPageProxy, scale: number, forms = false): Promise<DrawnPage> {
  const { width, height } = page.getViewport({ scale: 1 });
  const safeScale = Math.min(scale, Math.sqrt(MAX_PIXELS / (width * height)));
  const viewport = page.getViewport({ scale: safeScale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext('2d');
  if (!context) throw new UserError(messages.memory);
  checkCanvas(context);
  await page.render({ canvas, viewport, background: '#ffffff', annotationMode: forms ? 2 : 1 }).promise;
  page.cleanup();
  return { canvas, width, height, reduced: safeScale < scale * 0.99 };
}

export async function canvasToBlob(canvas: HTMLCanvasElement, type: OutputType, quality?: number): Promise<Blob> {
  const blob = await encodeCanvas(canvas, type, quality);
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

/**
 * Draws page previews one at a time, and only for pages that come into view,
 * so a file with hundreds of pages opens quickly.
 */
export function lazyThumbnails(pdf: PDFDocumentProxy, onDraw: (page: number, canvas: HTMLCanvasElement) => void) {
  const pages = new Map<Element, number>();
  const queue: number[] = [];
  const done = new Set<number>();
  let busy = false;
  let closed = false;

  const work = async () => {
    if (busy) return;
    busy = true;
    while (queue.length > 0 && !closed) {
      const number = queue.shift()!;
      try {
        const page = await pdf.getPage(number);
        const { width, height } = page.getViewport({ scale: 1 });
        const { canvas } = await drawPage(page, 260 / Math.max(width, height));
        if (!closed) onDraw(number, canvas);
      } catch {
        /* The page keeps its number and stays usable without a preview. */
      }
    }
    busy = false;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const number = pages.get(entry.target);
        if (!entry.isIntersecting || number === undefined || done.has(number)) continue;
        done.add(number);
        queue.push(number);
      }
      void work();
    },
    { rootMargin: '300px' },
  );

  return {
    watch(element: Element, page: number) {
      pages.set(element, page);
      observer.observe(element);
    },
    close() {
      closed = true;
      observer.disconnect();
      void pdf.loadingTask.destroy();
    },
  };
}
