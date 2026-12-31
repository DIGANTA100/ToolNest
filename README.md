# ToolNest

Free online tools for PDFs, pictures, text, calculators and more. No sign-up, and files are processed in the browser instead of being uploaded.

**Live site:** https://toolnest.drama-reels-site.workers.dev

## Tools

| Group | Tools |
| --- | --- |
| PDF | Merge, split, compress, organize, rotate, images to PDF, PDF to JPG or PNG |
| Image | Compress, convert, resize, crop, HEIC to JPG |
| Text | Word counter, case converter, compare text |
| Calculators | Age, date difference, percentage, unit converter |
| Developer | JSON formatter, password generator |
| Utility | QR code generator |

What comes next is in the [roadmap](docs/ROADMAP.md). The current state and known problems are in [PROGRESS.md](PROGRESS.md).

## Principles

- **Private:** files never leave the device. The Content Security Policy blocks connections to other servers.
- **Mobile first:** designed for a 360 px screen, then scaled up.
- **Fast:** a tool's libraries load only when that tool needs them.
- **Accessible:** works with a keyboard and is tested against the WCAG 2.2 AA rules in axe.
- **Openly licensed:** only libraries that allow commercial use. See [LICENSES.md](LICENSES.md).

## Run it

You need Node.js 22 or newer.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a local server that reloads on changes |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves `dist/` the way Cloudflare does |
| `npm run check` | Checks types |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Runs the browser tests on `dist/` in Chromium, Firefox, WebKit and a phone size |
| `npm run og` | Draws the pictures for link previews again (build first) |
| `npm run deploy` | Builds and publishes to Cloudflare |

Before the first browser test, run `npx playwright install`.

## Add a tool

1. Put the logic in `src/lib/` and test it in `tests/unit/`.
2. Add the page part in `src/tools/<id>.astro`.
3. Write the help text in `src/content/tools/en/<id>.md`.
4. Add an entry to `src/data/tools.ts`. Menus, search, category pages and the sitemap follow from it.
5. Add a browser test in `tests/e2e/`, then run `npm run build` and `npm run og`.

## Built with

[Astro](https://astro.build), TypeScript, Web Workers, Vitest, Playwright and Cloudflare Workers static assets.
