import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';
import { apiFetch, formatExactThousands } from '@/lib/api';
import { BankPeriodData, BankSummary, ComparabilityInfo } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';
import { BankTrendCharts } from '@/components/BankTrendCharts';

export const dynamic = 'force-dynamic';

interface BankFinancialsResponse {
  bank: BankSummary;
  periods: BankPeriodData[];
  comparability: ComparabilityInfo;
}

const ORDERED_CODES = [
  'total_assets',
  'total_liabilities',
  'total_equity',
  'total_deposits',
  'loans_and_advances',
  'interest_income',
  'operating_income',
  'operating_expenses',
  'profit_before_tax',
  'net_profit',
  'roa_pct',
  'roe_pct',
  'loan_to_deposit_ratio_pct',
  'cost_to_income_ratio_pct',
];

const METRIC_LABELS: Record<string, string> = {
  total_assets: 'Total Assets',
  total_liabilities: 'Total Liabilities',
  total_equity: 'Total Equity',
  total_deposits: 'Customer Deposits',
  loans_and_advances: 'Loans & Advances',
  interest_income: 'Interest Income',
  operating_income: 'Total Operating Income',
  operating_expenses: 'Total Operating Expenses',
  profit_before_tax: 'Profit Before Tax',
  net_profit: 'Profit After Tax (Net Profit)',
  roa_pct: 'Return on Assets (ROA)',
  roe_pct: 'Return on Equity (ROE)',
  loan_to_deposit_ratio_pct: 'Loan-to-Deposit Ratio (LDR)',
  cost_to_income_ratio_pct: 'Cost-to-Income Ratio (CIR)',
};

export default async function BankProfilePage({
  params,
}: {
  params: Promise<{ bankId: string }>;
}) {
  const { bankId } = await params;

  const [financials, reportsRes] = await Promise.all([
    apiFetch<BankFinancialsResponse>(`/banks/${bankId}/financials`, {
      server: true,
    }),
    apiFetch<{ data: NonNullable<BankSummary['annual_reports']> }>(
      `/banks/${bankId}/reports`,
      { server: true }
    ),
  ]);

  const { bank, periods } = financials;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/banks"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Banks Directory
        </Link>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {bank.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {bank.country} • Reporting Currency: {bank.currency_code} • {bank.notes}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status="verified" />
          </div>
        </div>
      </div>

      <BankTrendCharts periods={periods} currencyCode={bank.currency_code} />

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            3-Year Verified Financial Statements &amp; Ratios
          </h2>
          <p className="text-xs text-slate-500">
            Monetary figures preserved in {bank.currency_code}&apos;000. Click any page citation to inspect the original report page.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-5 py-3">Metric</th>
                {periods.map((p) => (
                  <th key={p.financial_year_label} className="px-5 py-3 text-right">
                    <div>FY {p.financial_year_label}</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      {p.reporting_basis} • ended {p.period_end}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ORDERED_CODES.map((code) => (
                <tr key={code} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-800">
                    {METRIC_LABELS[code] ?? code}
                  </td>
                  {periods.map((p) => {
                    const item = p.metrics[code];
                    const ev = item?.evidence?.[0];
                    return (
                      <td key={p.financial_year_label} className="px-5 py-3 text-right tabular-nums">
                        <div className="font-medium text-slate-900">
                          {item
                            ? formatExactThousands(
                                item.value,
                                item.currency_code,
                                item.unit_scale,
                                item.unit_type
                              )
                            : '—'}
                        </div>
                        {ev && (
                          <Link
                            href={`/reports/${ev.annual_report_id}?page=${ev.page_number}`}
                            className="text-[11px] text-emerald-700 hover:underline"
                          >
                            p. {ev.page_number} ({item.value_type})
                          </Link>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-3">
          Source Annual Reports ({reportsRes.data.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {reportsRes.data.map((rep) => (
            <Link
              key={rep.id}
              href={`/reports/${rep.id}`}
              className="rounded-lg border border-slate-200 p-4 hover:border-emerald-400 hover:bg-emerald-50/30 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <FileText className="h-4 w-4 text-slate-500" />
                  FY {rep.financial_year_label}
                </span>
                <StatusBadge status={rep.verification_status} />
              </div>
              <div className="mt-1 text-xs text-slate-600">{rep.title}</div>
              <div className="mt-2 text-[11px] text-slate-500">
                {rep.page_count} pages • {rep.reporting_basis} • SHA-256: {rep.sha256.slice(0, 12)}...
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
