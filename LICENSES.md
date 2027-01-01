# Third-party licences

Open-source work that is delivered to visitors of the site. The build collects the full licence texts in `/third-party-licenses.txt`, and visitors can read the list on the credits page. Both come from `src/data/credits.ts`.

| Project | Version | Licence | Used for |
| --- | --- | --- | --- |
| [pdf-lib (Cantoo fork)](https://github.com/cantoo-scribe/pdf-lib) | 2.11.1 | MIT | Creates and changes PDF files |
| [culori](https://github.com/Evercoder/culori) | 4.0.2 | MIT | Colours in PDF files |
| [node-html-better-parser](https://github.com/Sharcoux/node-html-better-parser) | 1.6.0 | MIT | Part of pdf-lib |
| [tslib](https://github.com/microsoft/tslib) | 2.9.1 | 0BSD | Part of pdf-lib |
| [PDF.js](https://github.com/mozilla/pdf.js) | 6.5.438 | Apache-2.0 | Draws PDF pages |
| [heic-to, with libheif and libde265](https://github.com/hoppergee/heic-to) | 1.6.7 | LGPL-3.0 | Reads HEIC photos |
| [fflate](https://github.com/101arrowz/fflate) | 0.8.4 | MIT | Makes ZIP files |
| [jsdiff](https://github.com/kpdecker/jsdiff) | 10.0.1 | BSD-3-Clause | Finds differences between texts |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 2.0.4 | MIT | Makes QR codes |
| [Terser](https://github.com/terser/terser) | 5.51.4 | BSD-2-Clause | Shortens JavaScript |
| [CSSO](https://github.com/css/csso) | 5.0.5 | MIT | Shortens CSS |
| [CSSTree](https://github.com/csstree/csstree) | 3.2.1 | MIT | Reads CSS |
| [JsBarcode](https://github.com/lindell/JsBarcode) | 3.12.3 | MIT | Makes barcodes |
| [zxing-wasm, with ZXing-C++](https://github.com/Sec-ant/zxing-wasm) | 3.1.9 | MIT | Reads QR codes and barcodes |
| [Dancing Script](https://github.com/impallari/DancingScript) | 6.0.2 | OFL-1.1 | Handwriting letters in Sign PDF |
| [Anton](https://github.com/googlefonts/AntonFont) | 6.0.2 | OFL-1.1 | Letters in Meme Maker |
| [Tiptap](https://tiptap.dev) | 3.35.4 | MIT | The editor in Text Editor |
| [ProseMirror](https://prosemirror.net) | 1.46.0 | MIT | Document model below Tiptap |
| [docx](https://github.com/dolanmiu/docx) | 9.24.0 | MIT | Writes Word files |
| [Mammoth](https://github.com/mwilliamson/mammoth.js) | 1.13.1 | BSD-2-Clause | Reads Word files |
| [JSZip](https://stuk.github.io/jszip/) | 3.10.2 | MIT | Opens the packed parts of Word files |
| [Marked](https://marked.js.org) | 18.4.5 | MIT | Turns Markdown into HTML |
| [DOMPurify](https://github.com/cure53/DOMPurify) | 3.5.3 | Apache-2.0 | Removes unsafe parts from HTML |
| [Tesseract.js](https://tesseract.projectnaptha.com) | 7.0.0 | Apache-2.0 | Runs the text recognition in Image to Text |
| [Tesseract](https://github.com/tesseract-ocr/tesseract) | 7.0.0 | Apache-2.0 | Text recognition engine |
| [Tesseract language data](https://github.com/tesseract-ocr/tessdata_best) | 1.0.0 | Apache-2.0 | English and Bangla for Image to Text |
| [ONNX Runtime Web](https://onnxruntime.ai) | 1.31.1 | MIT | Runs the model in Background Remover |
| [U²-Net, small version](https://github.com/xuebinqin/U-2-Net) | u2netp | Apache-2.0 | Model that finds the subject of a picture |
| [Hind Siliguri](https://github.com/itfoundry/hind-siliguri) | 6.0.0 | OFL-1.1 | Typeface for English and Bangla |
| [Lucide](https://lucide.dev) | 1.97.0 | ISC | Icons |
| [Astro](https://astro.build) | 7.5.5 | MIT | Builds the website |

## Notes

- **LGPL-3.0 (heic-to):** used without changes and loaded as a separate file, so it can be replaced. Keep the link to its source on the credits page.
- **PDF.js** also brings Liberation and Foxit fonts. Their licences are copied with them to `/vendor/pdfjs/standard_fonts/`.
- **Not allowed:** AGPL, non-commercial licences, and anything without a clear licence.

Tools used only while building or testing are listed in `package.json` and are not delivered to visitors.
