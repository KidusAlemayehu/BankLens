import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AnnualReportItem, ReportPagePayload } from '@/lib/types';
import { ReportViewerClient } from '@/components/ReportViewerClient';

export const dynamic = 'force-dynamic';

export default async function ReportDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ reportId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { reportId } = await params;
  const query = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);

  const reportRes = await apiFetch<{ data: AnnualReportItem }>(
    `/reports/${reportId}`,
    { server: true }
  );
  const clampedPage = Math.min(pageNum, Math.max(1, reportRes.data.page_count));
  const initialPage = await apiFetch<ReportPagePayload>(
    `/reports/${reportId}/pages/${clampedPage}`,
    { server: true }
  );

  return (
    <div className="space-y-4">
      <Link
        href="/reports"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172B2A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Back to Report Library</span>
      </Link>

      <ReportViewerClient
        key={`${reportRes.data.id}-${initialPage.page_number}`}
        report={reportRes.data}
        initialPage={initialPage}
      />
    </div>
  );
}
