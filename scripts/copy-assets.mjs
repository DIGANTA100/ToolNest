// Copies the PDF.js data files that are fetched at runtime (character maps,
// standard fonts, image decoders) into public/ so they are served from our
// own origin.
import { cp, mkdir, rm } from 'node:fs/promises';

const source = 'node_modules/pdfjs-dist';
const target = 'public/vendor/pdfjs';

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  await cp(`${source}/${folder}`, `${target}/${folder}`, { recursive: true });
}
