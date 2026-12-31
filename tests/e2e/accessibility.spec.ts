import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { addFiles, expect, makeImage, makePdf, openTool, runTool, test } from './helpers';

test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile, 'one browser is enough for these rules');

async function check(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    // The colour sample shows poor contrast on purpose, next to the figures.
    .exclude('.swatch')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((item) => `${label}: ${item.id} at ${item.nodes.map((node) => node.target).join(' | ')}`)).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page meets WCAG AA rules in ${colorScheme} mode`, async ({ page, request }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ colorScheme });
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const [, path] of sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)) {
      await page.goto(path);
      await check(page, path);
    }
  });

  test(`tools in use meet WCAG AA rules in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openTool(page, '/image/compress-image/');
    await addFiles(page, [await makeImage('a.jpg', 400, 300), await makeImage('b.jpg', 400, 300)]);
    await runTool(page);
    await check(page, 'compress result');
    await openTool(page, '/pdf/organize-pdf/');
    await addFiles(page, await makePdf('a.pdf', 3));
    await expect(page.locator('.page-card')).toHaveCount(3);
    await check(page, 'page grid');
    await openTool(page, '/image/crop-image/');
    await addFiles(page, await makeImage('a.jpg', 400, 300));
    await expect(page.locator('#cr-width')).toHaveValue('400');
    await check(page, 'crop');
  });
}
