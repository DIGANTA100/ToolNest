import { expect, test } from './helpers';

test('search finds a tool and opens it with the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.locator('#home-search').fill('how to combine pdf');
  await expect(page.locator('.intro-search a').first()).toContainText('Merge PDF');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/pdf\/merge-pdf\/$/);
});

test('recently used tools appear on the home page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-recent]')).toBeHidden();
  await page.goto('/document/word-counter/');
  await page.goto('/');
  await expect(page.locator('[data-recent]')).toContainText('Word Counter');
});

test('the theme choice is remembered', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('every page in the sitemap works and has its own title and description', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'chromium', 'the HTML is the same in every browser');
  test.setTimeout(240_000);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((match) => match[1]);
  expect(paths.length).toBeGreaterThan(5);
  const seen = new Set<string>();
  const links = new Set<string>();
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    const title = await page.title();
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(seen.has(title), `repeated title: ${title}`).toBe(false);
    expect(seen.has(description!), `repeated description: ${path}`).toBe(false);
    seen.add(title).add(description!);
    await expect(page.locator('h1')).toHaveCount(1);
    const ids = await page.locator('[id]').evaluateAll((all) => all.map((node) => node.id));
    expect(ids.filter((id, index) => ids.indexOf(id) !== index), `repeated id on ${path}`).toEqual([]);
    // An attribute such as multiple="false" still means "multiple".
    const wrong = await page.locator('[multiple="false"], [hidden="false"], [disabled="false"], [checked="false"], [selected="false"]').count();
    expect(wrong, `attribute set to false on ${path}`).toBe(0);
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toContain(path);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!))) {
      links.add(href);
    }
  }
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
});

test('unknown addresses show the 404 page', async ({ request }) => {
  const response = await request.get('/no/such/page/');
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain('We can’t find that page');
});

test('no page scrolls sideways on a small phone', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'phone', 'small screen only');
  test.setTimeout(240_000);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [, path] of sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
