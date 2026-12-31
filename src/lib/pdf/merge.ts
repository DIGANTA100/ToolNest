import type { Progress } from '@/workers/protocol';
import { UserError } from '@/lib/errors';
import { loadPdf, newPdf } from './document';

export interface NamedFile {
  name: string;
  bytes: Uint8Array;
}

export async function countPages(bytes: Uint8Array): Promise<number> {
  return (await loadPdf(bytes)).getPageCount();
}

/** Joins PDFs in the given order. */
export async function mergePdfs(files: NamedFile[], progress: Progress = () => {}): Promise<Uint8Array> {
  const output = await newPdf();
  for (const [index, file] of files.entries()) {
    progress(index / (files.length + 1), `Adding file ${index + 1} of ${files.length}`);
    try {
      const source = await loadPdf(file.bytes);
      const pages = await output.copyPages(source, source.getPageIndices());
      pages.forEach((page) => output.addPage(page));
    } catch (error) {
      if (error instanceof UserError) throw new UserError(`“${file.name}”: ${error.message}`);
      throw error;
    }
  }
  progress(files.length / (files.length + 1), 'Saving the new PDF');
  return output.save();
}
