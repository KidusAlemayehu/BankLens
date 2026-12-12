import { expect, test } from '@playwright/test';
import { publishReport, registerBank, uploadReport } from './helpers';

test('a guest asks a question and opens the cited page', async ({ page, request }) => {
  const bank = await registerBank(request);
  const report = await uploadReport(request, bank);
  await publishReport(request, report);

  await page.goto('/assistant');
  const question = page.getByLabel('Ask a financial analysis question');
  const ask = page.getByRole('button', { name: 'Ask', exact: true });
  await expect(async () => {
    // "Ask" is enabled only after React has seen the typed question.
    await question.fill('');
    await question.fill('How many new branches did management open in rural districts?');
    await expect(ask).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await page.getByLabel('Assistant bank filter').selectOption(bank.slug);
  await ask.click();

  const answer = page.getByRole('article');
  await expect(answer).toContainText('Management opened fourteen new branches in rural districts');
  await expect(answer).toContainText('Grounded Synthesis');

  const pdf = page.waitForResponse((response) => response.url().endsWith(`/reports/${report.id}/pdf`));
  await answer.getByRole('link', { name: new RegExp(`${bank.name}.*p\\. 4`) }).last().click();
  await expect(page).toHaveURL(new RegExp(`/reports/${report.id}\\?page=4$`));
  await expect(page.getByText('Page 4 of 4')).toBeVisible();
  await expect(page.locator('pre')).toContainText('Management opened fourteen new branches in rural districts');
  await expect(page.locator('iframe')).toHaveAttribute('src', /#page=4/);
  expect((await pdf).headers()['content-type']).toContain('application/pdf');
});
