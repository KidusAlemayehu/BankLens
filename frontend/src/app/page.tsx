import React from 'react';
import { apiFetch } from '@/lib/api';
import { DashboardOverviewPayload } from '@/lib/types';
import { OverviewClient } from '@/components/OverviewClient';
import { NoticeBanner } from '@/components/ui/Primitives';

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
      <NoticeBanner tone="negative" title="Unable to load BankLens overview:">
        {loadError ?? 'No overview data available.'}
      </NoticeBanner>
    );
  }

  return <OverviewClient initialData={overview} />;
}
