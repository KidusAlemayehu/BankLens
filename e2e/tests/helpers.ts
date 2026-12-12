import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const API = 'http://localhost:18081/api/v1';

/** Demo accounts created by UserSeeder and listed in the README. */
export const ACCOUNTS = {
  uploader: { email: 'analyst@banklens.local', password: 'BankLensUpload!2026', name: 'BankLens Analyst' },
  reviewer: { email: 'reviewer@banklens.local', password: 'BankLensReview!2026', name: 'BankLens Reviewer' },
  viewer: { email: 'viewer@banklens.local', password: 'BankLensView!2026', name: 'BankLens Viewer' },
} as const;

export type Role = keyof typeof ACCOUNTS;

export const stateFile = (role: Role) => `.auth/${role}.json`;

/** Authorization header for a role signed in by auth.setup.ts. */
export function authHeader(role: Role): Record<string, string> {
  const state = JSON.parse(readFileSync(stateFile(role), 'utf8'));
  const token = state.origins[0].localStorage.find((item: { name: string }) => item.name === 'banklens_api_token');
  return { Authorization: `Bearer ${token.value}`, Accept: 'application/json' };
}

export interface PdfFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** The fixture with a unique trailing comment: same pages, new checksum, so it is never a duplicate. */
export function uniquePdf(): PdfFile {
  const id = randomUUID();
  const pdf = readFileSync('fixtures/annual-report.pdf');
  return {
    name: `report-${id}.pdf`,
    mimeType: 'application/pdf',
    buffer: Buffer.concat([pdf, Buffer.from(`\n% ${id}\n`)]),
  };
}

export interface Bank {
  id: number;
  slug: string;
  name: string;
}

/** Every test gets its own bank, so nothing left by another test or run can affect it. */
export async function registerBank(request: APIRequestContext): Promise<Bank> {
  const response = await request.post(`${API}/banks`, {
    headers: authHeader('reviewer'),
    data: { name: `Test Bank ${randomUUID().slice(0, 8)}`, country: 'Ethiopia', currency_code: 'ETB' },
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).data;
}

export interface UploadedReport {
  id: number;
  report_key: string;
  title: string;
}

/** Upload through the API as the uploader and wait for the real worker to process the file. */
export async function uploadReport(
  request: APIRequestContext,
  bank: Bank,
  file: PdfFile = uniquePdf()
): Promise<UploadedReport> {
  const headers = authHeader('uploader');
  const response = await request.post(`${API}/reports/upload`, {
    headers,
    multipart: {
      file,
      bank_id: String(bank.id),
      title: `${bank.name} report`,
      financial_year_label: '2023/24',
      period_start: '2023-07-01',
      period_end: '2024-06-30',
      reporting_basis: 'bank_only',
    },
  });
  expect(response.status(), await response.text()).toBe(202);
  const report: UploadedReport = (await response.json()).report;

  await expect
    .poll(
      async () => {
        const jobs = await request.get(`${API}/reports/${report.report_key}/jobs`, { headers });
        return (await jobs.json()).jobs[0].status;
      },
      { message: 'the worker processes the report', timeout: 40_000 }
    )
    .toBe('completed');
  return report;
}

export interface Metric {
  id: number;
  metric_code: string;
  verification_status: string;
}

export async function metricsOf(request: APIRequestContext, report: UploadedReport): Promise<Metric[]> {
  const response = await request.get(`${API}/reports/${report.report_key}/metrics`, { headers: authHeader('reviewer') });
  expect(response.ok()).toBe(true);
  return (await response.json()).metrics;
}

export async function publishReport(request: APIRequestContext, report: UploadedReport): Promise<void> {
  const headers = authHeader('reviewer');
  const verified = await request.patch(`${API}/reports/${report.report_key}/verify`, {
    headers,
    data: { verification_status: 'verified' },
  });
  expect(verified.status(), await verified.text()).toBe(200);
  const published = await request.post(`${API}/reports/${report.report_key}/publish`, { headers });
  expect(published.status(), await published.text()).toBe(200);
}

/** The account name appears only once React has taken over the page, so clicks before it could be lost. */
export async function openSignedIn(page: Page, role: Role, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('banner').getByText(ACCOUNTS[role].name)).toBeVisible();
}
