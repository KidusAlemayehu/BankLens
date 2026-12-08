'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import {
  BankSummary,
  ChatConversationSummary,
  ChatMessageItem,
} from '@/lib/types';
import { apiFetch, getStoredChatToken, setStoredChatToken } from '@/lib/api';
import { ChatMarkdown } from '@/components/ChatMarkdown';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, NoticeBanner, PageHeader } from '@/components/ui/Primitives';

interface AssistantClientProps {
  banks: BankSummary[];
}

const SUGGESTED_QUESTIONS = [
  'Compare Zemen Bank and Coopbank Oromia total assets and net profit across 2021/22 to 2023/24.',
  'How did Co-op Bank Kenya loan-to-deposit ratio and net profit change between 2022 and 2024?',
  'What did management and the independent auditors highlight regarding credit risk and IFRS 9?',
  'Explain Zemen Bank profitability using both financial figures and report commentary.',
];

function chatHeaders(): Record<string, string> {
  const chatToken = getStoredChatToken();
  return chatToken ? { 'X-Chat-Token': chatToken } : {};
}

export function AssistantClient({ banks }: AssistantClientProps) {
  const [conversations, setConversations] = useState<ChatConversationSummary[]>(
    []
  );
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [question, setQuestion] = useState<string>('');
  const [bankFilter, setBankFilter] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const tempIdRef = useRef<number>(-1);

  const refreshConversations = useCallback(async () => {
    const res = await apiFetch<{ data: ChatConversationSummary[] }>(
      '/chat/conversations',
      { headers: chatHeaders() }
    );
    setConversations(res.data);
  }, []);

  // History needs this browser's private token, so it cannot be loaded on the server.
  useEffect(() => {
    if (!getStoredChatToken()) return;
    let active = true;
    apiFetch<{ data: ChatConversationSummary[] }>('/chat/conversations', {
      headers: chatHeaders(),
    })
      .then((res) => {
        if (active) setConversations(res.data);
      })
      .catch(() => {
        // the assistant still works without its history list
      });
    return () => {
      active = false;
    };
  }, []);

  async function loadConversation(id: number) {
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{
        id: number;
        messages: ChatMessageItem[];
      }>(`/chat/conversations/${id}`, { headers: chatHeaders() });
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
        chat_token?: string;
        message: ChatMessageItem;
      }>('/chat', {
        method: 'POST',
        headers: chatHeaders(),
        body: JSON.stringify({
          question: prompt,
          conversation_id: conversationId,
          bank_slug: bankFilter || null,
          financial_year_label: yearFilter || null,
        }),
      });

      if (res.chat_token) setStoredChatToken(res.chat_token);
      setConversationId(res.conversation_id);
      setMessages((prev) => [...prev, res.message]);

      await refreshConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat request failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Research Assistant"
        description="Numerical questions query verified PostgreSQL facts and deterministic formulas; narrative questions retrieve annual report evidence with page-level source citations."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Research Controls & Session History */}
        <Card className="p-4 lg:col-span-1 flex flex-col gap-5 h-fit">
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-3 text-xs font-medium text-white hover:bg-[#0F766E] transition-colors"
          >
            <MessageSquarePlus className="h-4 w-4" strokeWidth={1.75} />
            <span>New Analysis Session</span>
          </button>

          <div className="space-y-3 border-t border-[#DFE7E3] pt-4">
            <div className="text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
              Scope Filters
            </div>

            <div>
              <label
                htmlFor="assistant-bank-filter"
                className="block text-xs text-[#64748B] mb-1"
              >
                Institution
              </label>
              <select
                id="assistant-bank-filter"
                aria-label="Assistant bank filter"
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#DFE7E3] bg-white px-2.5 text-xs text-[#172B2A]"
              >
                <option value="">All Banks</option>
                {banks.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.short_name} ({b.currency_code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="assistant-year-filter"
                className="block text-xs text-[#64748B] mb-1"
              >
                Financial Year
              </label>
              <select
                id="assistant-year-filter"
                aria-label="Assistant year filter"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#DFE7E3] bg-white px-2.5 text-xs text-[#172B2A]"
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
          </div>

          <div className="space-y-2 border-t border-[#DFE7E3] pt-4">
            <div className="text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
              Saved Sessions
            </div>
            {conversations.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No saved sessions yet.</p>
            ) : (
              <div className="space-y-1 max-h-72 overflow-auto">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => loadConversation(conv.id)}
                    className={`w-full rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                      conversationId === conv.id
                        ? 'border border-[#0D9488] bg-[#E6F4F2] font-medium text-[#0F766E]'
                        : 'text-[#64748B] hover:bg-[#F7FAF9] hover:text-[#172B2A]'
                    }`}
                  >
                    <div className="truncate">{conv.title}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Research Transcript Workspace */}
        <Card className="lg:col-span-3 flex flex-col min-h-[600px]">
          <div className="flex-1 overflow-auto p-5 space-y-5">
            {messages.length === 0 ? (
              <div className="space-y-4 py-4">
                <div className="text-sm font-medium text-[#172B2A]">
                  Suggested Research Prompts
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => submitQuestion(q)}
                      className="rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] p-3.5 text-left text-xs leading-relaxed text-[#172B2A] hover:border-[#0D9488] hover:bg-[#E7EFEC]/60 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const mode = String(msg.metadata?.mode ?? '');

                if (isUser) {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-lg border border-[#DFE7E3] bg-[#E7EFEC]/70 px-4 py-3"
                    >
                      <div className="text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
                        Analyst Query
                      </div>
                      <div className="mt-1 text-sm font-medium text-[#172B2A]">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <article
                    key={msg.id}
                    className="rounded-lg border border-[#DFE7E3] border-l-4 border-l-[#0D9488] bg-white p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE7E3] pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#172B2A]">
                          BankLens Research Response
                        </span>
                        {msg.intent && <StatusBadge status={msg.intent} />}
                      </div>
                      <span className="text-[11px] text-[#64748B]">
                        {msg.metadata?.gemini_used
                          ? 'Grounded Synthesis'
                          : mode === 'insufficient_evidence'
                          ? 'Insufficient Evidence'
                          : 'Deterministic SQL & Excerpt Mode'}
                      </span>
                    </div>

                    {mode === 'insufficient_evidence' ? (
                      <NoticeBanner tone="warning" title="Insufficient Evidence:">
                        <ChatMarkdown
                          content={msg.content}
                          citations={msg.citations}
                          compact
                        />
                      </NoticeBanner>
                    ) : (
                      <ChatMarkdown
                        content={msg.content}
                        citations={msg.citations}
                      />
                    )}

                    {msg.metadata?.uncited === true && (
                      <NoticeBanner tone="warning" title="No sources cited:">
                        This answer does not point to a report page. Check it
                        against the reports before relying on it.
                      </NoticeBanner>
                    )}

                    {msg.citations && msg.citations.length > 0 && (
                      <div className="border-t border-[#DFE7E3] pt-3 space-y-2">
                        <div className="text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
                          Source Traceability ({msg.citations.length})
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {msg.citations.map((cit) => (
                            <Link
                              key={`${cit.source_id}-${cit.annual_report_id}-${cit.page_number}`}
                              href={`/reports/${cit.annual_report_id}?page=${cit.page_number}`}
                              className="flex items-start justify-between gap-2 rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] px-3 py-2 text-xs hover:border-[#0D9488] hover:bg-[#E7EFEC]/60 transition-colors"
                            >
                              <div>
                                <div className="font-semibold text-[#0F766E]">
                                  [{cit.source_id}] {cit.bank_name} (
                                  {cit.financial_year_label}) p.{' '}
                                  {cit.page_number}
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#64748B] line-clamp-1">
                                  {cit.report_title}
                                </div>
                              </div>
                              <ExternalLink
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                                strokeWidth={1.75}
                              />
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <Loader2
                  className="h-4 w-4 animate-spin text-[#0D9488]"
                  strokeWidth={1.75}
                />
                <span>
                  Running deterministic queries and retrieving report evidence...
                </span>
              </div>
            )}

            {error && (
              <NoticeBanner tone="negative" title="Request Failed:">
                {error}
              </NoticeBanner>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion();
            }}
            className="border-t border-[#DFE7E3] bg-[#F7FAF9] p-4 flex items-center gap-2.5 rounded-b-[10px]"
          >
            <label htmlFor="assistant-query-input" className="sr-only">
              Ask a financial analysis question
            </label>
            <input
              id="assistant-query-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a numerical, narrative, or mixed question about Zemen, Coopbank Oromia, or Co-op Bank Kenya..."
              className="h-10 flex-1 rounded-lg border border-[#DFE7E3] bg-white px-3.5 text-sm text-[#172B2A] placeholder:text-[#94A3B8]"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 3}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 text-sm font-medium text-white hover:bg-[#0F766E] disabled:opacity-50 transition-colors"
            >
              <Send className="h-4 w-4" strokeWidth={1.75} />
              <span>Ask</span>
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
