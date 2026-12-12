import { expect, test } from '@playwright/test';
import { ACCOUNTS, openSignedIn, registerBank, stateFile, uniquePdf, uploadReport } from './helpers';

test('an uploader signs in and uploads a report, and it reaches review', async ({ page, request }) => {
  const bank = await registerBank(request);
  const file = uniquePdf();
  await page.goto('/reports');

  const dialog = page.getByRole('dialog', { name: 'Sign in to BankLens' });
  await expect(async () => {
    // Clicks made before React takes over the page are lost, and a guest page shows no sign of when that is.
    await page.getByRole('button', { name: 'Sign in', exact: true }).click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog.getByLabel('Email address').fill(ACCOUNTS.uploader.email);
  await dialog.getByLabel('Password').fill(ACCOUNTS.uploader.password);
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('banner').getByText(ACCOUNTS.uploader.name)).toBeVisible();

  await page.getByRole('button', { name: 'Upload Annual Report' }).click();
  await page.getByTestId('pdf-file-input').setInputFiles(file);
  await page.getByLabel(`Title for ${file.name}`).fill(`${bank.name} report`);
  await page.getByLabel('Institution').selectOption(String(bank.id));
  await page.getByLabel('Financial year', { exact: true }).fill('2023/24');
  await page.getByRole('button', { name: 'Submit 1 Report' }).click();

  await expect(page.getByText('completed', { exact: true })).toBeVisible({ timeout: 40_000 });
  await page.getByRole('link', { name: 'Open Report Detail' }).click();

  await expect(page.getByRole('heading', { name: `${bank.name} report` })).toBeVisible();
  const totalAssets = page.getByRole('row', { name: /^Total Assets/ });
  await expect(totalAssets).toContainText('48,615,300');
  await expect(totalAssets).toContainText('pending review');
  await expect(totalAssets.getByRole('button', { name: 'Jump to p. 3' })).toBeVisible();
});

test.describe('a file that cannot be accepted', () => {
  test.use({ storageState: stateFile('uploader') });

  test('is rejected with a clear message', async ({ page, request }) => {
    const bank = await registerBank(request);
    const file = uniquePdf();
    await uploadReport(request, bank, file);

    await openSignedIn(page, 'uploader', '/reports');
    await page.getByRole('button', { name: 'Upload Annual Report' }).click();
    await page.getByLabel('Institution').selectOption(String(bank.id));
    const picker = page.getByTestId('pdf-file-input');

    await test.step('not a PDF: refused in the browser', async () => {
      await picker.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('plain text') });
      await expect(page.getByText('notes.txt is not a PDF document')).toBeVisible();
      await expect(page.getByRole('button', { name: /^Submit/ })).toBeDisabled();
    });

    await test.step('text renamed to .pdf: refused by the server', async () => {
      await picker.setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('plain text') });
      await page.getByRole('button', { name: 'Submit 1 Report' }).click();
      await expect(page.getByText('The file must be a PDF document.')).toBeVisible();
    });

    await test.step('the same file again: refused as a duplicate', async () => {
      await picker.setInputFiles({ ...file, name: 'same-report-renamed.pdf' });
      await page.getByRole('button', { name: 'Submit 1 Report' }).click();
      await expect(page.getByText(/^Duplicate document detected/)).toBeVisible();
    });
  });
});
