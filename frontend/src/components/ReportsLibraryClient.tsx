'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Filter,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  ApiError,
  apiFetch,
  formatFileSize,
  registerBankApi,
  uploadReportWithProgress,
} from '@/lib/api';
import type {
  AnnualReportItem,
  BankSummary,
  IngestionJobItem,
} from '@/lib/types';
import { useAuth } from '@/components/AuthContext';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, NoticeBanner, PageHeader } from '@/components/ui/Primitives';

interface QueuedFileItem {
  id: string;
  file: File;
  customTitle: string;
  customFy: string;
}

interface SubmittedUploadState {
  id: string;
  filename: string;
  status: 'uploading' | 'queued' | 'running' | 'completed' | 'failed' | 'duplicate' | 'error';
  progress: number;
  report?: AnnualReportItem;
  job?: IngestionJobItem;
  message?: string;
}

export function ReportsLibraryClient({
  initialReports,
  initialBanks,
}: {
  initialReports: AnnualReportItem[];
  initialBanks: BankSummary[];
}) {
  const { user, token, setLoginModalOpen } = useAuth();

  const [reports, setReports] = useState<AnnualReportItem[]>(initialReports);
  const [banks, setBanks] = useState<BankSummary[]>(initialBanks);
  const [loadingReports, setLoadingReports] = useState(false);

  // Filters
  const [filterBank, setFilterBank] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [filterExtraction, setFilterExtraction] = useState('');
  const [filterVerification, setFilterVerification] = useState('');

  // Upload Drawer toggle & queue
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [queuedFiles, setQueuedFiles] = useState<QueuedFileItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissions, setSubmissions] = useState<SubmittedUploadState[]>([]);

  // Upload metadata form
  const [selectedBankId, setSelectedBankId] = useState<string>(
    initialBanks[0] ? String(initialBanks[0].id) : ''
  );
  const [metadataUnknown, setMetadataUnknown] = useState(false);
  const [financialYear, setFinancialYear] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [currencyCode, setCurrencyCode] = useState('');
  const [unitScale, setUnitScale] = useState('unknown');
  const [reportingBasis, setReportingBasis] = useState('unknown');
  const [description, setDescription] = useState('');

  // Inline Register Bank panel
  const [showNewBankForm, setShowNewBankForm] = useState(false);
  const [newBankName, setNewBankName] = useState('');
  const [newBankShort, setNewBankShort] = useState('');
  const [newBankCountry, setNewBankCountry] = useState('Ethiopia');
  const [newBankCurrency, setNewBankCurrency] = useState('ETB');
  const [newBankError, setNewBankError] = useState<string | null>(null);
  const [registeringBank, setRegisteringBank] = useState(false);

  const loadReports = useCallback(
    async (authToken?: string | null) => {
      setLoadingReports(true);
      try {
        const params = new URLSearchParams();
        if (filterBank) params.set('bank', filterBank);
        if (filterYear) params.set('year', filterYear);
        if (filterSource) params.set('source_type', filterSource);
        if (filterExtraction) params.set('extraction_status', filterExtraction);
        if (filterVerification) params.set('verification_status', filterVerification);

        const qs = params.toString();
        const res = await apiFetch<{ data: AnnualReportItem[] }>(
          `/reports${qs ? `?${qs}` : ''}`,
          { token: authToken ?? token }
        );
        setReports(res.data);
      } catch {
        // retain current rows if transient error occurs
      } finally {
        setLoadingReports(false);
      }
    },
    [
      filterBank,
      filterYear,
      filterSource,
      filterExtraction,
      filterVerification,
      token,
    ]
  );

  useEffect(() => {
    void loadReports(token);
  }, [loadReports, token]);

  // Poll active queued/running submissions every 3 seconds
  const activePollTargets = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.report &&
          (s.status === 'queued' || s.status === 'running')
      ),
    [submissions]
  );

  useEffect(() => {
    if (activePollTargets.length === 0) {
      return;
    }

    const timer = window.setInterval(async () => {
      let anyFinished = false;
      for (const item of activePollTargets) {
        if (!item.report) continue;
        try {
          const res = await apiFetch<{ jobs: IngestionJobItem[] }>(
            `/reports/${encodeURIComponent(item.report.report_key)}/jobs`,
            { token }
          );
          const latest = res.jobs[0];
          if (!latest) continue;

          setSubmissions((prev) =>
            prev.map((row) =>
              row.id === item.id
                ? {
                    ...row,
                    job: latest,
                    progress: latest.progress_percent,
                    status:
                      latest.status === 'completed'
                        ? 'completed'
                        : latest.status === 'failed'
                          ? 'failed'
                          : latest.status === 'running'
                            ? 'running'
                            : 'queued',
                    message: latest.error_message || row.message,
                  }
                : row
            )
          );

          if (latest.status === 'completed' || latest.status === 'failed') {
            anyFinished = true;
          }
        } catch {
          // ignore transient poll errors
        }
      }

      if (anyFinished) {
        void loadReports(token);
      }
    }, 3000);

    return () => window.clearInterval(timer);
  }, [activePollTargets, token, loadReports]);

  const distinctYears = useMemo(() => {
    const years = new Set<string>();
    for (const r of initialReports) {
      if (r.financial_year_label) years.add(r.financial_year_label);
    }
    for (const r of reports) {
      if (r.financial_year_label) years.add(r.financial_year_label);
    }
    return Array.from(years).sort();
  }, [initialReports, reports]);

  function addFilesToQueue(fileList: FileList | File[]) {
    setFileError(null);
    const incoming = Array.from(fileList);
    const rejected: string[] = [];
    const accepted: QueuedFileItem[] = [];

    for (const file of incoming) {
      const isPdf =
        file.type === 'application/pdf' ||
        file.type === 'application/x-pdf' ||
        file.name.toLowerCase().endsWith('.pdf');

      if (!isPdf) {
        rejected.push(`${file.name} is not a PDF document`);
        continue;
      }
      if (file.size > 50 * 1024 * 1024) {
        rejected.push(`${file.name} exceeds the 50 MB upload limit`);
        continue;
      }

      accepted.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        customTitle: file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
        customFy: '',
      });
    }

    if (rejected.length > 0) {
      setFileError(rejected.join('. '));
    }
    if (accepted.length > 0) {
      setQueuedFiles((prev) => [...prev, ...accepted]);
    }
  }

  function removeQueuedFile(id: string) {
    setQueuedFiles((prev) => prev.filter((f) => f.id !== id));
  }

  async function handleRegisterBank(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setLoginModalOpen(true);
      return;
    }

    setNewBankError(null);
    setRegisteringBank(true);
    try {
      const res = await registerBankApi(
        {
          name: newBankName.trim(),
          short_name: newBankShort.trim() || undefined,
          country: newBankCountry.trim(),
          currency_code: newBankCurrency.trim().toUpperCase(),
        },
        token
      );
      const created = res.data;
      setBanks((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setSelectedBankId(String(created.id));
      setCurrencyCode(created.currency_code);
      setShowNewBankForm(false);
      setNewBankName('');
      setNewBankShort('');
    } catch (err) {
      setNewBankError(
        err instanceof Error ? err.message : 'Unable to register bank.'
      );
    } finally {
      setRegisteringBank(false);
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFileError(null);

    if (!user || !token) {
      setLoginModalOpen(true);
      return;
    }
    if (!selectedBankId) {
      setFileError('Please select or register a bank before uploading.');
      return;
    }
    if (queuedFiles.length === 0) {
      setFileError('Please select at least one PDF file to upload.');
      return;
    }

    setIsSubmitting(true);
    const itemsToSubmit = [...queuedFiles];
    setQueuedFiles([]);

    for (const item of itemsToSubmit) {
      const subId = `sub-${item.id}`;
      setSubmissions((prev) => [
        {
          id: subId,
          filename: item.file.name,
          status: 'uploading',
          progress: 0,
        },
        ...prev,
      ]);

      const formData = new FormData();
      formData.append('file', item.file);
      formData.append('bank_id', selectedBankId);
      if (item.customTitle.trim()) {
        formData.append('title', item.customTitle.trim());
      }

      if (!metadataUnknown) {
        const fy = (item.customFy || financialYear).trim();
        if (fy) formData.append('financial_year_label', fy);
        if (periodStart) formData.append('period_start', periodStart);
        if (periodEnd) formData.append('period_end', periodEnd);
        if (publicationDate) formData.append('publication_date', publicationDate);
      }

      if (currencyCode.trim()) {
        formData.append('currency_code', currencyCode.trim().toUpperCase());
      }
      if (unitScale) formData.append('unit_scale', unitScale);
      if (reportingBasis) formData.append('reporting_basis', reportingBasis);
      if (description.trim()) formData.append('description', description.trim());

      try {
        const res = await uploadReportWithProgress(formData, token, (pct) => {
          setSubmissions((prev) =>
            prev.map((row) =>
              row.id === subId ? { ...row, progress: pct } : row
            )
          );
        });

        setSubmissions((prev) =>
          prev.map((row) =>
            row.id === subId
              ? {
                  ...row,
                  status: 'queued',
                  progress: 5,
                  report: res.report,
                  job: res.job,
                  message: 'Queued for PDF text/table extraction and indexing.',
                }
              : row
          )
        );
        void loadReports(token);
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          const existing = (err.payload?.existing_report ?? undefined) as
            | AnnualReportItem
            | undefined;
          setSubmissions((prev) =>
            prev.map((row) =>
              row.id === subId
                ? {
                    ...row,
                    status: 'duplicate',
                    progress: 100,
                    report: existing,
                    message: err.message,
                  }
                : row
            )
          );
        } else {
          setSubmissions((prev) =>
            prev.map((row) =>
              row.id === subId
                ? {
                    ...row,
                    status: 'error',
                    progress: 0,
                    message:
                      err instanceof Error ? err.message : 'Upload failed.',
                  }
                : row
            )
          );
        }
      }
    }

    setIsSubmitting(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Annual Report Library"
        description="Audited seeded annual reports alongside dynamically uploaded institution PDFs with SHA-256 provenance, queue ingestion tracking, and human verification."
        actions={
          <button
            type="button"
            onClick={() => setShowUploadPanel((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F766E]"
          >
            <UploadCloud className="h-4 w-4" strokeWidth={1.75} />
            <span>{showUploadPanel ? 'Hide Upload Panel' : 'Upload Annual Report'}</span>
          </button>
        }
      />

      {showUploadPanel && (
        <Card className="p-6">
          <div className="flex flex-col gap-1 border-b border-[#DFE7E3] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172B2A]">
                Upload Annual Report PDF
              </h2>
              <p className="text-xs text-[#64748B]">
                PDFs are stored privately, deduplicated via SHA-256 checksum, extracted through the unified queue worker, and queued for metric verification.
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="self-start rounded-lg border border-[#0D9488] px-3 py-1.5 text-xs font-medium text-[#0F766E] hover:bg-[#E7EFEC]"
              >
                Sign in to upload
              </button>
            )}
          </div>

          {!user ? (
            <div className="mt-4">
              <NoticeBanner tone="info" title="Authentication required">
                Sign in with an uploader, reviewer, or administrator account to upload new PDFs or register institutions. Read-only access to the seeded corpus remains public.
              </NoticeBanner>
            </div>
          ) : !user.capabilities.can_upload_reports ? (
            <div className="mt-4">
              <NoticeBanner tone="warning" title="Insufficient permissions">
                Your current account role ({user.role}) has read-only access. Sign in as an analyst or reviewer to submit new annual reports.
              </NoticeBanner>
            </div>
          ) : (
            <form onSubmit={handleUploadSubmit} className="mt-5 space-y-5">
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files?.length) {
                    addFilesToQueue(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors ${
                  dragActive
                    ? 'border-[#0D9488] bg-[#E7EFEC]/70'
                    : 'border-[#CBD5E1] bg-[#F7FAF9] hover:border-[#0D9488]/60 hover:bg-[#E7EFEC]/30'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  className="hidden"
                  data-testid="pdf-file-input"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      addFilesToQueue(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <UploadCloud className="h-7 w-7 text-[#0D9488]" strokeWidth={1.75} />
                <div className="mt-2 text-sm font-medium text-[#172B2A]">
                  Drag and drop PDF annual reports here, or click to browse
                </div>
                <div className="mt-1 text-xs text-[#64748B]">
                  PDF documents only (%PDF- validated server-side) · Up to 50 MB per report · Multiple files supported
                </div>
              </div>

              {fileError && (
                <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{fileError}</span>
                </div>
              )}

              {/* Selected file queue */}
              {queuedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#172B2A]">
                    Selected PDFs ({queuedFiles.length})
                  </div>
                  <div className="divide-y divide-[#DFE7E3] rounded-lg border border-[#DFE7E3] bg-white">
                    {queuedFiles.map((qf) => (
                      <div
                        key={qf.id}
                        className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText
                            className="h-4 w-4 shrink-0 text-[#0D9488]"
                            strokeWidth={1.75}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-[#172B2A]">
                              {qf.file.name}
                            </div>
                            <div className="text-[11px] text-[#64748B] tabular-nums">
                              {formatFileSize(qf.file.size)}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                          <input
                            type="text"
                            aria-label={`Title for ${qf.file.name}`}
                            value={qf.customTitle}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQueuedFiles((prev) =>
                                prev.map((x) =>
                                  x.id === qf.id ? { ...x, customTitle: val } : x
                                )
                              );
                            }}
                            placeholder="Report title (optional)"
                            className="w-48 rounded-md border border-[#DFE7E3] px-2 py-1 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
                          />
                          {queuedFiles.length > 1 && !metadataUnknown && (
                            <input
                              type="text"
                              aria-label={`Financial year for ${qf.file.name}`}
                              value={qf.customFy}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQueuedFiles((prev) =>
                                  prev.map((x) =>
                                    x.id === qf.id ? { ...x, customFy: val } : x
                                  )
                                );
                              }}
                              placeholder="FY (optional)"
                              className="w-24 rounded-md border border-[#DFE7E3] px-2 py-1 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => removeQueuedFile(qf.id)}
                            aria-label={`Remove ${qf.file.name}`}
                            className="rounded-md p-1 text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bank + Metadata */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2 lg:col-span-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="upload-bank"
                      className="block text-xs font-medium text-[#172B2A]"
                    >
                      Institution
                    </label>
                    {user.capabilities.can_register_banks && (
                      <button
                        type="button"
                        onClick={() => setShowNewBankForm((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0D9488] hover:underline"
                      >
                        <Plus className="h-3 w-3" strokeWidth={1.75} />
                        <span>Register new bank</span>
                      </button>
                    )}
                  </div>
                  <select
                    id="upload-bank"
                    value={selectedBankId}
                    onChange={(e) => setSelectedBankId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488]"
                  >
                    <option value="">Select bank...</option>
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.country} · {b.currency_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="upload-fy"
                      className="block text-xs font-medium text-[#172B2A]"
                    >
                      Financial year
                    </label>
                    <label className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                      <input
                        type="checkbox"
                        checked={metadataUnknown}
                        onChange={(e) => setMetadataUnknown(e.target.checked)}
                        className="accent-[#0D9488]"
                      />
                      <span>Mark dates unknown</span>
                    </label>
                  </div>
                  <input
                    id="upload-fy"
                    type="text"
                    disabled={metadataUnknown}
                    value={metadataUnknown ? '' : financialYear}
                    onChange={(e) => setFinancialYear(e.target.value)}
                    placeholder="e.g. 2025 or 2024/25"
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9] disabled:text-[#94A3B8]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-currency"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Reporting currency
                  </label>
                  <input
                    id="upload-currency"
                    type="text"
                    maxLength={3}
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                    placeholder="Auto from bank if blank (e.g. ETB)"
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm uppercase text-[#172B2A] outline-none focus:border-[#0D9488]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-period-start"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Period start (optional)
                  </label>
                  <input
                    id="upload-period-start"
                    type="date"
                    disabled={metadataUnknown}
                    value={metadataUnknown ? '' : periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-period-end"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Period end (optional)
                  </label>
                  <input
                    id="upload-period-end"
                    type="date"
                    disabled={metadataUnknown}
                    value={metadataUnknown ? '' : periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-pub-date"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Publication date (optional)
                  </label>
                  <input
                    id="upload-pub-date"
                    type="date"
                    disabled={metadataUnknown}
                    value={metadataUnknown ? '' : publicationDate}
                    onChange={(e) => setPublicationDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488] disabled:bg-[#F7FAF9]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="upload-basis"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Reporting basis
                  </label>
                  <select
                    id="upload-basis"
                    value={reportingBasis}
                    onChange={(e) => setReportingBasis(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488]"
                  >
                    <option value="unknown">Unknown (confirm later)</option>
                    <option value="consolidated">Consolidated</option>
                    <option value="bank_only">Bank Only</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="upload-scale"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Reported unit scale
                  </label>
                  <select
                    id="upload-scale"
                    value={unitScale}
                    onChange={(e) => setUnitScale(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488]"
                  >
                    <option value="unknown">Unknown (detect or confirm)</option>
                    <option value="thousands">Thousands (&apos;000)</option>
                    <option value="millions">Millions</option>
                    <option value="billions">Billions</option>
                    <option value="units">Exact Units</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="upload-description"
                    className="block text-xs font-medium text-[#172B2A]"
                  >
                    Description / notes (optional)
                  </label>
                  <input
                    id="upload-description"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Source context or reviewer notes"
                    className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              {/* Inline New Bank Registration Sub-card */}
              {showNewBankForm && user.capabilities.can_register_banks && (
                <div className="rounded-xl border border-[#DFE7E3] bg-[#F7FAF9] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#172B2A]">
                    <Building2 className="h-4 w-4 text-[#0D9488]" strokeWidth={1.75} />
                    <span>Register New Financial Institution</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      placeholder="Full legal name (e.g. Dashen Bank S.C.)"
                      value={newBankName}
                      onChange={(e) => setNewBankName(e.target.value)}
                      className="sm:col-span-2 rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
                    />
                    <input
                      type="text"
                      placeholder="Short name (optional)"
                      value={newBankShort}
                      onChange={(e) => setNewBankShort(e.target.value)}
                      className="rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Country"
                        value={newBankCountry}
                        onChange={(e) => setNewBankCountry(e.target.value)}
                        className="w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
                      />
                      <input
                        type="text"
                        maxLength={3}
                        placeholder="CCY"
                        value={newBankCurrency}
                        onChange={(e) =>
                          setNewBankCurrency(e.target.value.toUpperCase())
                        }
                        className="w-20 rounded-lg border border-[#DFE7E3] bg-white px-2 py-1.5 text-xs uppercase text-[#172B2A] outline-none focus:border-[#0D9488]"
                      />
                    </div>
                  </div>
                  {newBankError && (
                    <div className="text-xs text-[#DC2626]">{newBankError}</div>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={registeringBank || !newBankName.trim()}
                      onClick={(e) => void handleRegisterBank(e)}
                      className="rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0F766E] disabled:opacity-50"
                    >
                      {registeringBank ? 'Registering...' : 'Create Bank Record'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewBankForm(false)}
                      className="rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs text-[#64748B] hover:text-[#172B2A]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-[#DFE7E3] pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting || queuedFiles.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F766E] disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                  ) : (
                    <UploadCloud className="h-4 w-4" strokeWidth={1.75} />
                  )}
                  <span>
                    {isSubmitting
                      ? 'Uploading & Dispatching...'
                      : `Submit ${queuedFiles.length > 0 ? queuedFiles.length : ''} Report${queuedFiles.length === 1 ? '' : 's'}`}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Live submission & processing status */}
          {submissions.length > 0 && (
            <div className="mt-5 space-y-2.5 border-t border-[#DFE7E3] pt-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Recent Upload &amp; Ingestion Progress
              </div>
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {sub.status === 'completed' ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[#15803D]"
                          strokeWidth={1.75}
                        />
                      ) : sub.status === 'failed' || sub.status === 'error' ? (
                        <AlertCircle
                          className="h-4 w-4 text-[#DC2626]"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <Loader2
                          className={`h-4 w-4 text-[#0D9488] ${
                            sub.status === 'duplicate' ? '' : 'animate-spin'
                          }`}
                          strokeWidth={1.75}
                        />
                      )}
                      <span className="text-xs font-medium text-[#172B2A]">
                        {sub.filename}
                      </span>
                      <StatusBadge status={sub.status} />
                    </div>
                    {sub.report && (
                      <Link
                        href={`/reports/${sub.report.report_key}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
                      >
                        <span>Open Report Detail</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </Link>
                    )}
                  </div>
                  {(sub.status === 'uploading' ||
                    sub.status === 'queued' ||
                    sub.status === 'running') && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DFE7E3]">
                      <div
                        className="h-full bg-[#0D9488] transition-all"
                        style={{ width: `${Math.max(5, sub.progress)}%` }}
                      />
                    </div>
                  )}
                  {sub.message && (
                    <p
                      className={`mt-1.5 text-xs ${
                        sub.status === 'error' || sub.status === 'failed'
                          ? 'text-[#DC2626]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {sub.message}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Filter bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <Filter className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Filter Library</span>
          </div>

          <select
            aria-label="Filter by bank"
            value={filterBank}
            onChange={(e) => setFilterBank(e.target.value)}
            className="rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
          >
            <option value="">All Banks</option>
            {banks.map((b) => (
              <option key={b.id} value={b.slug}>
                {b.short_name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by financial year"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
          >
            <option value="">All Financial Years</option>
            {distinctYears.map((yr) => (
              <option key={yr} value={yr}>
                FY {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by provenance source"
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            className="rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
          >
            <option value="">All Sources</option>
            <option value="seeded">Seeded Corpus</option>
            <option value="user_uploaded">User Uploaded</option>
            <option value="admin_uploaded">Admin Uploaded</option>
          </select>

          <select
            aria-label="Filter by processing status"
            value={filterExtraction}
            onChange={(e) => setFilterExtraction(e.target.value)}
            className="rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
          >
            <option value="">All Processing States</option>
            <option value="queued">Queued</option>
            <option value="running">Running</option>
            <option value="extracted">Extracted</option>
            <option value="indexed">Indexed</option>
            <option value="failed">Failed</option>
          </select>

          <select
            aria-label="Filter by verification status"
            value={filterVerification}
            onChange={(e) => setFilterVerification(e.target.value)}
            className="rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1.5 text-xs text-[#172B2A] outline-none focus:border-[#0D9488]"
          >
            <option value="">All Verification States</option>
            <option value="verified">Verified</option>
            <option value="pending_review">Pending Review</option>
            <option value="needs_clarification">Needs Clarification</option>
            <option value="rejected">Rejected</option>
          </select>

          {loadingReports && (
            <Loader2
              className="ml-auto h-4 w-4 animate-spin text-[#0D9488]"
              strokeWidth={1.75}
            />
          )}
        </div>
      </Card>

      {/* Report table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto max-h-[680px]">
          <table className="min-w-full divide-y divide-[#DFE7E3] text-sm">
            <thead className="sticky top-0 z-10 bg-[#F7FAF9] text-left text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Report &amp; Provenance</th>
                <th className="px-5 py-3">Financial Year &amp; Period</th>
                <th className="px-5 py-3">Basis &amp; Currency</th>
                <th className="px-5 py-3 text-right">Pages</th>
                <th className="px-5 py-3">Pipeline &amp; Verification</th>
                <th className="px-5 py-3">SHA-256</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE7E3] bg-white">
              {reports.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-[#64748B]"
                  >
                    No annual reports match the selected filters.
                  </td>
                </tr>
              ) : (
                reports.map((rep) => (
                  <tr
                    key={rep.id}
                    className="hover:bg-[#F7FAF9] transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[#172B2A]">
                          {rep.title}
                        </span>
                        <StatusBadge status={rep.source_type ?? 'seeded'} />
                      </div>
                      <div className="mt-0.5 text-xs text-[#64748B]">
                        {rep.bank?.name} ·{' '}
                        {rep.source_type && rep.source_type !== 'seeded'
                          ? rep.uploader?.name
                            ? `Uploaded by ${rep.uploader.name}`
                            : rep.original_filename || 'Dynamic upload'
                          : rep.auditor_name ?? 'Audited'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#172B2A]">
                        FY {rep.financial_year_label || 'Unknown'}
                      </div>
                      <div className="text-xs text-[#64748B] tabular-nums">
                        {rep.period_start && rep.period_end
                          ? `${rep.period_start} to ${rep.period_end}`
                          : 'Period dates not confirmed'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={rep.reporting_basis || 'unknown'} />
                        <span className="text-xs font-medium text-[#64748B]">
                          {rep.currency_code} ({rep.unit_scale})
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-[#172B2A]">
                      {rep.page_count}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={rep.extraction_status} />
                        <StatusBadge status={rep.verification_status} />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#64748B]">
                      {rep.sha256 ? rep.sha256.slice(0, 12) : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                      <Link
                        href={`/reports/${rep.report_key}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D9488] hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Open Viewer</span>
                      </Link>
                      {rep.source_url && (
                        <a
                          href={rep.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#172B2A]"
                        >
                          <span>Official</span>
                          <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
