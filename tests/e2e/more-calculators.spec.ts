import { expect, test } from './helpers';

test('Clean Up Lines removes repeats and sorts', async ({ page }) => {
  await page.goto('/document/clean-text/');
  await page.getByLabel('Your lines').fill('খ\n item  10\nক\nitem 2\n\nক');
  await expect(page.locator('#ct-output')).toHaveValue('খ\nitem 10\nক\nitem 2');
  await page.getByLabel('Order').selectOption('az');
  await expect(page.locator('#ct-output')).toHaveValue('item 2\nitem 10\nক\nখ');
  await expect(page.locator('[data-summary]')).toHaveText('6 lines before, 4 after. 1 repeated line removed.');
});

test('BMI Calculator handles units and unlikely numbers', async ({ page }) => {
  await page.goto('/calculator/bmi-calculator/');
  await page.getByLabel('Height (cm)').fill('175');
  await page.getByLabel('Weight (kg)').fill('70');
  await expect(page.locator('[data-result]')).toContainText('BMI 22.8 (normal weight)');
  await page.locator('input[value="imperial"]').check();
  await page.getByLabel('Height (feet)').fill('5');
  await page.getByLabel('and inches').fill('9');
  await page.getByLabel('Weight (pounds)').fill('160');
  await page.getByLabel('Groups').selectOption('asian');
  await expect(page.locator('[data-result]')).toContainText('BMI 23.6 (increased risk)');
  await page.getByLabel('Height (feet)').fill('55');
  await expect(page.locator('[data-error]')).toBeVisible();
});

test('Loan Calculator matches a known loan', async ({ page }) => {
  await page.goto('/calculator/loan-calculator/');
  await page.getByLabel('Loan amount').fill('100,000');
  await page.getByLabel('Interest for one year (%)').fill('6');
  await page.getByLabel('Time to pay back').fill('30');
  await expect(page.locator('[data-payment]')).toHaveText('599.55');
  await page.getByText('Show every month').click();
  await expect(page.locator('tbody tr')).toHaveCount(360);
  await expect(page.locator('tbody tr').last()).toContainText('0.00');
  await page.getByLabel('Time to pay back').fill('0');
  await expect(page.locator('[data-error]')).toContainText('1 month');
});

test('GPA Calculator weights by credits and works for a CGPA', async ({ page }) => {
  await page.goto('/calculator/gpa-calculator/');
  await page.getByLabel('Grade in row 1').selectOption({ label: 'A+ (4.00)' });
  await page.getByLabel('Grade in row 2').selectOption({ label: 'B (3.00)' });
  await page.getByLabel('Credits in row 2').fill('1');
  await expect(page.locator('[data-answer]')).toHaveText('3.75');
  await page.getByLabel('Grading scale').selectOption('own');
  await page.getByLabel('Points in row 1').fill('3.5');
  await page.getByLabel('Points in row 2').fill('three');
  await expect(page.locator('[data-working]')).toContainText('red border');
  await page.getByRole('button', { name: 'Remove row 2' }).click();
  await expect(page.locator('[data-answer]')).toHaveText('3.50');
});

test('Discount and VAT Calculator adds VAT or finds it inside', async ({ page }) => {
  await page.goto('/calculator/discount-vat-calculator/');
  await expect(page.locator('[data-total]')).toHaveText('1,035.00');
  await page.getByLabel('Discount (%)').fill('');
  await page.getByLabel('Price', { exact: true }).fill('1150');
  await page.locator('input[value="yes"]').check();
  await expect(page.locator('[data-vat]')).toHaveText('150.00');
  await expect(page.locator('[data-net]')).toHaveText('1,000.00');
});

test('Tip Calculator splits and rounds', async ({ page }) => {
  await page.goto('/calculator/tip-calculator/');
  await expect(page.locator('[data-each]')).toHaveText('660.00');
  await page.getByLabel('Bill').fill('100');
  await page.getByLabel('People').fill('4');
  await page.getByLabel(/Round each share/).check();
  await expect(page.locator('[data-each]')).toHaveText('28.00');
  await expect(page.locator('[data-tip-label]')).toHaveText('Tip (12%)');
});
