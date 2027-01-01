export interface Credit {
  name: string;
  /** Package in node_modules, used to collect the licence text. */
  package: string;
  url: string;
  license: string;
  use: string;
}

/** Open-source work that is delivered to visitors. */
export const credits: Credit[] = [
  {
    name: 'pdf-lib (Cantoo fork)',
    package: '@cantoo/pdf-lib',
    url: 'https://github.com/cantoo-scribe/pdf-lib',
    license: 'MIT',
    use: 'Creates and changes PDF files',
  },
  {
    name: 'culori',
    package: 'culori',
    url: 'https://github.com/Evercoder/culori',
    license: 'MIT',
    use: 'Colours in PDF files',
  },
  {
    name: 'node-html-better-parser',
    package: 'node-html-better-parser',
    url: 'https://github.com/Sharcoux/node-html-better-parser',
    license: 'MIT',
    use: 'Part of pdf-lib',
  },
  {
    name: 'tslib',
    package: 'tslib',
    url: 'https://github.com/microsoft/tslib',
    license: '0BSD',
    use: 'Part of pdf-lib',
  },
  {
    name: 'PDF.js',
    package: 'pdfjs-dist',
    url: 'https://github.com/mozilla/pdf.js',
    license: 'Apache-2.0',
    use: 'Draws PDF pages',
  },
  {
    name: 'heic-to, with libheif and libde265',
    package: 'heic-to',
    url: 'https://github.com/hoppergee/heic-to',
    license: 'LGPL-3.0',
    use: 'Reads HEIC photos',
  },
  {
    name: 'fflate',
    package: 'fflate',
    url: 'https://github.com/101arrowz/fflate',
    license: 'MIT',
    use: 'Makes ZIP files',
  },
  {
    name: 'jsdiff',
    package: 'diff',
    url: 'https://github.com/kpdecker/jsdiff',
    license: 'BSD-3-Clause',
    use: 'Finds differences between texts',
  },
  {
    name: 'qrcode-generator',
    package: 'qrcode-generator',
    url: 'https://github.com/kazuhikoarase/qrcode-generator',
    license: 'MIT',
    use: 'Makes QR codes',
  },
  {
    name: 'Terser',
    package: 'terser',
    url: 'https://github.com/terser/terser',
    license: 'BSD-2-Clause',
    use: 'Shortens JavaScript',
  },
  {
    name: 'CSSO',
    package: 'csso',
    url: 'https://github.com/css/csso',
    license: 'MIT',
    use: 'Shortens CSS',
  },
  {
    name: 'CSSTree',
    package: 'css-tree',
    url: 'https://github.com/csstree/csstree',
    license: 'MIT',
    use: 'Reads CSS',
  },
  {
    name: 'JsBarcode',
    package: 'jsbarcode',
    url: 'https://github.com/lindell/JsBarcode',
    license: 'MIT',
    use: 'Makes barcodes',
  },
  {
    name: 'zxing-wasm, with ZXing-C++',
    package: 'zxing-wasm',
    url: 'https://github.com/Sec-ant/zxing-wasm',
    license: 'MIT',
    use: 'Reads QR codes and barcodes',
  },
  {
    name: 'Dancing Script',
    package: '@fontsource/dancing-script',
    url: 'https://github.com/impallari/DancingScript',
    license: 'OFL-1.1',
    use: 'Handwriting letters in Sign PDF',
  },
  {
    name: 'Anton',
    package: '@fontsource/anton',
    url: 'https://github.com/googlefonts/AntonFont',
    license: 'OFL-1.1',
    use: 'Letters in Meme Maker',
  },
  {
    name: 'Tiptap',
    package: '@tiptap/core',
    url: 'https://tiptap.dev',
    license: 'MIT',
    use: 'The editor in Text Editor',
  },
  {
    name: 'ProseMirror',
    package: 'prosemirror-view',
    url: 'https://prosemirror.net',
    license: 'MIT',
    use: 'Document model below Tiptap',
  },
  {
    name: 'docx',
    package: 'docx',
    url: 'https://github.com/dolanmiu/docx',
    license: 'MIT',
    use: 'Writes Word files',
  },
  {
    name: 'Mammoth',
    package: 'mammoth',
    url: 'https://github.com/mwilliamson/mammoth.js',
    license: 'BSD-2-Clause',
    use: 'Reads Word files',
  },
  {
    name: 'JSZip',
    package: 'jszip',
    url: 'https://stuk.github.io/jszip/',
    license: 'MIT',
    use: 'Opens the packed parts of Word files',
  },
  {
    name: 'Marked',
    package: 'marked',
    url: 'https://marked.js.org',
    license: 'MIT',
    use: 'Turns Markdown into HTML',
  },
  {
    name: 'DOMPurify',
    package: 'dompurify',
    url: 'https://github.com/cure53/DOMPurify',
    license: 'Apache-2.0',
    use: 'Removes unsafe parts from HTML',
  },
  {
    name: 'Hind Siliguri',
    package: '@fontsource/hind-siliguri',
    url: 'https://github.com/itfoundry/hind-siliguri',
    license: 'OFL-1.1',
    use: 'Typeface for English and Bangla',
  },
  {
    name: 'Lucide',
    package: '@lucide/astro',
    url: 'https://lucide.dev',
    license: 'ISC',
    use: 'Icons',
  },
  {
    name: 'Astro',
    package: 'astro',
    url: 'https://astro.build',
    license: 'MIT',
    use: 'Builds the website',
  },
];
