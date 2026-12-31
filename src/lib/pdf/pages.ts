import { degrees, PDFPage, type PDFDocument } from '@cantoo/pdf-lib';
import type { Progress } from '@/workers/protocol';
import { loadPdf, newPdf } from './document';

export interface PagePlan {
  /** Page number in the source file, starting at 1. */
  page: number;
  /** Extra clockwise rotation in degrees. */
  rotate?: number;
}

const turn = (page: PDFPage, angle: number) =>
  page.setRotation(degrees((((page.getRotation().angle + angle) % 360) + 360) % 360));

/** Builds a new PDF from pages of `source`, in any order and with repeats. */
async function assemble(source: PDFDocument, plan: PagePlan[]): Promise<Uint8Array> {
  const output = await newPdf();
  const unique = [...new Set(plan.map((item) => item.page))];
  const copies = await output.copyPages(source, unique.map((page) => page - 1));
  const byNumber = new Map(unique.map((page, index) => [page, copies[index]]));
  const used = new Set<number>();
  // Repeated pages share fonts and pictures with the first copy, so a
  // duplicate adds almost nothing to the size of the file. They are cloned
  // before any page is changed.
  const pages = plan.map(({ page }) => {
    const original = byNumber.get(page)!;
    if (!used.has(page)) {
      used.add(page);
      return original;
    }
    const node = original.node.clone(output.context);
    return PDFPage.of(node, output.context.register(node), output);
  });
  pages.forEach((page, index) => {
    if (plan[index].rotate) turn(page, plan[index].rotate);
    output.addPage(page);
  });
  return output.save();
}

export async function organizePdf(bytes: Uint8Array, plan: PagePlan[]): Promise<Uint8Array> {
  return assemble(await loadPdf(bytes), plan);
}

/** Makes one PDF for each group of page numbers. */
export async function splitPdf(
  bytes: Uint8Array,
  groups: number[][],
  progress: Progress = () => {},
): Promise<Uint8Array[]> {
  const source = await loadPdf(bytes);
  const outputs: Uint8Array[] = [];
  for (const [index, group] of groups.entries()) {
    progress(index / groups.length, `Making file ${index + 1} of ${groups.length}`);
    outputs.push(await assemble(source, group.map((page) => ({ page }))));
  }
  return outputs;
}

/** Turns the given pages clockwise, on top of any rotation they already have. */
export async function rotatePdf(bytes: Uint8Array, turns: PagePlan[]): Promise<Uint8Array> {
  const document = await loadPdf(bytes);
  for (const { page, rotate = 0 } of turns) if (rotate) turn(document.getPage(page - 1), rotate);
  return document.save();
}
