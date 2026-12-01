import React from 'react';
import Link from 'next/link';
import { ExternalLink, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AnnualReportItem } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function ReportsLibraryPage() {
  const response = await apiFetch<{ data: AnnualReportItem[] }>('/reports', {
    server: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Annual Report Library
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          All 9 original annual reports with SHA-256 provenance, audit metadata, extraction status, and page-level viewer.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-5 py-3">Report</th>
                <th className="px-5 py-3">FY &amp; Period</th>
                <th className="px-5 py-3">Basis / Currency</th>
                <th className="px-5 py-3">Pages</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">SHA-256</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {response.data.map((rep) => (
                <tr key={rep.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{rep.title}</div>
                    <div className="text-xs text-slate-500">
                      {rep.bank?.name} • {rep.auditor_name ?? 'Audited'}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-slate-700">
                    <div className="font-medium">{rep.financial_year_label}</div>
                    <div className="text-xs text-slate-500">
                      {rep.period_start} → {rep.period_end}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={rep.reporting_basis} />
                      <span className="text-xs text-slate-600 font-medium">
                        {rep.currency_code} ({rep.unit_scale})
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3 tabular-nums text-slate-700">
                    {rep.page_count}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-col gap-1 items-start">
                      <StatusBadge status={rep.extraction_status} />
                      <StatusBadge status={rep.verification_status} />
                    </div>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {rep.sha256.slice(0, 14)}...
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                    <Link
                      href={`/reports/${rep.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Inspect Pages
                    </Link>
                    <a
                      href={rep.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                    >
                      Official
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
