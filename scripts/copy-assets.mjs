// Copies large files that are fetched only when a tool needs them into
// public/vendor, so they are served from our own origin.
import { cp, mkdir, rm } from 'node:fs/promises';

const modules = 'node_modules';
const vendor = 'public/vendor';

await rm(vendor, { recursive: true, force: true });

// PDF.js: character maps, standard fonts, image decoders and colour profiles.
for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  await cp(`${modules}/pdfjs-dist/${folder}`, `${vendor}/pdfjs/${folder}`, { recursive: true });
}

// Tesseract: the browser picks one of the three programs for its processor.
const tesseract = `${vendor}/tesseract`;
await mkdir(tesseract, { recursive: true });
await cp(`${modules}/tesseract.js/dist/worker.min.js`, `${tesseract}/worker.min.js`);
for (const kind of ['', '-simd', '-relaxedsimd']) {
  const file = `tesseract-core${kind}-lstm.wasm.js`;
  await cp(`${modules}/tesseract.js-core/${file}`, `${tesseract}/${file}`);
}
for (const language of ['eng', 'ben']) {
  const file = `${language}.traineddata.gz`;
  await cp(`${modules}/@tesseract.js-data/${language}/4.0.0_best_int/${file}`, `${tesseract}/${file}`);
}
