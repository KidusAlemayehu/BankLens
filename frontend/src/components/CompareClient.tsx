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
import { AlertTriangle, CheckCircle2, GitCompareArrows } from 'lucide-react';
import {
  BankSummary,
  ComparisonPayload,
  MetricDefinitionItem,
} from '@/lib/types';
import { apiFetch, formatExactThousands } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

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
  const colors = ['#0f766e', '#2563eb', '#7c3aed'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <GitCompareArrows className="h-6 w-6 text-emerald-700" />
          Multi-Bank Comparison
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compare two or three banks side-by-side with explicit currency, unit scale, and reporting-basis compatibility checks.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Select Banks (2–3 recommended)
            </div>
            <div className="flex flex-wrap gap-2">
              {banks.map((b) => {
                const active = selectedBanks.includes(b.slug);
                return (
                  <button
                    key={b.slug}
                    type="button"
                    onClick={() => toggleBank(b.slug)}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2"
            >
              Metric to Compare
            </label>
            <select
              id="comparison-metric"
              value={selectedMetric}
              onChange={(e) => handleMetricChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            >
              {metrics.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.unit_type === 'percentage' ? '%' : 'Currency'})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {data.comparability.comparable ? (
        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            <strong>Directly Comparable:</strong> Same reporting currency (
            {data.comparability.currencies.join(', ')}) and reporting basis (
            {data.comparability.bases.join(', ')}).
          </span>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>Incompatible Currency / Basis Warning:</strong>{' '}
            {data.comparability.reason}{' '}
            {activeMetricDef?.unit_type === 'percentage'
              ? 'Dimensionless ratios (%) remain informative across institutions, though reporting-basis differences apply.'
              : 'Select percentage ratios (ROA, ROE, LDR, CIR) for cross-currency comparisons, or compare Ethiopian peers in ETB.'}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {activeMetricDef?.name ?? selectedMetric}{' '}
              {activeMetricDef?.unit_type === 'percentage'
                ? '(%)'
                : data.comparability.comparable
                ? `(${data.comparability.currencies[0] ?? ''} Billions)`
                : '(Native Currency Billions — Not FX Converted)'}
            </h2>
            {activeMetricDef?.formula_description && (
              <p className="text-xs text-slate-500">
                {activeMetricDef.formula_description}
              </p>
            )}
          </div>
          {loading && (
            <span className="text-xs text-slate-500">Updating...</span>
          )}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="period" tick={{ fontSize: 12 }} />
              <YAxis
                tick={{ fontSize: 12 }}
                unit={activeMetricDef?.unit_type === 'percentage' ? '%' : 'B'}
              />
              <Tooltip />
              <Legend />
              {distinctBankNames.map((bankName, idx) => (
                <Bar
                  key={bankName}
                  dataKey={bankName}
                  fill={colors[idx % colors.length]}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Verified Source Values
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-5 py-3">Bank</th>
                <th className="px-5 py-3">FY</th>
                <th className="px-5 py-3">Period End</th>
                <th className="px-5 py-3">Basis</th>
                <th className="px-5 py-3 text-right">Value</th>
                <th className="px-5 py-3">Source Page</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row) => (
                <tr
                  key={`${row.bank_slug}-${row.financial_year_label}-${row.metric_code}`}
                  className="hover:bg-slate-50/70"
                >
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {row.bank_name}
                  </td>
                  <td className="px-5 py-3 text-slate-700">
                    {row.financial_year_label}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{row.period_end}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={row.reporting_basis} />
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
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
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Report #{row.annual_report_id} • p. {row.evidence_pages[0]}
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
      </div>
    </div>
  );
}
