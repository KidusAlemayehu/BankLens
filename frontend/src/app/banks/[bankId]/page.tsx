import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';
import { apiFetch, formatExactThousands } from '@/lib/api';
import { BankPeriodData, BankSummary, ComparabilityInfo } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';
import { BankTrendCharts } from '@/components/BankTrendCharts';
import { Card, NoticeBanner, PageHeader } from '@/components/ui/Primitives';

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
    <div className="space-y-8">
      <div className="space-y-3">
        <Link
          href="/banks"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172B2A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Back to Banks Directory</span>
        </Link>

        <PageHeader
          title={bank.name}
          description={`${bank.country} · Reporting Currency: ${bank.currency_code}${
            bank.notes ? ` · ${bank.notes}` : ''
          }`}
          actions={<StatusBadge status="verified" />}
        />
      </div>

      {periods.length === 0 ? (
        <NoticeBanner tone="warning" title="No verified financial periods yet">
          This institution has no verified statement metrics yet. Upload an annual report PDF or verify extracted candidate metrics in the{' '}
          <Link href={`/reports?bank=${bank.slug}`} className="font-medium text-[#0F766E] underline">
            Annual Report Library
          </Link>
          .
        </NoticeBanner>
      ) : (
        <BankTrendCharts periods={periods} currencyCode={bank.currency_code} />
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-[#DFE7E3] px-5 py-4">
          <h2 className="text-base font-semibold text-[#172B2A]">
            3-Year Verified Financial Statements &amp; Ratios
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Monetary figures preserved in {bank.currency_code}&apos;000. Select any page citation to inspect the original report page.
          </p>
        </div>

        <div className="overflow-x-auto max-h-[640px]">
          <table className="min-w-full divide-y divide-[#DFE7E3] text-sm">
            <thead className="sticky top-0 z-10 bg-[#F7FAF9] text-left text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Metric</th>
                {periods.map((p) => (
                  <th
                    key={p.financial_year_label}
                    className="px-5 py-3 text-right"
                  >
                    <div className="font-semibold text-[#172B2A]">
                      FY {p.financial_year_label}
                    </div>
                    <div className="text-[11px] font-normal text-[#64748B]">
                      {p.reporting_basis.replaceAll('_', ' ')} · ended{' '}
                      {p.period_end}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE7E3] bg-white">
              {ORDERED_CODES.map((code) => (
                <tr
                  key={code}
                  className="hover:bg-[#F7FAF9] transition-colors"
                >
                  <td className="px-5 py-3 font-medium text-[#172B2A]">
                    {METRIC_LABELS[code] ?? code}
                  </td>
                  {periods.map((p) => {
                    const item = p.metrics[code];
                    const ev = item?.evidence?.[0];
                    return (
                      <td
                        key={p.financial_year_label}
                        className="px-5 py-3 text-right tabular-nums"
                      >
                        <div className="font-medium text-[#172B2A]">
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
                            className="text-[11px] font-medium text-[#0F766E] hover:text-[#0D9488] hover:underline"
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
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold text-[#172B2A]">
          Source Annual Reports ({reportsRes.data.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {reportsRes.data.map((rep) => (
            <Link
              key={rep.id}
              href={`/reports/${rep.id}`}
              className="rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] p-4 hover:border-[#0D9488] hover:bg-[#E7EFEC]/60 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172B2A]">
                  <FileText
                    className="h-4 w-4 text-[#0D9488]"
                    strokeWidth={1.75}
                  />
                  <span>FY {rep.financial_year_label}</span>
                </span>
                <StatusBadge status={rep.verification_status} />
              </div>
              <div className="mt-1.5 text-xs text-[#172B2A]">{rep.title}</div>
              <div className="mt-2 text-[11px] text-[#64748B] font-mono">
                {rep.page_count} pp · {rep.reporting_basis} ·{' '}
                {rep.sha256.slice(0, 12)}
              </div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
