import { expect, test } from '@playwright/test';
import {
  API,
  authHeader,
  metricsOf,
  openSignedIn,
  publishReport,
  registerBank,
  stateFile,
  uniquePdf,
  uploadReport,
} from './helpers';

test.use({ storageState: stateFile('viewer') });

test('a viewer is refused upload and review actions in the interface', async ({ page, request }) => {
  const bank = await registerBank(request);
  const report = await uploadReport(request, bank);

  await openSignedIn(page, 'viewer', '/reports');
  await page.getByRole('button', { name: 'Upload Annual Report' }).click();
  await expect(page.getByText('Insufficient permissions')).toBeVisible();
  await expect(page.getByTestId('pdf-file-input')).toHaveCount(0);

  await page.goto(`/reports/${report.report_key}`);
  await expect(page.getByText(/^Sign in as the uploader or an authorized reviewer/)).toBeVisible();

  await publishReport(request, report);
  await openSignedIn(page, 'viewer', `/reports/${report.report_key}`);
  await expect(page.getByRole('heading', { name: report.title })).toBeVisible();
  for (const action of ['Verify', 'Reject', 'Approve Report', 'Reject Report', 'Publish Report', 'Unpublish Report']) {
    await expect(page.getByRole('button', { name: action, exact: true })).toHaveCount(0);
  }
});

test('a viewer is refused upload and review actions in the API', async ({ request }) => {
  const bank = await registerBank(request);
  const report = await uploadReport(request, bank);
  const [metric] = await metricsOf(request, report);
  const headers = authHeader('viewer');
  const reportUrl = `${API}/reports/${report.report_key}`;

  const refused = {
    'upload a report': await request.post(`${API}/reports/upload`, {
      headers,
      multipart: { file: uniquePdf(), bank_id: String(bank.id) },
    }),
    'register a bank': await request.post(`${API}/banks`, {
      headers,
      data: { name: 'Viewer Bank', country: 'Ethiopia', currency_code: 'ETB' },
    }),
    'verify a figure': await request.patch(`${API}/financial-metrics/${metric.id}/verify`, {
      headers,
      data: { verification_status: 'verified' },
    }),
    'verify a report': await request.patch(`${reportUrl}/verify`, { headers, data: { verification_status: 'verified' } }),
    'publish a report': await request.post(`${reportUrl}/publish`, { headers }),
    'edit a report': await request.patch(`${reportUrl}/metadata`, { headers, data: { title: 'Changed by viewer' } }),
    'open a private report': await request.get(reportUrl, { headers }),
    'download a private PDF': await request.get(`${reportUrl}/pdf`, { headers }),
  };
  for (const [action, response] of Object.entries(refused)) {
    expect.soft(response.status(), action).toBe(403);
  }

  const after = await request.get(reportUrl, { headers: authHeader('reviewer') });
  expect((await after.json()).data).toMatchObject({ title: report.title, verification_status: 'pending_review' });
  expect((await metricsOf(request, report)).map((m) => m.verification_status)).not.toContain('verified');
});
