import React from 'react';
import { apiFetch } from '@/lib/api';
import { AnnualReportItem, BankSummary } from '@/lib/types';
import { ReportsLibraryClient } from '@/components/ReportsLibraryClient';

export const dynamic = 'force-dynamic';

export default async function ReportsLibraryPage() {
  const [reportsRes, banksRes] = await Promise.all([
    apiFetch<{ data: AnnualReportItem[] }>('/reports', { server: true }),
    apiFetch<{ data: BankSummary[] }>('/banks', { server: true }),
  ]);

  return (
    <ReportsLibraryClient
      initialReports={reportsRes.data}
      initialBanks={banksRes.data}
    />
  );
}
