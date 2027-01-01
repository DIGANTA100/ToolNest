import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import { releaseCanvas } from '@/lib/image/canvas';
import { find } from './dom';
import { pdfJob, readBytes } from './pdf-job';
import { drawPage, openPdf } from './pdf-view';

interface ViewerOptions {
  /** Called after a page is on the screen. */
  onShow?: (page: number, proxy: PDFPageProxy) => void | Promise<void>;
  /** PDF.js leaves out form fields, because real inputs are put on top. */
  forms?: boolean;
}

function paint(target: HTMLCanvasElement, source: HTMLCanvasElement) {
  target.width = source.width;
  target.height = source.height;
  target.getContext('2d')?.drawImage(source, 0, 0);
  releaseCanvas(source);
}

/** Shows one page at a time and lets the visitor turn the pages. */
export function createPageViewer(root: HTMLElement, { onShow, forms = false }: ViewerOptions = {}) {
  const viewer = find('[data-viewer]', root);
  const canvas = find<HTMLCanvasElement>('[data-canvas]', viewer);
  const pager = find('[data-pager]', viewer);
  const previous = find<HTMLButtonElement>('[data-previous]', viewer);
  const next = find<HTMLButtonElement>('[data-next]', viewer);
  let pdf: PDFDocumentProxy | null = null;
  let page = 1;
  let turn = 0;

  async function show(number: number) {
    if (!pdf) return;
    const mine = ++turn;
    page = Math.min(Math.max(1, number), pdf.numPages);
    previous.disabled = page === 1;
    next.disabled = page === pdf.numPages;
    find('[data-position]', viewer).textContent = `Page ${page} of ${pdf.numPages}`;
    const proxy = await pdf.getPage(page);
    const { width, height } = proxy.getViewport({ scale: 1 });
    const drawn = await drawPage(proxy, 1500 / Math.max(width, height), forms);
    if (mine !== turn) return;
    paint(canvas, drawn.canvas);
    await onShow?.(page, proxy);
  }

  function close() {
    turn += 1;
    void pdf?.loadingTask.destroy();
    pdf = null;
  }

  previous.addEventListener('click', () => void show(page - 1));
  next.addEventListener('click', () => void show(page + 1));

  return {
    layer: find('[data-layer]', viewer),
    sheet: find('[data-sheet]', viewer),
    async open(file: File): Promise<PDFDocumentProxy | null> {
      close();
      const mine = turn;
      const opened = await openPdf(await readBytes(file));
      if (mine !== turn) {
        void opened.loadingTask.destroy();
        return null;
      }
      pdf = opened;
      pager.hidden = pdf.numPages < 2;
      await show(1);
      return pdf;
    },
    show,
    close,
    get page() {
      return page;
    },
    get total() {
      return pdf?.numPages ?? 0;
    },
  };
}

/**
 * Shows what a job will do to one page. The page is cut out of the file once,
 * and the real job then runs on it, so the preview can't differ from the result.
 */
export function createJobPreview(canvas: HTMLCanvasElement) {
  let source: { file: File; page: number; bytes: Promise<Uint8Array> } | null = null;
  let turn = 0;
  let waiting = 0;

  const cut = async (file: File, page: number) => {
    const bytes = await readBytes(file);
    const [single] = await pdfJob<Uint8Array[]>('split', { bytes, groups: [[page]] }, { transfer: [bytes] });
    return single;
  };

  async function draw(file: File, page: number, run: (bytes: Uint8Array) => Promise<Uint8Array>, mine: number) {
    if (source?.file !== file || source.page !== page) source = { file, page, bytes: cut(file, page) };
    const output = await run((await source.bytes).slice());
    if (mine !== turn) return;
    const pdf = await openPdf(output);
    try {
      const proxy = await pdf.getPage(1);
      const { width, height } = proxy.getViewport({ scale: 1 });
      const drawn = await drawPage(proxy, 1000 / Math.max(width, height));
      if (mine === turn) paint(canvas, drawn.canvas);
    } finally {
      void pdf.loadingTask.destroy();
    }
  }

  return {
    update(file: File, page: number, run: (bytes: Uint8Array) => Promise<Uint8Array>) {
      const mine = ++turn;
      clearTimeout(waiting);
      waiting = window.setTimeout(() => {
        // A wrong choice is explained when the button is pressed.
        draw(file, page, run, mine).catch(() => undefined);
      }, 200);
    },
    close() {
      turn += 1;
      clearTimeout(waiting);
      source = null;
    },
  };
}
