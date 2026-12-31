# Progress

Live at https://toolnest.drama-reels-site.workers.dev

## Done

- Site structure, design, light and dark themes, search, recently used tools
- 22 launch tools: 7 PDF, 5 image, 3 text, 4 calculators, 2 developer, 1 utility
- About, contact, privacy, terms, disclaimer, cookies and credits pages
- Three guides, sitemap, robots.txt, structured data, link preview pictures
- Unit tests, browser tests and accessibility tests
- First deployment to Cloudflare

## Pending

- Review of the legal pages by the site owner
- Contact email address (`contactEmail` in `src/data/site.ts`)
- Automatic deployment when `main` changes. Until then, run `npm run deploy`.
- Custom domain, then Search Console. Change the address in `astro.config.mjs` when the domain is ready.
- Tests on a real iPhone and a real Android phone
- Second wave of tools, see [the roadmap](docs/ROADMAP.md)

## Known problems and limits

- Safari may not be able to save WebP. The choice is switched off when that is the case.
- Browsers without canvas support in workers do picture work on the page itself. The page can feel stuck during a large picture, and Cancel takes effect after the current one.
- Compress PDF leaves pictures that carry a rotation mark unchanged, because PDF viewers and browsers treat the mark differently.
- `npm audit` lists problems in packages used only for building and local testing. They are not delivered to visitors. Check again when Astro or Wrangler is updated.
