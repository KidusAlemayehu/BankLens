import React from 'react';
import { apiFetch } from '@/lib/api';
import { BankSummary, ChatConversationSummary } from '@/lib/types';
import { AssistantClient } from '@/components/AssistantClient';

export const dynamic = 'force-dynamic';

export default async function AssistantPage() {
  const [banksRes, convRes] = await Promise.all([
    apiFetch<{ data: BankSummary[] }>('/banks', { server: true }),
    apiFetch<{ data: ChatConversationSummary[] }>('/chat/conversations', {
      server: true,
    }),
  ]);

  return (
    <AssistantClient
      banks={banksRes.data}
      initialConversations={convRes.data}
    />
  );
}
