'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowUpRight, Filter, ShieldCheck } from 'lucide-react';
import { DashboardOverviewPayload } from '@/lib/types';
import { formatExactThousands, formatFinancialValue } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

interface OverviewClientProps {
  initialData: DashboardOverviewPayload;
}

export function OverviewClient({ initialData }: OverviewClientProps) {
  const [selectedBank, setSelectedBank] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  const allYears = useMemo(() => {
    const years = new Set<string>();
    for (const bs of initialData.series_by_bank) {
      for (const p of bs.periods) {
        years.add(p.financial_year_label);
      }
    }
    return Array.from(years);
  }, [initialData]);

  const filteredSeries = useMemo(() => {
    return initialData.series_by_bank
      .filter((bs) => selectedBank === 'all' || bs.bank.slug === selectedBank)
      .map((bs) => ({
        ...bs,
        periods: bs.periods.filter(
          (p) =>
            selectedYear === 'all' || p.financial_year_label === selectedYear
        ),
      }))
      .filter((bs) => bs.periods.length > 0);
  }, [initialData, selectedBank, selectedYear]);

  // Build ETB peer trend data (in ETB Billions for readable charts)
  const etbTrendData = useMemo(() => {
    const etbBanks = filteredSeries.filter(
      (bs) => bs.bank.currency_code === 'ETB'
    );
    const byYear: Record<string, Record<string, string | number>> = {};

    for (const bs of etbBanks) {
      for (const p of bs.periods) {
        if (!byYear[p.financial_year_label]) {
          byYear[p.financial_year_label] = { year: p.financial_year_label };
        }
        const assets = p.metrics.total_assets?.value ?? 0;
        const profit = p.metrics.net_profit?.value ?? 0;
        byYear[p.financial_year_label][`${bs.bank.slug}_assets`] = Number(
          (assets / 1_000_000).toFixed(2)
        );
        byYear[p.financial_year_label][`${bs.bank.slug}_profit`] = Number(
          (profit / 1_000_000).toFixed(2)
        );
      }
    }

    return Object.values(byYear);
  }, [filteredSeries]);

  // Build KES Co-op Bank Kenya trend data (in KES Billions)
  const kesTrendData = useMemo(() => {
    const kesBank = filteredSeries.find(
      (bs) => bs.bank.currency_code === 'KES'
    );
    if (!kesBank) return [];
    return kesBank.periods.map((p) => ({
      year: p.financial_year_label,
      assets: Number(((p.metrics.total_assets?.value ?? 0) / 1_000_000).toFixed(2)),
      deposits: Number(((p.metrics.total_deposits?.value ?? 0) / 1_000_000).toFixed(2)),
      net_profit: Number(((p.metrics.net_profit?.value ?? 0) / 1_000_000).toFixed(2)),
    }));
  }, [filteredSeries]);

  // Latest-period ratio comparison (dimensionless percentages)
  const latestRatioData = useMemo(() => {
    return filteredSeries.map((bs) => {
      const latest = bs.periods[bs.periods.length - 1];
      return {
        name: `${bs.bank.short_name} (${latest.financial_year_label})`,
        ROA: latest.metrics.roa_pct?.value ?? 0,
        ROE: latest.metrics.roe_pct?.value ?? 0,
        LDR: latest.metrics.loan_to_deposit_ratio_pct?.value ?? 0,
        CIR: latest.metrics.cost_to_income_ratio_pct?.value ?? 0,
      };
    });
  }, [filteredSeries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Financial Performance Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verified statement figures and deterministic ratios across 9 audited annual reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-xs">
          <Filter className="ml-1 h-4 w-4 text-slate-400" />
          <label className="sr-only" htmlFor="bank-filter">
            Filter by bank
          </label>
          <select
            id="bank-filter"
            value={selectedBank}
            onChange={(e) => setSelectedBank(e.target.value)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-800"
          >
            <option value="all">All Banks ({initialData.banks_count})</option>
            {initialData.series_by_bank.map((bs) => (
              <option key={bs.bank.slug} value={bs.bank.slug}>
                {bs.bank.short_name} ({bs.bank.currency_code})
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="year-filter">
            Filter by financial year
          </label>
          <select
            id="year-filter"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-800"
          >
            <option value="all">All Periods</option>
            {allYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!initialData.comparability.comparable && selectedBank === 'all' && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-semibold">Currency &amp; Basis Guard Active:</span>{' '}
            {initialData.comparability.reason} Monetary charts below are grouped by reporting currency so ETB and KES totals are never conflated.
          </div>
        </div>
      )}

      {filteredSeries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No verified periods match the current bank and year filter combination.
        </div>
      ) : (
        <>
          {/* Bank Snapshot KPI Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {filteredSeries.map((bs) => {
              const latest = bs.periods[bs.periods.length - 1];
              const assets = latest.metrics.total_assets;
              const deposits = latest.metrics.total_deposits;
              const loans = latest.metrics.loans_and_advances;
              const netProfit = latest.metrics.net_profit;
              const assetsYoy = latest.derived_calculations.assets_yoy_growth_pct?.value;
              const profitYoy = latest.derived_calculations.net_profit_yoy_growth_pct?.value;
              const sourceReportId = assets?.evidence?.[0]?.annual_report_id;
              const sourcePage = assets?.evidence?.[0]?.page_number;

              return (
                <section
                  key={bs.bank.slug}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/banks/${bs.bank.slug}`}
                          className="text-base font-semibold text-slate-900 hover:text-emerald-700 inline-flex items-center gap-1"
                        >
                          {bs.bank.name}
                          <ArrowUpRight className="h-4 w-4 text-slate-400" />
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span>FY {latest.financial_year_label}</span>
                          <span>•</span>
                          <span>Ended {latest.period_end}</span>
                        </div>
                      </div>
                      <StatusBadge status="verified" />
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusBadge status={latest.reporting_basis} />
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {latest.currency_code} ({latest.unit_scale})
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                      <div>
                        <dt className="text-xs text-slate-500">Total Assets</dt>
                        <dd className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">
                          {formatFinancialValue(assets?.value, latest.currency_code, latest.unit_scale)}
                        </dd>
                        <dd className="text-[11px] text-slate-500 tabular-nums">
                          {assetsYoy !== null && assetsYoy !== undefined
                            ? `YoY ${assetsYoy >= 0 ? '+' : ''}${assetsYoy.toFixed(1)}%`
                            : formatExactThousands(assets?.value, latest.currency_code, latest.unit_scale)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs text-slate-500">Net Profit</dt>
                        <dd className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">
                          {formatFinancialValue(netProfit?.value, latest.currency_code, latest.unit_scale)}
                        </dd>
                        <dd className="text-[11px] text-slate-500 tabular-nums">
                          {profitYoy !== null && profitYoy !== undefined
                            ? `YoY ${profitYoy >= 0 ? '+' : ''}${profitYoy.toFixed(1)}%`
                            : formatExactThousands(netProfit?.value, latest.currency_code, latest.unit_scale)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs text-slate-500">Customer Deposits</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-800 tabular-nums">
                          {formatFinancialValue(deposits?.value, latest.currency_code, latest.unit_scale)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs text-slate-500">Loans &amp; Advances</dt>
                        <dd className="mt-0.5 text-sm font-semibold text-slate-800 tabular-nums">
                          {formatFinancialValue(loans?.value, latest.currency_code, latest.unit_scale)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs text-slate-500">ROA / ROE</dt>
                        <dd className="mt-0.5 text-sm font-medium text-slate-800 tabular-nums">
                          {latest.metrics.roa_pct?.value?.toFixed(2) ?? '—'}% /{' '}
                          {latest.metrics.roe_pct?.value?.toFixed(2) ?? '—'}%
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs text-slate-500">LDR / CIR</dt>
                        <dd className="mt-0.5 text-sm font-medium text-slate-800 tabular-nums">
                          {latest.metrics.loan_to_deposit_ratio_pct?.value?.toFixed(1) ?? '—'}% /{' '}
                          {latest.metrics.cost_to_income_ratio_pct?.value?.toFixed(1) ?? '—'}%
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    {sourceReportId && sourcePage ? (
                      <Link
                        href={`/reports/${sourceReportId}?page=${sourcePage}`}
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verify Balance Sheet (p. {sourcePage})
                      </Link>
                    ) : (
                      <span className="text-slate-400">Source verified</span>
                    )}
                    <Link
                      href={`/banks/${bs.bank.slug}`}
                      className="font-medium text-slate-700 hover:text-slate-900"
                    >
                      3-Year Profile →
                    </Link>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Trend Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {etbTrendData.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Ethiopian Peers: Total Assets (ETB Billions)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Zemen Bank vs. Coopbank Oromia • Bank-only • Fiscal years ending 30 June
                    </p>
                  </div>
                  <StatusBadge status="verified" label="ETB" />
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={etbTrendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} unit="B" />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="zemen-bank_assets"
                        name="Zemen Bank (ETB B)"
                        stroke="#0f766e"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="coopbank-oromia_assets"
                        name="Coopbank Oromia (ETB B)"
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {kesTrendData.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Co-op Bank Kenya: Scale &amp; Profit (KES Billions)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Consolidated Group • Calendar years ending 31 December
                    </p>
                  </div>
                  <StatusBadge status="consolidated" label="KES" />
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={kesTrendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} unit="B" />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="assets" name="Total Assets (KES B)" fill="#1e293b" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="deposits" name="Customer Deposits (KES B)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="net_profit" name="Net Profit (KES B)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Dimensionless Ratio Comparison */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Profitability &amp; Efficiency Ratios (% — Latest Selected Period)
                </h2>
                <p className="text-xs text-slate-500">
                  Deterministically computed from verified figures. See Methodology for operating-expense impairment differences.
                </p>
              </div>
              <Link
                href="/compare"
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Open Full Multi-Bank Comparison →
              </Link>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latestRatioData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ROA" name="ROA (%)" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ROE" name="ROE (%)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="LDR" name="Loan-to-Deposit (%)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="CIR" name="Cost-to-Income (%)" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
