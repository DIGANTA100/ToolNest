import { Zip, ZipPassThrough } from 'fflate';

/**
 * Packs files into a ZIP. PDFs and pictures are already compressed, so they
 * are stored as they are, which is quick and keeps memory use low.
 */
export async function zipFiles(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  return new Promise((resolve, reject) => {
    const zip = new Zip((error, chunk, final) => {
      if (error) {
        reject(error);
        return;
      }
      parts.push(chunk as Uint8Array<ArrayBuffer>);
      if (final) resolve(new Blob(parts, { type: 'application/zip' }));
    });
    (async () => {
      for (const file of files) {
        const entry = new ZipPassThrough(file.name);
        zip.add(entry);
        entry.push(new Uint8Array(await file.blob.arrayBuffer()), true);
      }
      zip.end();
    })().catch(reject);
  });
}
