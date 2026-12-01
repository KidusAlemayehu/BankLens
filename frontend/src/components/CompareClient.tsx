'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BankSummary,
  ComparisonPayload,
  MetricDefinitionItem,
} from '@/lib/types';
import { apiFetch, formatExactThousands } from '@/lib/api';
import {
  CHART_PALETTE,
  CHART_SERIES_COLORS,
  CHART_TOOLTIP_STYLE,
} from '@/lib/chartTheme';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Card,
  EmptyState,
  NoticeBanner,
  PageHeader,
} from '@/components/ui/Primitives';

interface CompareClientProps {
  banks: BankSummary[];
  metrics: MetricDefinitionItem[];
  initialComparison: ComparisonPayload;
}

export function CompareClient({
  banks,
  metrics,
  initialComparison,
}: CompareClientProps) {
  const [selectedBanks, setSelectedBanks] = useState<string[]>([
    'zemen-bank',
    'coopbank-oromia',
  ]);
  const [selectedMetric, setSelectedMetric] = useState<string>('total_assets');
  const [data, setData] = useState<ComparisonPayload>(initialComparison);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeMetricDef = metrics.find((m) => m.code === selectedMetric);

  async function refreshComparison(nextBanks: string[], nextMetric: string) {
    if (nextBanks.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ComparisonPayload>(
        `/comparisons?banks=${encodeURIComponent(
          nextBanks.join(',')
        )}&metrics=${encodeURIComponent(nextMetric)}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setLoading(false);
    }
  }

  function toggleBank(slug: string) {
    const nextBanks = selectedBanks.includes(slug)
      ? selectedBanks.length > 1
        ? selectedBanks.filter((s) => s !== slug)
        : selectedBanks
      : [...selectedBanks, slug];
    setSelectedBanks(nextBanks);
    void refreshComparison(nextBanks, selectedMetric);
  }

  function handleMetricChange(nextMetric: string) {
    setSelectedMetric(nextMetric);
    void refreshComparison(selectedBanks, nextMetric);
  }

  const chartRows = useMemo(() => {
    const byLabel: Record<string, Record<string, string | number>> = {};
    for (const row of data.rows) {
      const label = row.financial_year_label;
      if (!byLabel[label]) {
        byLabel[label] = { period: label };
      }
      const val =
        row.unit_type === 'percentage'
          ? row.value
          : Number((row.value / 1_000_000).toFixed(2));
      byLabel[label][row.bank_name] = val;
    }
    return Object.values(byLabel);
  }, [data.rows]);

  const distinctBankNames = Array.from(
    new Set(data.rows.map((r) => r.bank_name))
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Multi-Bank Comparison"
        description="Compare two or three banks side-by-side with explicit currency, unit scale, and reporting-basis compatibility checks."
      />

      <Card className="p-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-medium text-[#64748B]">
              Select Banks (2–3 institutions)
            </div>
            <div className="flex flex-wrap gap-2">
              {banks.map((b) => {
                const active = selectedBanks.includes(b.slug);
                return (
                  <button
                    key={b.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleBank(b.slug)}
                    className={`h-9 rounded-lg border px-3 text-sm font-medium transition-colors ${
                      active
                        ? 'border-[#0D9488] bg-[#E6F4F2] text-[#0F766E]'
                        : 'border-[#DFE7E3] bg-white text-[#172B2A] hover:bg-[#F7FAF9]'
                    }`}
                  >
                    {b.short_name} ({b.currency_code})
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="comparison-metric"
              className="mb-2 block text-xs font-medium text-[#64748B]"
            >
              Metric to Compare
            </label>
            <select
              id="comparison-metric"
              value={selectedMetric}
              onChange={(e) => handleMetricChange(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 text-sm text-[#172B2A]"
            >
              {metrics.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.unit_type === 'percentage' ? '%' : 'Currency'})
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {data.comparability.comparable ? (
        <NoticeBanner tone="positive" title="Directly Comparable:">
          Same reporting currency ({data.comparability.currencies.join(', ')}) and
          reporting basis ({data.comparability.bases.join(', ')}).
        </NoticeBanner>
      ) : (
        <NoticeBanner tone="warning" title="Incompatible Currency / Basis Warning:">
          {data.comparability.reason}{' '}
          {activeMetricDef?.unit_type === 'percentage'
            ? 'Dimensionless ratios (%) remain informative across institutions, though reporting-basis differences apply.'
            : 'Select percentage ratios (ROA, ROE, LDR, CIR) for cross-currency comparisons, or compare Ethiopian peers in ETB.'}
        </NoticeBanner>
      )}

      {error && (
        <NoticeBanner tone="negative" title="Comparison Error:">
          {error}
        </NoticeBanner>
      )}

      {data.rows.length === 0 ? (
        <EmptyState
          title="No verified values available for this selection"
          description="Choose at least one bank and a verified metric to display comparison charts and source figures."
        />
      ) : (
        <>
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-medium text-[#172B2A]">
                  {activeMetricDef?.name ?? selectedMetric}{' '}
                  {activeMetricDef?.unit_type === 'percentage'
                    ? '(%)'
                    : data.comparability.comparable
                    ? `(${data.comparability.currencies[0] ?? ''} Billions)`
                    : '(Native Currency Billions — Not FX Converted)'}
                </h2>
                {activeMetricDef?.formula_description && (
                  <p className="text-xs text-[#64748B]">
                    {activeMetricDef.formula_description}
                  </p>
                )}
              </div>
              {loading && (
                <span className="text-xs text-[#64748B]">Updating...</span>
              )}
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART_PALETTE.grid}
                  />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                    unit={activeMetricDef?.unit_type === 'percentage' ? '%' : 'B'}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {distinctBankNames.map((bankName, idx) => (
                    <Bar
                      key={bankName}
                      dataKey={bankName}
                      fill={
                        CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length]
                      }
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-[#DFE7E3] px-5 py-4">
              <h2 className="text-base font-semibold text-[#172B2A]">
                Verified Source Values
              </h2>
            </div>
            <div className="overflow-x-auto max-h-[480px]">
              <table className="min-w-full divide-y divide-[#DFE7E3] text-sm">
                <thead className="sticky top-0 z-10 bg-[#F7FAF9] text-left text-xs font-medium text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Bank</th>
                    <th className="px-5 py-3">Financial Year</th>
                    <th className="px-5 py-3">Period End</th>
                    <th className="px-5 py-3">Basis</th>
                    <th className="px-5 py-3 text-right">Value</th>
                    <th className="px-5 py-3">Source Page</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE7E3] bg-white">
                  {data.rows.map((row) => (
                    <tr
                      key={`${row.bank_slug}-${row.financial_year_label}-${row.metric_code}`}
                      className="hover:bg-[#F7FAF9] transition-colors"
                    >
                      <td className="px-5 py-3 font-medium text-[#172B2A]">
                        {row.bank_name}
                      </td>
                      <td className="px-5 py-3 text-[#64748B]">
                        {row.financial_year_label}
                      </td>
                      <td className="px-5 py-3 text-[#64748B] tabular-nums">
                        {row.period_end}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={row.reporting_basis} />
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-[#172B2A] tabular-nums">
                        {formatExactThousands(
                          row.value,
                          row.currency_code,
                          row.unit_scale,
                          row.unit_type
                        )}
                      </td>
                      <td className="px-5 py-3">
                        {row.evidence_pages[0] ? (
                          <Link
                            href={`/reports/${row.annual_report_id}?page=${row.evidence_pages[0]}`}
                            className="text-xs font-medium text-[#0F766E] hover:text-[#0D9488] hover:underline"
                          >
                            Report #{row.annual_report_id} · p.{' '}
                            {row.evidence_pages[0]}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
