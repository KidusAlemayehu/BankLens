'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import {
  BankSummary,
  ChatConversationSummary,
  ChatMessageItem,
} from '@/lib/types';
import { apiFetch } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

interface AssistantClientProps {
  banks: BankSummary[];
  initialConversations: ChatConversationSummary[];
}

const SUGGESTED_QUESTIONS = [
  'Compare Zemen Bank and Coopbank Oromia total assets and net profit across 2021/22 to 2023/24.',
  'How did Co-op Bank Kenya loan-to-deposit ratio and net profit change between 2022 and 2024?',
  'What did management and the independent auditors highlight regarding credit risk and IFRS 9?',
  'Explain Zemen Bank profitability using both financial figures and report commentary.',
];

export function AssistantClient({
  banks,
  initialConversations,
}: AssistantClientProps) {
  const [conversations, setConversations] =
    useState<ChatConversationSummary[]>(initialConversations);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [question, setQuestion] = useState<string>('');
  const [bankFilter, setBankFilter] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const tempIdRef = useRef<number>(-1);

  async function loadConversation(id: number) {
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{
        id: number;
        messages: ChatMessageItem[];
      }>(`/chat/conversations/${id}`);
      setConversationId(data.id);
      setMessages(data.messages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load conversation'
      );
    } finally {
      setLoading(false);
    }
  }

  function startNewChat() {
    setConversationId(null);
    setMessages([]);
    setError(null);
  }

  async function submitQuestion(textToAsk?: string) {
    const prompt = (textToAsk ?? question).trim();
    if (prompt.length < 3 || loading) return;

    setError(null);
    setLoading(true);
    if (!textToAsk) {
      setQuestion('');
    }

    tempIdRef.current -= 1;
    const optimisticUser: ChatMessageItem = {
      id: tempIdRef.current,
      role: 'user',
      content: prompt,
      citations: [],
      calculations: [],
      metadata: {},
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await apiFetch<{
        conversation_id: number;
        message: ChatMessageItem;
      }>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          question: prompt,
          conversation_id: conversationId,
          bank_slug: bankFilter || null,
          financial_year_label: yearFilter || null,
        }),
      });

      setConversationId(res.conversation_id);
      setMessages((prev) => [...prev, res.message]);

      const convRes = await apiFetch<{ data: ChatConversationSummary[] }>(
        '/chat/conversations'
      );
      setConversations(convRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat request failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      {/* Sidebar */}
      <aside className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-1 flex flex-col gap-4">
        <button
          type="button"
          onClick={startNewChat}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Analysis Session
        </button>

        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Retrieval Filters
          </div>
          <select
            aria-label="Assistant bank filter"
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
          >
            <option value="">All Banks</option>
            {banks.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.short_name} ({b.currency_code})
              </option>
            ))}
          </select>

          <select
            aria-label="Assistant year filter"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
          >
            <option value="">All Periods</option>
            <option value="2021/22">2021/22 (ET)</option>
            <option value="2022/23">2022/23 (ET)</option>
            <option value="2023/24">2023/24 (ET)</option>
            <option value="2022">2022 (KE)</option>
            <option value="2023">2023 (KE)</option>
            <option value="2024">2024 (KE)</option>
          </select>
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Recent Conversations
          </div>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-400">No saved sessions yet.</p>
          ) : (
            <div className="space-y-1 max-h-72 overflow-auto">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => loadConversation(conv.id)}
                  className={`w-full rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                    conversationId === conv.id
                      ? 'bg-emerald-50 font-medium text-emerald-900 border border-emerald-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="truncate">{conv.title}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Main Chat Panel */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-3 flex flex-col min-h-[620px]">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              BankLens Hybrid RAG Assistant
            </h1>
            <p className="text-xs text-slate-500">
              Numerical questions route to verified SQL + deterministic formulas; narrative questions retrieve report chunks with page citations.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="space-y-4 py-6">
              <div className="text-sm font-medium text-slate-700">
                Suggested analytical prompts:
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => submitQuestion(q)}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-xs text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-3xl rounded-xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] opacity-75">
                    {msg.role === 'user' ? (
                      <>
                        <User className="h-3.5 w-3.5" />
                        <span>Analyst</span>
                      </>
                    ) : (
                      <>
                        <Bot className="h-3.5 w-3.5 text-emerald-700" />
                        <span>BankLens Assistant</span>
                        {msg.intent && (
                          <StatusBadge status="derived" label={msg.intent} />
                        )}
                      </>
                    )}
                  </div>

                  <div className="whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </div>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 border-t border-slate-200 pt-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Verified Source References
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {msg.citations.map((cit) => (
                          <Link
                            key={`${cit.source_id}-${cit.annual_report_id}-${cit.page_number}`}
                            href={`/reports/${cit.annual_report_id}?page=${cit.page_number}`}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <span>[{cit.source_id}]</span>
                            <span>
                              {cit.bank_name} ({cit.financial_year_label}) p.{' '}
                              {cit.page_number}
                            </span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
              <span>Running deterministic queries &amp; retrieving report evidence...</span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion();
          }}
          className="border-t border-slate-200 p-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a numerical, narrative, or mixed question about Zemen, Coopbank Oromia, or Co-op Bank Kenya..."
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length < 3}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </section>
    </div>
  );
}
