'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { ApiError, apiFetch } from '@/lib/api';
import type { AnnualReportItem, ReportPagePayload } from '@/lib/types';
import { useAuth } from '@/components/AuthContext';
import { ReportViewerClient } from '@/components/ReportViewerClient';
import { Card } from '@/components/ui/Primitives';

export function PrivateReportDetailShell({
  reportKey,
  targetPage,
}: {
  reportKey: string;
  targetPage: number;
}) {
  const { user, token, setLoginModalOpen } = useAuth();
  const [report, setReport] = useState<AnnualReportItem | null>(null);
  const [initialPage, setInitialPage] = useState<ReportPagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reloadData = useCallback(() => {
    setLoading(true);
    setError(null);
    apiFetch<{ data: AnnualReportItem }>(
      `/reports/${encodeURIComponent(reportKey)}`,
      { token }
    )
      .then(async (reportRes) => {
        const rep = reportRes.data;
        let nextPage: ReportPagePayload;
        if (rep.page_count > 0) {
          const clamped = Math.min(targetPage, rep.page_count);
          nextPage = await apiFetch<ReportPagePayload>(
            `/reports/${encodeURIComponent(reportKey)}/pages/${clamped}`,
            { token }
          );
        } else {
          nextPage = {
            report: rep,
            page_number: 1,
            text_content:
              'Text and table extraction has not completed yet for this report. Pipeline status updates automatically.',
            tables: [],
            extraction_method: rep.extraction_status,
            char_count: 0,
            warnings: [],
          };
        }
        setReport(rep);
        setInitialPage(nextPage);
      })
      .catch((err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setError('Sign in as the uploader or an authorized reviewer to inspect this pending private report.');
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load report.');
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [reportKey, targetPage, token]);

  useEffect(() => {
    let active = true;
    apiFetch<{ data: AnnualReportItem }>(
      `/reports/${encodeURIComponent(reportKey)}`,
      { token }
    )
      .then(async (reportRes) => {
        if (!active) return;
        const rep = reportRes.data;
        let nextPage: ReportPagePayload;
        if (rep.page_count > 0) {
          const clamped = Math.min(targetPage, rep.page_count);
          nextPage = await apiFetch<ReportPagePayload>(
            `/reports/${encodeURIComponent(reportKey)}/pages/${clamped}`,
            { token }
          );
        } else {
          nextPage = {
            report: rep,
            page_number: 1,
            text_content:
              'Text and table extraction has not completed yet for this report. Pipeline status updates automatically.',
            tables: [],
            extraction_method: rep.extraction_status,
            char_count: 0,
            warnings: [],
          };
        }
        if (active) {
          setReport(rep);
          setInitialPage(nextPage);
          setError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setError('Sign in as the uploader or an authorized reviewer to inspect this pending private report.');
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load report.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reportKey, targetPage, token]);

  if (loading) {
    return (
      <Card className="flex items-center justify-center gap-2 p-12 text-sm text-[#64748B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#0D9488]" strokeWidth={1.75} />
        <span>Loading report details...</span>
      </Card>
    );
  }

  if (error || !report || !initialPage) {
    return (
      <Card className="p-8 text-center space-y-3">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#DFE7E3] bg-[#F7FAF9] text-[#0D9488]">
          <Lock className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="text-sm font-medium text-[#172B2A]">
          {error ?? 'Report not accessible.'}
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => setLoginModalOpen(true)}
            className="inline-flex items-center rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F766E]"
          >
            Sign in to view report
          </button>
        )}
      </Card>
    );
  }

  return (
    <ReportViewerClient
      report={report}
      initialPage={initialPage}
      onReloadReport={reloadData}
    />
  );
}
