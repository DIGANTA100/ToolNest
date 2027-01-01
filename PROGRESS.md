# Progress

Live at https://toolnest.drama-reels-site.workers.dev

## Done

- Site structure, design, light and dark themes, search, recently used tools
- 69 tools: 15 PDF, 13 image, 7 text and document, 5 data, 9 calculator, 12 developer, 8 utility
- Every tool of the first and second wave, see [the roadmap](docs/ROADMAP.md)
- About, contact, privacy, terms, disclaimer, cookies and credits pages
- Three guides, sitemap, robots.txt, structured data, link preview pictures
- Unit tests, accessibility tests, and browser tests for computers, phones and tablets
- First deployment to Cloudflare

## Pending

- Contact email address (`contactEmail` in `src/data/site.ts`)
- Automatic deployment when `main` changes. Until then, run `npm run deploy`.
- Custom domain, then Search Console. Change the address in `astro.config.mjs` when the domain is ready.
- Tests on a real iPhone and a real Android phone

## Known problems and limits

- Safari may not be able to save WebP. The choice is switched off when that is the case.
- Browsers without canvas support in workers do picture work on the page itself. The page can feel stuck during a large picture, and Cancel takes effect after the current one.
- Very large photos (about 48 megapixels) can be too much for a phone. The tools then show a message instead of saving a blank picture.
- Compress PDF leaves pictures that carry a rotation mark unchanged, because PDF viewers and browsers treat the mark differently.
- Background Remover and Image to Text download a program on first use (about 9 MB and 3 to 6 MB). They run on one processor core, so old phones need several seconds for each picture.
- The background model is small. Thin parts, fine hair and busy scenes often need the correction brush.
- `npm audit` lists problems in packages used only for building and local testing. They are not delivered to visitors. Check again when Astro or Wrangler is updated.
