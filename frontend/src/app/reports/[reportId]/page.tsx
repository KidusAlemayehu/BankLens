import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AnnualReportItem, ReportPagePayload } from '@/lib/types';
import { PrivateReportDetailShell } from '@/components/PrivateReportDetailShell';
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

  let publicReport: AnnualReportItem | null = null;
  let initialPage: ReportPagePayload | null = null;

  try {
    const reportRes = await apiFetch<{ data: AnnualReportItem }>(
      `/reports/${encodeURIComponent(reportId)}`,
      { server: true }
    );
    publicReport = reportRes.data;

    if (publicReport.page_count > 0) {
      const clampedPage = Math.min(pageNum, publicReport.page_count);
      initialPage = await apiFetch<ReportPagePayload>(
        `/reports/${encodeURIComponent(reportId)}/pages/${clampedPage}`,
        { server: true }
      );
    } else {
      initialPage = {
        report: publicReport,
        page_number: 1,
        text_content:
          'Text and table extraction has not completed yet for this report.',
        tables: [],
        extraction_method: publicReport.extraction_status,
        char_count: 0,
        warnings: [],
      };
    }
  } catch {
    // Private pending upload requiring Bearer token authentication will load via client shell
    publicReport = null;
    initialPage = null;
  }

  return (
    <div className="space-y-4">
      <Link
        href="/reports"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172B2A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Back to Report Library</span>
      </Link>

      {publicReport && initialPage ? (
        <ReportViewerClient
          key={`${publicReport.id}-${initialPage.page_number}`}
          report={publicReport}
          initialPage={initialPage}
        />
      ) : (
        <PrivateReportDetailShell reportKey={reportId} targetPage={pageNum} />
      )}
    </div>
  );
}
