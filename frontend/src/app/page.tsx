import React from 'react';
import { apiFetch } from '@/lib/api';
import { DashboardOverviewPayload } from '@/lib/types';
import { OverviewClient } from '@/components/OverviewClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let overview: DashboardOverviewPayload | null = null;
  let loadError: string | null = null;

  try {
    overview = await apiFetch<DashboardOverviewPayload>('/dashboard/overview', {
      server: true,
    });
  } catch (error) {
    loadError =
      error instanceof Error ? error.message : 'Backend API unavailable.';
  }

  if (loadError || !overview) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <h1 className="text-lg font-semibold">Unable to load BankLens overview</h1>
        <p className="mt-1 text-sm">{loadError ?? 'No overview data available.'}</p>
      </div>
    );
  }

  return <OverviewClient initialData={overview} />;
}
