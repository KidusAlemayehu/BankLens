import React from 'react';
import Link from 'next/link';
import { ExternalLink, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AnnualReportItem } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function ReportsLibraryPage() {
  const response = await apiFetch<{ data: AnnualReportItem[] }>('/reports', {
    server: true,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Annual Report Library"
        description="Nine original audited annual reports with SHA-256 provenance, reporting metadata, extraction status, and page-level viewer."
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto max-h-[680px]">
          <table className="min-w-full divide-y divide-[#DFE7E3] text-sm">
            <thead className="sticky top-0 z-10 bg-[#F7FAF9] text-left text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Report &amp; Auditor</th>
                <th className="px-5 py-3">Financial Year &amp; Period</th>
                <th className="px-5 py-3">Basis &amp; Currency</th>
                <th className="px-5 py-3 text-right">Pages</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">SHA-256</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE7E3] bg-white">
              {response.data.map((rep) => (
                <tr
                  key={rep.id}
                  className="hover:bg-[#F7FAF9] transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[#172B2A]">
                      {rep.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#64748B]">
                      {rep.bank?.name} · {rep.auditor_name ?? 'Audited'}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[#172B2A]">
                      FY {rep.financial_year_label}
                    </div>
                    <div className="text-xs text-[#64748B] tabular-nums">
                      {rep.period_start} to {rep.period_end}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={rep.reporting_basis} />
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
                    {rep.sha256.slice(0, 12)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                    <Link
                      href={`/reports/${rep.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D9488] hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Open Viewer</span>
                    </Link>
                    <a
                      href={rep.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#172B2A]"
                    >
                      <span>Official</span>
                      <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
