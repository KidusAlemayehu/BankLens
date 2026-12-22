'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  HelpCircle,
  Loader2,
  Save,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  apiFetch,
  formatFileSize,
  proposeMetricsWithAgentApi,
  setReportPublishedApi,
  updateReportMetadataApi,
  verifyMetricApi,
  verifyReportApi,
} from '@/lib/api';
import type {
  AnnualReportItem,
  IngestionJobItem,
  ReportMetricItem,
} from '@/lib/types';
import { useAuth } from '@/components/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, NoticeBanner } from '@/components/ui/Primitives';

interface ReportWorkflowPanelProps {
  report: AnnualReportItem;
  onReportUpdated: (updated: AnnualReportItem) => void;
  onJumpToPage: (page: number) => void;
  onJobCompleted?: () => void;
}

export function ReportWorkflowPanel({
  report,
  onReportUpdated,
  onJumpToPage,
  onJobCompleted,
}: ReportWorkflowPanelProps) {
  const { user, token, setLoginModalOpen } = useAuth();
  const [activeTab, setActiveTab] = useState<'metrics' | 'metadata' | 'jobs'>(
    'metrics'
  );

  const [metrics, setMetrics] = useState<ReportMetricItem[]>([]);
  const [jobs, setJobs] = useState<IngestionJobItem[]>([]);
  const [loadingWorkflow, setLoadingWorkflow] = useState(false);

  // Per-metric review inline edit notes / values
  const [metricNotes, setMetricNotes] = useState<Record<number, string>>({});
  const [metricValues, setMetricValues] = useState<Record<number, string>>({});
  const [metricScales, setMetricScales] = useState<Record<number, string>>({});
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [verifyingReport, setVerifyingReport] = useState(false);
  const [workflowFeedback, setWorkflowFeedback] = useState<{
    tone: 'positive' | 'negative' | 'info';
    text: string;
  } | null>(null);

  // Metadata form state
  const [title, setTitle] = useState(report.title);
  const [fyLabel, setFyLabel] = useState(report.financial_year_label || '');
  const [periodStart, setPeriodStart] = useState(report.period_start || '');
  const [periodEnd, setPeriodEnd] = useState(report.period_end || '');
  const [publicationDate, setPublicationDate] = useState(
    report.publication_date || ''
  );
  const [currencyCode, setCurrencyCode] = useState(report.currency_code || '');
  const [unitScale, setUnitScale] = useState(report.unit_scale || 'unknown');
  const [reportingBasis, setReportingBasis] = useState(
    report.reporting_basis || 'unknown'
  );
  const [auditorName, setAuditorName] = useState(report.auditor_name || '');
  const [description, setDescription] = useState(report.description || '');
  const [savingMetadata, setSavingMetadata] = useState(false);

  const refreshWorkflowData = useCallback(() => {
    Promise.all([
      apiFetch<{ metrics: ReportMetricItem[] }>(
        `/reports/${encodeURIComponent(report.report_key)}/metrics`,
        { token }
      ),
      apiFetch<{ jobs: IngestionJobItem[] }>(
        `/reports/${encodeURIComponent(report.report_key)}/jobs`,
        { token }
      ),
    ])
      .then(([metricsRes, jobsRes]) => {
        setMetrics(Array.isArray(metricsRes?.metrics) ? metricsRes.metrics : []);
        setJobs(Array.isArray(jobsRes?.jobs) ? jobsRes.jobs : []);
      })
      .catch(() => {
        // keep silent when unauthorized or offline
      })
      .finally(() => {
        setLoadingWorkflow(false);
      });
  }, [report.report_key, token]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ metrics: ReportMetricItem[] }>(
        `/reports/${encodeURIComponent(report.report_key)}/metrics`,
        { token }
      ),
      apiFetch<{ jobs: IngestionJobItem[] }>(
        `/reports/${encodeURIComponent(report.report_key)}/jobs`,
        { token }
      ),
    ])
      .then(([metricsRes, jobsRes]) => {
        if (!active) return;
        setMetrics(Array.isArray(metricsRes?.metrics) ? metricsRes.metrics : []);
        setJobs(Array.isArray(jobsRes?.jobs) ? jobsRes.jobs : []);
      })
      .catch(() => {
        // keep silent when unauthorized or offline
      });
    return () => {
      active = false;
    };
  }, [report.report_key, token]);

  // Poll active jobs automatically while queued/running
  const hasRunningJob = jobs.some(
    (j) => j.status === 'queued' || j.status === 'running'
  );
  useEffect(() => {
    if (!hasRunningJob) return;
    const timer = window.setInterval(async () => {
      try {
        const jobsRes = await apiFetch<{ jobs: IngestionJobItem[] }>(
          `/reports/${encodeURIComponent(report.report_key)}/jobs`,
          { token }
        );
        const jobsList = Array.isArray(jobsRes?.jobs) ? jobsRes.jobs : [];
        setJobs(jobsList);
        const stillRunning = jobsList.some(
          (j) => j.status === 'queued' || j.status === 'running'
        );
        if (!stillRunning) {
          refreshWorkflowData();
          onJobCompleted?.();
        }
      } catch {
        // ignore transient poll failure
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [hasRunningJob, refreshWorkflowData, onJobCompleted, report.report_key, token]);

  const canConfirmMetadata = Boolean(
    user &&
      (user.capabilities.can_verify_metrics ||
        (user.id === report.uploaded_by &&
          report.verification_status !== 'verified'))
  );
  const isSeeded = (report.source_type ?? 'seeded') === 'seeded';
  const canVerify = Boolean(user?.capabilities.can_verify_metrics);

  async function handleVerifyMetric(
    m: ReportMetricItem,
    status: 'verified' | 'rejected' | 'needs_clarification'
  ) {
    if (!token || !canVerify) {
      setLoginModalOpen(true);
      return;
    }

    setVerifyingId(m.id);
    setWorkflowFeedback(null);
    try {
      const editedValRaw = metricValues[m.id];
      const parsedVal =
        editedValRaw !== undefined && editedValRaw.trim() !== ''
          ? Number.parseFloat(editedValRaw)
          : undefined;

      const res = await verifyMetricApi(
        m.id,
        {
          verification_status: status,
          ...(parsedVal !== undefined && !Number.isNaN(parsedVal)
            ? { value_numeric: parsedVal }
            : {}),
          ...(metricScales[m.id] ? { unit_scale: metricScales[m.id] } : {}),
          notes:
            metricNotes[m.id] !== undefined ? metricNotes[m.id] : m.notes,
        },
        token
      );

      setMetrics((prev) =>
        prev.map((row) =>
          row.id === m.id
            ? {
                ...row,
                verification_status: status,
                value_numeric: parsedVal ?? row.value_numeric,
                unit_scale: metricScales[m.id] ?? row.unit_scale,
                notes:
                  metricNotes[m.id] !== undefined
                    ? metricNotes[m.id]
                    : row.notes,
              }
            : row
        )
      );
      onReportUpdated({
        ...report,
        verification_status: res.report_verification_status,
        // Leaving "verified" withdraws the report on the server too.
        ...(res.report_verification_status === 'verified' || isSeeded
          ? {}
          : { published_at: null, is_public: false }),
      });
      setWorkflowFeedback({
        tone: 'positive',
        text: `${m.metric_name} marked ${status.replaceAll('_', ' ')}. Report verification is now ${res.report_verification_status.replaceAll('_', ' ')}.`,
      });
    } catch (err) {
      setWorkflowFeedback({
        tone: 'negative',
        text: err instanceof Error ? err.message : 'Unable to update metric.',
      });
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleVerifyReport(
    status: 'verified' | 'rejected' | 'needs_clarification'
  ) {
    if (!token || !canVerify) {
      setLoginModalOpen(true);
      return;
    }
    setVerifyingReport(true);
    setWorkflowFeedback(null);
    try {
      const res = await verifyReportApi(
        report.report_key,
        { verification_status: status },
        token
      );
      onReportUpdated(res.data);
      setWorkflowFeedback({
        tone: 'positive',
        text: `Report verification status updated to ${status.replaceAll('_', ' ')}.`,
      });
    } catch (err) {
      setWorkflowFeedback({
        tone: 'negative',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to update report verification status.',
      });
    } finally {
      setVerifyingReport(false);
    }
  }

  async function handlePublish(published: boolean) {
    if (!token || !canVerify) {
      setLoginModalOpen(true);
      return;
    }
    setVerifyingReport(true);
    setWorkflowFeedback(null);
    try {
      const res = await setReportPublishedApi(
        report.report_key,
        published,
        token
      );
      onReportUpdated(res.data);
      setWorkflowFeedback({
        tone: 'positive',
        text: published
          ? 'Report published. Everyone can now read it, and its verified figures appear in analytics.'
          : 'Report withdrawn. Only reviewers and its uploader can see it now.',
      });
    } catch (err) {
      setWorkflowFeedback({
        tone: 'negative',
        text:
          err instanceof Error ? err.message : 'Unable to change publication.',
      });
    } finally {
      setVerifyingReport(false);
    }
  }

  async function handleRunAgent() {
    if (!token || !canVerify) {
      setLoginModalOpen(true);
      return;
    }
    setVerifyingReport(true);
    setWorkflowFeedback(null);
    try {
      const res = await proposeMetricsWithAgentApi(report.report_key, token);
      refreshWorkflowData();
      setWorkflowFeedback({
        tone: 'positive',
        text: `AI review agent proposed ${res.proposals_count} pending figure(s) (${res.elapsed_ms} ms). Review and verify each proposal before it enters analytics.`,
      });
    } catch (err) {
      setWorkflowFeedback({
        tone: 'negative',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to run extraction review agent.',
      });
    } finally {
      setVerifyingReport(false);
    }
  }

  async function handleSaveMetadata(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !canConfirmMetadata) {
      setLoginModalOpen(true);
      return;
    }
    setSavingMetadata(true);
    setWorkflowFeedback(null);
    try {
      const res = await updateReportMetadataApi(
        report.report_key,
        {
          title: title.trim(),
          financial_year_label: fyLabel.trim() || null,
          period_start: periodStart || null,
          period_end: periodEnd || null,
          publication_date: publicationDate || null,
          currency_code: currencyCode.trim().toUpperCase() || null,
          unit_scale: unitScale,
          reporting_basis: reportingBasis,
          auditor_name: auditorName.trim() || null,
          description: description.trim() || null,
        },
        token
      );
      onReportUpdated(res.data);
      refreshWorkflowData();
      setWorkflowFeedback({
        tone: 'positive',
        text: 'Report metadata confirmed and synchronized with pending metrics.',
      });
    } catch (err) {
      setWorkflowFeedback({
        tone: 'negative',
        text: err instanceof Error ? err.message : 'Unable to update metadata.',
      });
    } finally {
      setSavingMetadata(false);
    }
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-col gap-3 border-b border-[#DFE7E3] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#172B2A]">
            Provenance, Metadata Confirmation &amp; Metric Verification
          </h2>
          <p className="text-xs text-[#64748B]">
            Source: {report.source_type ?? 'seeded'}
            {report.uploader ? ` · Uploaded by ${report.uploader.name}` : ''}
            {report.original_filename ? ` · File: ${report.original_filename}` : ''}
            {report.file_size_bytes
              ? ` (${formatFileSize(report.file_size_bytes)})`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('metrics')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'metrics'
                ? 'bg-[#E7EFEC] text-[#0F766E]'
                : 'text-[#64748B] hover:bg-[#F7FAF9] hover:text-[#172B2A]'
            }`}
          >
            Financial Metrics ({metrics.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('metadata')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'metadata'
                ? 'bg-[#E7EFEC] text-[#0F766E]'
                : 'text-[#64748B] hover:bg-[#F7FAF9] hover:text-[#172B2A]'
            }`}
          >
            Confirm Metadata
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('jobs')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'jobs'
                ? 'bg-[#E7EFEC] text-[#0F766E]'
                : 'text-[#64748B] hover:bg-[#F7FAF9] hover:text-[#172B2A]'
            }`}
          >
            Pipeline Jobs ({jobs.length})
          </button>
        </div>
      </div>

      {workflowFeedback && (
        <NoticeBanner tone={workflowFeedback.tone}>
          {workflowFeedback.text}
        </NoticeBanner>
      )}

      {activeTab === 'metrics' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#64748B]">
              Only <strong className="text-[#172B2A]">verified</strong> metrics of published reports feed the analytics dashboard and peer comparisons. Candidate facts below show page provenance for review.
            </p>
            {canVerify && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={verifyingReport}
                  onClick={() => void handleVerifyReport('verified')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-xs font-medium text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Approve Report</span>
                </button>
                <button
                  type="button"
                  disabled={verifyingReport}
                  onClick={() => void handleVerifyReport('rejected')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Reject Report</span>
                </button>
                {!isSeeded && (
                  <button
                    type="button"
                    disabled={verifyingReport}
                    onClick={() => void handleRunAgent()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-1 text-xs font-medium text-[#3730A3] hover:bg-[#E0E7FF] disabled:opacity-50"
                  >
                    <span>Propose Missing (AI)</span>
                  </button>
                )}
                {!isSeeded && (
                  <button
                    type="button"
                    disabled={
                      verifyingReport ||
                      (!report.published_at &&
                        report.verification_status !== 'verified')
                    }
                    title={
                      !report.published_at &&
                      report.verification_status !== 'verified'
                        ? 'Verify the report before publishing it'
                        : undefined
                    }
                    onClick={() => void handlePublish(!report.published_at)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-[#E7EFEC] disabled:opacity-50"
                  >
                    <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>
                      {report.published_at ? 'Unpublish Report' : 'Publish Report'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {loadingWorkflow ? (
            <div className="flex items-center gap-2 py-6 text-xs text-[#64748B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0D9488]" strokeWidth={1.75} />
              <span>Loading extracted metrics...</span>
            </div>
          ) : metrics.length === 0 ? (
            <div className="rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] px-4 py-6 text-center text-xs text-[#64748B]">
              No candidate or verified financial metrics recorded yet for this report.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#DFE7E3]">
              <table className="min-w-full divide-y divide-[#DFE7E3] text-xs">
                <thead className="bg-[#F7FAF9] text-left text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Metric</th>
                    <th className="px-3 py-2.5 font-medium text-right">Value</th>
                    <th className="px-3 py-2.5 font-medium">Source Page &amp; Label</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    {canVerify && (
                      <th className="px-3 py-2.5 font-medium text-right">
                        Reviewer Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE7E3] bg-white">
                  {metrics.map((m) => {
                    const ev = m.evidence[0];
                    return (
                      <tr key={m.id} className="hover:bg-[#F7FAF9]">
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5 font-medium text-[#172B2A]">
                            <span>{m.metric_name}</span>
                            {ev?.extraction_method === 'agent_proposal' && (
                              <span className="rounded border border-[#C7D2FE] bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-medium text-[#3730A3]">
                                AI Proposal
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {m.currency_code} ({m.unit_scale}) · {m.reporting_basis}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {canVerify && m.verification_status !== 'verified' ? (
                            <div className="flex flex-col items-end">
                            <input
                              type="number"
                              step="any"
                              aria-label={`Confirmed value for ${m.metric_name}`}
                              value={
                                metricValues[m.id] ?? String(m.value_numeric)
                              }
                              onChange={(e) =>
                                setMetricValues((prev) => ({
                                  ...prev,
                                  [m.id]: e.target.value,
                                }))
                              }
                              className="w-32 rounded border border-[#DFE7E3] px-2 py-1 text-right text-xs font-medium text-[#172B2A] outline-none focus:border-[#0D9488]"
                            />
                            {m.unit_type === 'currency' && (
                              <select
                                aria-label={`Unit scale for ${m.metric_name}`}
                                value={metricScales[m.id] ?? m.unit_scale}
                                onChange={(e) =>
                                  setMetricScales((prev) => ({
                                    ...prev,
                                    [m.id]: e.target.value,
                                  }))
                                }
                                className="mt-1 w-32 rounded border border-[#DFE7E3] bg-white px-2 py-1 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
                              >
                                <option value="unknown" disabled>
                                  Choose scale
                                </option>
                                <option value="units">Units</option>
                                <option value="thousands">Thousands</option>
                                <option value="millions">Millions</option>
                                <option value="billions">Billions</option>
                              </select>
                            )}
                            </div>
                          ) : (
                            <span className="font-medium text-[#172B2A]">
                              {m.value_numeric.toLocaleString('en-US', {
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {ev ? (
                            <div className="space-y-0.5">
                              <button
                                type="button"
                                onClick={() => onJumpToPage(ev.page_number)}
                                className="font-medium text-[#0F766E] hover:underline"
                              >
                                Jump to p. {ev.page_number}
                              </button>
                              <div className="text-[11px] text-[#64748B]">
                                {ev.original_label} ({ev.raw_value_text})
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={m.verification_status} />
                          {m.notes && (
                            <div className="mt-1 max-w-[200px] truncate text-[11px] text-[#64748B]">
                              {m.notes}
                            </div>
                          )}
                        </td>
                        {canVerify && (
                          <td className="px-3 py-2.5 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              <input
                                type="text"
                                placeholder="Reviewer note (optional)"
                                value={metricNotes[m.id] ?? m.notes ?? ''}
                                onChange={(e) =>
                                  setMetricNotes((prev) => ({
                                    ...prev,
                                    [m.id]: e.target.value,
                                  }))
                                }
                                className="w-44 rounded border border-[#DFE7E3] px-2 py-1 text-[11px] text-[#172B2A] outline-none focus:border-[#0D9488]"
                              />
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={verifyingId === m.id}
                                  onClick={() =>
                                    void handleVerifyMetric(m, 'verified')
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                                  <span>Verify</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={verifyingId === m.id}
                                  onClick={() =>
                                    void handleVerifyMetric(
                                      m,
                                      'needs_clarification'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#B45309] hover:bg-[#FEF3C7] disabled:opacity-50"
                                >
                                  <HelpCircle className="h-3 w-3" strokeWidth={1.75} />
                                  <span>Clarify</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={verifyingId === m.id}
                                  onClick={() =>
                                    void handleVerifyMetric(m, 'rejected')
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-50"
                                >
                                  <XCircle className="h-3 w-3" strokeWidth={1.75} />
                                  <span>Reject</span>
                                </button>
                              </div>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'metadata' && (
        <form onSubmit={handleSaveMetadata} className="space-y-4">
          {!canConfirmMetadata && (
            <NoticeBanner tone="info">
              Sign in as the report uploader or an authorized reviewer to edit or confirm reporting period metadata.
            </NoticeBanner>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#172B2A]">
                Report title
              </label>
              <input
                type="text"
                disabled={!canConfirmMetadata}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Financial year
              </label>
              <input
                type="text"
                disabled={!canConfirmMetadata}
                value={fyLabel}
                onChange={(e) => setFyLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Period start
              </label>
              <input
                type="date"
                disabled={!canConfirmMetadata}
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Period end
              </label>
              <input
                type="date"
                disabled={!canConfirmMetadata}
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Publication date
              </label>
              <input
                type="date"
                disabled={!canConfirmMetadata}
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Currency code
              </label>
              <input
                type="text"
                maxLength={3}
                disabled={!canConfirmMetadata}
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs uppercase text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Unit scale
              </label>
              <select
                disabled={!canConfirmMetadata}
                value={unitScale}
                onChange={(e) => setUnitScale(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              >
                <option value="unknown">Unknown</option>
                <option value="thousands">Thousands</option>
                <option value="millions">Millions</option>
                <option value="billions">Billions</option>
                <option value="units">Units</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Reporting basis
              </label>
              <select
                disabled={!canConfirmMetadata}
                value={reportingBasis}
                onChange={(e) => setReportingBasis(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              >
                <option value="unknown">Unknown</option>
                <option value="consolidated">Consolidated</option>
                <option value="bank_only">Bank Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B2A]">
                Auditor name
              </label>
              <input
                type="text"
                disabled={!canConfirmMetadata}
                value={auditorName}
                onChange={(e) => setAuditorName(e.target.value)}
                placeholder="Optional"
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#172B2A]">
                Notes / description
              </label>
              <input
                type="text"
                disabled={!canConfirmMetadata}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional provenance notes"
                className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
              />
            </div>
          </div>

          {canConfirmMetadata && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingMetadata}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F766E] disabled:opacity-50"
              >
                {savingMetadata ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                ) : (
                  <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                <span>
                  {savingMetadata ? 'Saving...' : 'Confirm & Save Metadata'}
                </span>
              </button>
            </div>
          )}
        </form>
      )}

      {activeTab === 'jobs' && (
        <div className="space-y-2.5">
          {jobs.length === 0 ? (
            <div className="rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] px-4 py-6 text-center text-xs text-[#64748B]">
              Seeded report — imported via verified corpus seeder (no queue jobs required).
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-2 rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[#0D9488]" strokeWidth={1.75} />
                    <span className="font-medium text-[#172B2A]">
                      Job #{job.id} · {job.job_type}
                    </span>
                    <StatusBadge status={job.status} />
                  </div>
                  <div className="text-[11px] text-[#64748B] tabular-nums">
                    Attempts: {job.attempts} · Progress: {job.progress_percent}%
                    {job.completed_at ? ` · Completed ${job.completed_at}` : ''}
                  </div>
                  {job.error_message && (
                    <div className="text-[11px] text-[#DC2626]">
                      Error: {job.error_message}
                    </div>
                  )}
                </div>
                <div className="h-1.5 w-36 overflow-hidden rounded-full bg-[#DFE7E3]">
                  <div
                    className="h-full bg-[#0D9488]"
                    style={{ width: `${job.progress_percent}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {!user && (
        <div className="flex items-center justify-between rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] px-3.5 py-2.5 text-xs">
          <span className="text-[#64748B]">
            Need to edit report metadata or review candidate financial metrics?
          </span>
          <button
            type="button"
            onClick={() => setLoginModalOpen(true)}
            className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline"
          >
            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Sign in</span>
          </button>
        </div>
      )}
    </Card>
  );
}
