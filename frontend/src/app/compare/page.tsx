import React from 'react';
import { apiFetch } from '@/lib/api';
import {
  BankSummary,
  ComparisonPayload,
  MetricDefinitionItem,
} from '@/lib/types';
import { CompareClient } from '@/components/CompareClient';

export const dynamic = 'force-dynamic';

export default async function ComparePage() {
  const [banksRes, metricsRes, initialComparison] = await Promise.all([
    apiFetch<{ data: BankSummary[] }>('/banks', { server: true }),
    apiFetch<{ data: MetricDefinitionItem[] }>('/metrics', { server: true }),
    apiFetch<ComparisonPayload>(
      '/comparisons?banks=zemen-bank,coopbank-oromia&metrics=total_assets',
      { server: true }
    ),
  ]);

  return (
    <CompareClient
      banks={banksRes.data}
      metrics={metricsRes.data}
      initialComparison={initialComparison}
    />
  );
}
