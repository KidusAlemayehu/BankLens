import React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Globe } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { BankSummary } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function BanksDirectoryPage() {
  const response = await apiFetch<{ data: BankSummary[] }>('/banks', {
    server: true,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Banks Directory"
        description={`${response.data.length} registered financial institutions with verified and uploaded annual report provenance.`}
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {response.data.map((bank) => (
          <Card key={bank.slug} className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#172B2A]">
                    {bank.name}
                  </h2>
                  <div className="mt-1 text-xs text-[#64748B]">
                    {bank.country} · Reporting currency: {bank.currency_code}
                  </div>
                </div>
                <span className="inline-flex items-center rounded-md border border-[#DFE7E3] bg-[#F7FAF9] px-2 py-0.5 text-[11px] font-medium text-[#172B2A]">
                  {bank.currency_code}
                </span>
              </div>

              {bank.notes && (
                <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
                  {bank.notes}
                </p>
              )}

              <div className="mt-4 space-y-1.5 text-xs text-[#64748B]">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" strokeWidth={1.75} />
                  <span>
                    Fiscal year-end: month {bank.fiscal_year_end_month}, day{' '}
                    {bank.fiscal_year_end_day}
                  </span>
                </div>
                {bank.website_url && (
                  <div className="flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-[#94A3B8]" strokeWidth={1.75} />
                    <a
                      href={bank.website_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0F766E] hover:text-[#0D9488] hover:underline"
                    >
                      {bank.website_url}
                    </a>
                  </div>
                )}
              </div>

              {bank.annual_reports && bank.annual_reports.length > 0 && (
                <div className="mt-4 border-t border-[#DFE7E3] pt-3">
                  <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
                    Annual Reports
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bank.annual_reports.map((rep) => (
                      <Link
                        key={rep.id}
                        href={`/reports/${rep.id}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#DFE7E3] bg-[#F7FAF9] px-2 py-1 text-xs font-medium text-[#172B2A] hover:border-[#0D9488] hover:bg-[#E7EFEC]"
                      >
                        <span>{rep.financial_year_label}</span>
                        <StatusBadge status={rep.verification_status} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-[#DFE7E3] pt-3">
              <Link
                href={`/banks/${bank.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] hover:text-[#0D9488]"
              >
                <span>Inspect 3-Year Financials</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
