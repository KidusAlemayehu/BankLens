import React from 'react';
import { apiFetch } from '@/lib/api';
import { BankSummary } from '@/lib/types';
import { AssistantClient } from '@/components/AssistantClient';

export const dynamic = 'force-dynamic';

export default async function AssistantPage() {
  const banksRes = await apiFetch<{ data: BankSummary[] }>('/banks', {
    server: true,
  });

  return <AssistantClient banks={banksRes.data} />;
}
