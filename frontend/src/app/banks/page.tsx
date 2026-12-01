import React from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, Calendar, Globe } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { BankSummary } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function BanksDirectoryPage() {
  const response = await apiFetch<{ data: BankSummary[] }>('/banks', {
    server: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Banks Directory
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Three institutions across three consecutive financial years with verified annual report provenance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {response.data.map((bank) => (
          <div
            key={bank.slug}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {bank.name}
                    </h2>
                    <div className="text-xs text-slate-500">
                      {bank.country} • {bank.currency_code}
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-600">{bank.notes}</p>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    Fiscal year end: {bank.fiscal_year_end_month}/{bank.fiscal_year_end_day}
                  </span>
                </div>
                {bank.website_url && (
                  <div className="flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-slate-400" />
                    <a
                      href={bank.website_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 hover:underline"
                    >
                      {bank.website_url}
                    </a>
                  </div>
                )}
              </div>

              {bank.annual_reports && bank.annual_reports.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="text-xs font-medium text-slate-500 mb-2">
                    Verified Annual Reports
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bank.annual_reports.map((rep) => (
                      <Link
                        key={rep.id}
                        href={`/reports/${rep.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <span>{rep.financial_year_label}</span>
                        <StatusBadge status={rep.verification_status} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100">
              <Link
                href={`/banks/${bank.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800"
              >
                Inspect 3-Year Financials
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
