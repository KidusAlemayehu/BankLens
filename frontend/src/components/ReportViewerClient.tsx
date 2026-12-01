'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnnualReportItem, ReportPagePayload } from '@/lib/types';
import {
  apiFetch,
  fetchReportPdfBlobUrl,
  getPublicApiBase,
} from '@/lib/api';
import { useAuth } from '@/components/AuthContext';
import { ReportWorkflowPanel } from '@/components/ReportWorkflowPanel';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, NoticeBanner } from '@/components/ui/Primitives';

interface ReportViewerClientProps {
  report: AnnualReportItem;
  initialPage: ReportPagePayload;
  onReloadReport?: () => void;
}

interface SearchMatch {
  page_number: number;
  snippet: string;
}

type FitMode = 'page-width' | 'page-fit' | 'custom';

export function ReportViewerClient({
  report,
  initialPage,
  onReloadReport,
}: ReportViewerClientProps) {
  const router = useRouter();
  const { token } = useAuth();
  const pdfStageRef = useRef<HTMLDivElement | null>(null);

  const [currentReport, setCurrentReport] = useState<AnnualReportItem>(report);
  const [authPdfBlobUrl, setAuthPdfBlobUrl] = useState<string | null>(null);

  const [pageData, setPageData] = useState<ReportPagePayload>(initialPage);
  const [pageInput, setPageInput] = useState<string>(
    String(initialPage.page_number)
  );
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [fitMode, setFitMode] = useState<FitMode>('page-width');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<'pdf' | 'extracted'>('pdf');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState<boolean>(false);
  const [searchPerformed, setSearchPerformed] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const requiresAuthPdf = Boolean(
    currentReport.source_type &&
      currentReport.source_type !== 'seeded' &&
      !(currentReport.verification_status === 'verified' && currentReport.indexed_at)
  );

  useEffect(() => {
    if (!requiresAuthPdf || !token) {
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    fetchReportPdfBlobUrl(currentReport.report_key, token)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setAuthPdfBlobUrl(url);
      })
      .catch(() => {
        // leave null if unavailable
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [requiresAuthPdf, token, currentReport.report_key]);

  async function handleAuthenticatedDownload() {
    if (!token) return;
    try {
      const url = await fetchReportPdfBlobUrl(
        currentReport.report_key,
        token,
        true
      );
      const a = document.createElement('a');
      a.href = url;
      a.download =
        currentReport.original_filename || `${currentReport.report_key}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download PDF.');
    }
  }

  async function goToPage(target: number) {
    if (target < 1 || target > Math.max(1, currentReport.page_count)) return;
    setLoading(true);
    setError(null);
    try {
      const next = await apiFetch<ReportPagePayload>(
        `/reports/${currentReport.id}/pages/${target}`,
        { token }
      );
      setPageData(next);
      setPageInput(String(target));
      router.replace(`/reports/${currentReport.id}?page=${target}`, {
        scroll: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load page');
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const res = await apiFetch<{ matches: SearchMatch[] }>(
        `/reports/${currentReport.id}/search?q=${encodeURIComponent(q)}`,
        { token }
      );
      setSearchMatches(res.matches);
      setSearchPerformed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document search failed');
    } finally {
      setSearching(false);
    }
  }

  function handleZoomDelta(delta: number) {
    setFitMode('custom');
    setZoomPercent((prev) => Math.min(200, Math.max(50, prev + delta)));
  }

  async function toggleFullscreen() {
    const el = pdfStageRef.current;
    if (!el) return;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
      setIsFullscreen(false);
    } else {
      setIsFullscreen((prev) => !prev);
    }
  }

  const zoomFragment =
    fitMode === 'custom' ? `zoom=${zoomPercent}` : `zoom=${fitMode}`;
  const basePdfUrl = `${getPublicApiBase()}/reports/${currentReport.id}/pdf`;
  const pdfPreviewUrl = requiresAuthPdf
    ? authPdfBlobUrl
      ? `${authPdfBlobUrl}#page=${pageData.page_number}&${zoomFragment}`
      : ''
    : `${basePdfUrl}#page=${pageData.page_number}&${zoomFragment}`;
  const pdfDownloadUrl = `${basePdfUrl}?download=1`;

  return (
    <div className="space-y-6">
      {/* Report Metadata Header */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="text-xs font-medium text-[#0F766E]">
              {currentReport.bank?.name}
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#172B2A] sm:text-2xl">
              {currentReport.title}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <StatusBadge status={currentReport.source_type ?? 'seeded'} />
              <StatusBadge status={currentReport.verification_status} />
              <StatusBadge status={currentReport.extraction_status} />
              <StatusBadge status={currentReport.reporting_basis || 'unknown'} />
              <span className="inline-flex items-center rounded-md border border-[#DFE7E3] bg-[#F7FAF9] px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                {currentReport.currency_code} ({currentReport.unit_scale})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {requiresAuthPdf ? (
              <button
                type="button"
                onClick={() => void handleAuthenticatedDownload()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 text-xs font-medium text-white hover:bg-[#0F766E] transition-colors"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Download Private PDF</span>
              </button>
            ) : (
              <a
                href={pdfDownloadUrl}
                download
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 text-xs font-medium text-white hover:bg-[#0F766E] transition-colors"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Download Original PDF</span>
              </a>
            )}
            {currentReport.source_url && (
              <a
                href={currentReport.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DFE7E3] bg-white px-3 text-xs font-medium text-[#172B2A] hover:bg-[#F7FAF9]"
              >
                <span>Official Source</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.75} />
              </a>
            )}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#DFE7E3] pt-4 text-xs sm:grid-cols-5">
          <div>
            <dt className="text-[#64748B]">Financial Year</dt>
            <dd className="mt-0.5 font-medium text-[#172B2A]">
              FY {currentReport.financial_year_label || 'Unknown'}
            </dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Reporting Period</dt>
            <dd className="mt-0.5 font-medium text-[#172B2A] tabular-nums">
              {currentReport.period_start && currentReport.period_end
                ? `${currentReport.period_start} to ${currentReport.period_end}`
                : 'Dates not confirmed'}
            </dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Independent Auditor</dt>
            <dd className="mt-0.5 font-medium text-[#172B2A]">
              {currentReport.auditor_name ?? 'Pending / Independent'}
            </dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Pages &amp; Size</dt>
            <dd className="mt-0.5 font-medium text-[#172B2A] tabular-nums">
              {currentReport.page_count} pp ·{' '}
              {(currentReport.file_size_bytes / (1024 * 1024)).toFixed(2)} MB
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-[#64748B]">SHA-256 Checksum</dt>
            <dd
              className="mt-0.5 font-mono text-[11px] text-[#172B2A] truncate"
              title={currentReport.sha256}
            >
              {currentReport.sha256}
            </dd>
          </div>
        </dl>
      </Card>

      {/* Provenance, Ingestion Jobs, Metadata Confirmation & Metric Verification */}
      <ReportWorkflowPanel
        report={currentReport}
        onReportUpdated={setCurrentReport}
        onJumpToPage={(page) => void goToPage(page)}
        onJobCompleted={onReloadReport}
      />

      {/* Unified Reader Toolbar */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Page Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pageData.page_number <= 1 || loading}
              onClick={() => goToPage(pageData.page_number - 1)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#DFE7E3] bg-white px-2.5 text-xs font-medium text-[#172B2A] hover:bg-[#F7FAF9] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Previous</span>
            </button>

            <span className="px-2 text-xs font-semibold text-[#172B2A] tabular-nums">
              Page {pageData.page_number} of {Math.max(1, currentReport.page_count)}
            </span>

            <button
              type="button"
              disabled={pageData.page_number >= Math.max(1, currentReport.page_count) || loading}
              onClick={() => goToPage(pageData.page_number + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#DFE7E3] bg-white px-2.5 text-xs font-medium text-[#172B2A] hover:bg-[#F7FAF9] disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number.parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) {
                  void goToPage(parsed);
                }
              }}
              className="flex items-center gap-1.5 pl-2 border-l border-[#DFE7E3]"
            >
              <label htmlFor="jump-page" className="text-xs text-[#64748B]">
                Go to
              </label>
              <input
                id="jump-page"
                type="number"
                min={1}
                max={Math.max(1, currentReport.page_count)}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                className="h-8 w-16 rounded-md border border-[#DFE7E3] bg-white px-2 text-xs text-[#172B2A] tabular-nums"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-8 rounded-md border border-[#DFE7E3] bg-[#F7FAF9] px-2.5 text-xs font-medium text-[#172B2A] hover:bg-[#E7EFEC]"
              >
                Go
              </button>
            </form>
          </div>

          {/* Zoom, Fit, Search & Fullscreen */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-md border border-[#DFE7E3] bg-[#F7FAF9]">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => handleZoomDelta(-25)}
                className="h-8 px-2 text-[#64748B] hover:text-[#172B2A]"
              >
                <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <span className="px-2 text-xs font-medium text-[#172B2A] tabular-nums">
                {fitMode === 'custom' ? `${zoomPercent}%` : fitMode === 'page-width' ? 'Width' : 'Page'}
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => handleZoomDelta(25)}
                className="h-8 px-2 text-[#64748B] hover:text-[#172B2A]"
              >
                <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFitMode('page-width')}
              className={`h-8 rounded-md border px-2.5 text-xs font-medium ${
                fitMode === 'page-width'
                  ? 'border-[#0D9488] bg-[#E6F4F2] text-[#0F766E]'
                  : 'border-[#DFE7E3] bg-white text-[#64748B] hover:text-[#172B2A]'
              }`}
            >
              Fit Width
            </button>
            <button
              type="button"
              onClick={() => setFitMode('page-fit')}
              className={`h-8 rounded-md border px-2.5 text-xs font-medium ${
                fitMode === 'page-fit'
                  ? 'border-[#0D9488] bg-[#E6F4F2] text-[#0F766E]'
                  : 'border-[#DFE7E3] bg-white text-[#64748B] hover:text-[#172B2A]'
              }`}
            >
              Fit Page
            </button>

            <form onSubmit={handleSearch} className="flex items-center gap-1.5">
              <label htmlFor="report-search" className="sr-only">
                Search within report
              </label>
              <input
                id="report-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search report..."
                className="h-8 w-36 rounded-md border border-[#DFE7E3] bg-white px-2.5 text-xs text-[#172B2A] placeholder:text-[#94A3B8] sm:w-44"
              />
              <button
                type="submit"
                disabled={searching || searchQuery.trim().length < 2}
                aria-label="Search report"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-[#DFE7E3] bg-[#F7FAF9] px-2.5 text-xs font-medium text-[#172B2A] hover:bg-[#E7EFEC] disabled:opacity-40"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Find</span>
              </button>
            </form>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#DFE7E3] bg-white px-2.5 text-xs font-medium text-[#172B2A] hover:bg-[#F7FAF9]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'Exit' : 'Fullscreen'}
              </span>
            </button>
          </div>
        </div>

        {/* Search Matches Drawer */}
        {searchPerformed && (
          <div className="mt-3 border-t border-[#DFE7E3] pt-3">
            <div className="flex items-center justify-between text-xs text-[#64748B] mb-2">
              <span>
                Search results for &ldquo;{searchQuery}&rdquo;:{' '}
                {searchMatches.length} matching page(s)
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchPerformed(false);
                  setSearchMatches([]);
                }}
                className="text-[#0F766E] hover:underline"
              >
                Clear
              </button>
            </div>
            {searchMatches.length > 0 ? (
              <div className="flex flex-wrap gap-2 max-h-28 overflow-auto">
                {searchMatches.map((m) => (
                  <button
                    key={m.page_number}
                    type="button"
                    onClick={() => goToPage(m.page_number)}
                    className={`rounded-md border px-2.5 py-1 text-left text-xs ${
                      m.page_number === pageData.page_number
                        ? 'border-[#0D9488] bg-[#E6F4F2] text-[#0F766E]'
                        : 'border-[#DFE7E3] bg-[#F7FAF9] text-[#172B2A] hover:bg-[#E7EFEC]'
                    }`}
                  >
                    <span className="font-semibold">p. {m.page_number}:</span>{' '}
                    <span className="text-[#64748B]">
                      {m.snippet.slice(0, 70)}...
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">
                No extracted pages matched that query.
              </p>
            )}
          </div>
        )}
      </Card>

      {error && (
        <NoticeBanner tone="negative" title="Viewer Error:">
          {error}
        </NoticeBanner>
      )}

      {/* Mobile Pane Switcher */}
      <div className="flex lg:hidden rounded-lg border border-[#DFE7E3] bg-white p-1">
        <button
          type="button"
          onClick={() => setMobilePane('pdf')}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
            mobilePane === 'pdf'
              ? 'bg-[#E7EFEC] text-[#0F766E]'
              : 'text-[#64748B]'
          }`}
        >
          Original PDF
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('extracted')}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
            mobilePane === 'extracted'
              ? 'bg-[#E7EFEC] text-[#0F766E]'
              : 'text-[#64748B]'
          }`}
        >
          Extracted Evidence
        </button>
      </div>

      {/* Document Reading Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Original PDF Stage (7 cols on desktop) */}
        <div
          ref={pdfStageRef}
          className={`lg:col-span-7 ${
            mobilePane === 'pdf' ? 'block' : 'hidden lg:block'
          }`}
        >
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#DFE7E3] bg-white px-4 py-3">
              <span className="text-xs font-semibold text-[#172B2A]">
                Original PDF Document · Page {pageData.page_number}
              </span>
              {pdfPreviewUrl && (
                <a
                  href={pdfPreviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-[#0F766E] hover:text-[#0D9488] hover:underline"
                >
                  Open in New Tab
                </a>
              )}
            </div>

            {pdfPreviewUrl ? (
              <div className="bg-[#E7EFEC] p-3 sm:p-4">
                <div className="overflow-hidden rounded-md border border-[#DFE7E3] bg-white">
                  <iframe
                    key={pdfPreviewUrl}
                    src={pdfPreviewUrl}
                    title={`${currentReport.title} page ${pageData.page_number}`}
                    className="h-[680px] w-full bg-white"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-[#E7EFEC] p-6">
                <div className="flex h-[320px] items-center justify-center rounded-md border border-[#DFE7E3] bg-white px-4 text-center text-xs text-[#64748B]">
                  Loading private authenticated PDF preview...
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Extracted Evidence & Tables Panel (5 cols on desktop) */}
        <div
          className={`lg:col-span-5 ${
            mobilePane === 'extracted' ? 'block' : 'hidden lg:block'
          }`}
        >
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DFE7E3] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#172B2A]">
                  Extracted Page Evidence
                </h2>
                <div className="mt-0.5 text-[11px] text-[#64748B]">
                  Method: {pageData.extraction_method} · {pageData.char_count}{' '}
                  characters
                </div>
              </div>
              <StatusBadge status={currentReport.extraction_status} />
            </div>

            {pageData.warnings.length > 0 && (
              <NoticeBanner tone="warning" title="Extraction Note:">
                {pageData.warnings.join(', ')}
              </NoticeBanner>
            )}

            <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] p-3.5 text-xs leading-relaxed text-[#172B2A] font-mono">
              {pageData.text_content ||
                '[No selectable text extracted on this page]'}
            </pre>

            {pageData.tables.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
                  Extracted Tables ({pageData.tables.length})
                </h3>
                {pageData.tables.map((tbl) => (
                  <div
                    key={tbl.table_index}
                    className="max-h-56 overflow-auto rounded-lg border border-[#DFE7E3]"
                  >
                    <table className="min-w-full divide-y divide-[#DFE7E3] text-xs">
                      {tbl.headers.length > 0 && (
                        <thead className="sticky top-0 bg-[#F7FAF9]">
                          <tr>
                            {tbl.headers.map((h, i) => (
                              <th
                                key={i}
                                className="px-2.5 py-2 text-left font-medium text-[#64748B]"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody className="divide-y divide-[#DFE7E3] bg-white">
                        {tbl.rows.slice(0, 25).map((r, rIdx) => (
                          <tr key={rIdx}>
                            {r.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-2.5 py-1.5 text-[#172B2A] tabular-nums"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
