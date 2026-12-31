import { expect, test } from './helpers';

test('counts while typing', async ({ page }) => {
  await page.goto('/document/word-counter/');
  await page.getByLabel('Your text').fill('আমি বাংলায় গান গাই। Hello world!');
  await expect(page.locator('[data-stat="words"]')).toHaveText('6');
  await expect(page.locator('[data-stat="sentences"]')).toHaveText('2');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('[data-stat="words"]')).toHaveText('0');
});
