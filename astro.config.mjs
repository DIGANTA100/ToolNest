import { defineConfig } from 'astro/config';

const site = process.env.SITE_URL ?? 'https://toolnest.drama-reels-site.workers.dev';

export default defineConfig({
  site,
  trailingSlash: 'always',
  compressHTML: true,
  build: { format: 'directory' },
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  vite: {
    build: {
      // Keep every script in its own file so the Content Security Policy
      // never needs 'unsafe-inline' for scripts.
      assetsInlineLimit: 0,
      cssTarget: ['chrome90', 'safari15', 'firefox100'],
    },
    worker: { format: 'es' },
  },
});
