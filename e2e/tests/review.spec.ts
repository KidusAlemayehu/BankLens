import { expect, test } from '@playwright/test';
import { openSignedIn, registerBank, stateFile, uploadReport } from './helpers';

test.use({ storageState: stateFile('reviewer') });

test('a reviewer checks the source page and verifies a figure, and it appears in analytics', async ({
  page,
  request,
  browser,
}) => {
  const bank = await registerBank(request);
  const report = await uploadReport(request, bank);
  await openSignedIn(page, 'reviewer', `/reports/${report.report_key}`);

  const totalAssets = page.getByRole('row', { name: /^Total Assets/ });
  await totalAssets.getByRole('button', { name: 'Jump to p. 3' }).click();
  await expect(page.getByText('Page 3 of 4')).toBeVisible();
  await expect(page.locator('pre')).toContainText('48,615,300');

  await totalAssets.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText(/^Total Assets marked verified/)).toBeVisible();
  await page.getByRole('button', { name: 'Approve Report' }).click();
  await expect(page.getByText('Report verification status updated to verified.')).toBeVisible();
  await page.getByRole('button', { name: 'Publish Report' }).click();
  await expect(page.getByText(/^Report published/)).toBeVisible();

  // Look as a guest: analytics must show the figure to everyone, not just to the reviewer.
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const analytics = await guest.newPage();
  await analytics.goto('/compare');
  const bankButton = analytics.getByRole('button', { name: bank.name });
  await expect(async () => {
    if ((await bankButton.getAttribute('aria-pressed')) === 'false') await bankButton.click();
    await expect(bankButton).toHaveAttribute('aria-pressed', 'true', { timeout: 1_000 });
  }).toPass();
  const row = analytics.getByRole('row', { name: new RegExp(`^${bank.name}`) });
  await expect(row).toContainText('48,615,300');
  await expect(row.getByRole('link', { name: /p\. 3$/ })).toBeVisible();

  // The reviewer never looked at total equity, so it must not be shown as verified.
  await analytics.getByLabel('Metric to Compare').selectOption('total_equity');
  await expect(analytics.getByRole('heading', { name: /^Total Equity/ })).toBeVisible();
  await expect(analytics.getByRole('row', { name: /^Zemen Bank/ }).first()).toBeVisible();
  await expect(row).toHaveCount(0);
  await guest.close();
});
