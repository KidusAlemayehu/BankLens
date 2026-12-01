'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ExternalLink, FileDown } from 'lucide-react';
import { AnnualReportItem, ReportPagePayload } from '@/lib/types';
import { apiFetch, getPublicApiBase } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

interface ReportViewerClientProps {
  report: AnnualReportItem;
  initialPage: ReportPagePayload;
}

export function ReportViewerClient({
  report,
  initialPage,
}: ReportViewerClientProps) {
  const router = useRouter();
  const [pageData, setPageData] = useState<ReportPagePayload>(initialPage);
  const [pageInput, setPageInput] = useState<string>(
    String(initialPage.page_number)
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function goToPage(target: number) {
    if (target < 1 || target > report.page_count) return;
    setLoading(true);
    setError(null);
    try {
      const next = await apiFetch<ReportPagePayload>(
        `/reports/${report.id}/pages/${target}`
      );
      setPageData(next);
      setPageInput(String(target));
      router.replace(`/reports/${report.id}?page=${target}`, { scroll: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load page');
    } finally {
      setLoading(false);
    }
  }

  const pdfUrl = `${getPublicApiBase()}/reports/${report.id}/pdf#page=${pageData.page_number}`;

  return (
    <div className="space-y-6">
      {/* Report Metadata Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{report.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {report.bank?.name} • FY {report.financial_year_label} ({report.period_start} to{' '}
              {report.period_end})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge status={report.verification_status} />
              <StatusBadge status={report.extraction_status} />
              <StatusBadge status={report.reporting_basis} />
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {report.currency_code} ({report.unit_scale})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <FileDown className="h-4 w-4" />
              Open Original PDF (p. {pageData.page_number})
            </a>
            <a
              href={report.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Official Source
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-slate-500">Auditor</dt>
            <dd className="mt-0.5 font-medium text-slate-800">
              {report.auditor_name ?? 'Independent Auditors'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Total Pages</dt>
            <dd className="mt-0.5 font-medium text-slate-800 tabular-nums">
              {report.page_count}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">File Size</dt>
            <dd className="mt-0.5 font-medium text-slate-800 tabular-nums">
              {(report.file_size_bytes / (1024 * 1024)).toFixed(2)} MB
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">SHA-256 Checksum</dt>
            <dd className="mt-0.5 font-mono text-[11px] text-slate-700 break-all">
              {report.sha256}
            </dd>
          </div>
        </dl>
      </div>

      {/* Page Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pageData.page_number <= 1 || loading}
            onClick={() => goToPage(pageData.page_number - 1)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
          <span className="text-sm font-semibold text-slate-900 tabular-nums">
            Page {pageData.page_number} of {report.page_count}
          </span>
          <button
            type="button"
            disabled={pageData.page_number >= report.page_count || loading}
            onClick={() => goToPage(pageData.page_number + 1)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = Number.parseInt(pageInput, 10);
            if (!Number.isNaN(parsed)) {
              goToPage(parsed);
            }
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="jump-page" className="text-xs text-slate-500">
            Jump to page:
          </label>
          <input
            id="jump-page"
            type="number"
            min={1}
            max={report.page_count}
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            className="w-20 rounded-md border border-slate-200 px-2 py-1 text-xs tabular-nums"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-700"
          >
            Go
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Split View: Extracted Page Text/Tables + Original PDF Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Extracted Page Content (Method: {pageData.extraction_method})
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {pageData.char_count} chars
            </span>
          </div>

          {pageData.warnings.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Notes: {pageData.warnings.join(', ')}
            </div>
          )}

          <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 font-mono">
            {pageData.text_content || '[No selectable text extracted on this page]'}
          </pre>

          {pageData.tables.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Extracted Tables ({pageData.tables.length})
              </h3>
              {pageData.tables.map((tbl) => (
                <div
                  key={tbl.table_index}
                  className="max-h-60 overflow-auto rounded-lg border border-slate-200"
                >
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    {tbl.headers.length > 0 && (
                      <thead className="bg-slate-100">
                        <tr>
                          {tbl.headers.map((h, i) => (
                            <th
                              key={i}
                              className="px-2.5 py-1.5 text-left font-medium text-slate-700"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                    )}
                    <tbody className="divide-y divide-slate-100">
                      {tbl.rows.slice(0, 25).map((r, rIdx) => (
                        <tr key={rIdx}>
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="px-2.5 py-1 text-slate-700">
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
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Original PDF Document Preview
            </h2>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-emerald-700 hover:underline"
            >
              Open Fullscreen ↗
            </a>
          </div>
          <iframe
            key={pdfUrl}
            src={pdfUrl}
            title={`${report.title} page ${pageData.page_number}`}
            className="h-[600px] w-full rounded-lg border border-slate-200 bg-slate-100"
          />
        </div>
      </div>
    </div>
  );
}
