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
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import type {
  BankPeriodData,
  DashboardOverviewPayload,
  RegisteredBankOverviewItem,
} from '@/lib/types';
import { formatExactThousands, formatFinancialValue } from '@/lib/api';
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

interface OverviewClientProps {
  initialData: DashboardOverviewPayload;
}

function formatYoyIndicator(
  value: number | null | undefined,
  higherIsBetter: boolean = true
): { text: string; toneClass: string } {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { text: 'Base period', toneClass: 'text-[#64748B]' };
  }
  const sign = value >= 0 ? '+' : '';
  const text = `${sign}${value.toFixed(1)}% YoY`;
  if (Math.abs(value) < 0.05) {
    return { text, toneClass: 'text-[#64748B]' };
  }
  const favorable = higherIsBetter ? value > 0 : value < 0;
  return {
    text,
    toneClass: favorable ? 'text-[#15803D]' : 'text-[#DC2626]',
  };
}

function getRatioValue(
  period: BankPeriodData,
  reportedCode: string,
  derivedCode: string
): number | null {
  const reported = period.metrics[reportedCode]?.value;
  if (reported !== undefined && reported !== null && !Number.isNaN(reported)) {
    return reported;
  }
  const derived = period.derived_calculations?.[derivedCode]?.value;
  if (derived !== undefined && derived !== null && !Number.isNaN(derived)) {
    return derived;
  }
  return null;
}

function toBillions(
  value: number | undefined,
  unitScale: string
): number {
  if (value === undefined || Number.isNaN(value)) return 0;
  if (unitScale === 'thousands') return Number((value / 1_000_000).toFixed(2));
  if (unitScale === 'millions') return Number((value / 1_000).toFixed(2));
  if (unitScale === 'billions') return Number(value.toFixed(2));
  return Number((value / 1_000_000_000).toFixed(2));
}

export function OverviewClient({ initialData }: OverviewClientProps) {
  const [selectedBank, setSelectedBank] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');

  const allRegisteredBanks: RegisteredBankOverviewItem[] = useMemo(() => {
    if (initialData.registered_banks && initialData.registered_banks.length > 0) {
      return initialData.registered_banks;
    }
    return initialData.series_by_bank.map((bs) => ({
      id: bs.bank.id,
      slug: bs.bank.slug,
      name: bs.bank.name,
      short_name: bs.bank.short_name,
      country: bs.bank.country,
      currency_code: bs.bank.currency_code,
      annual_reports_count: bs.periods.length,
      verified_reports_count: bs.periods.length,
      pending_reports_count: 0,
      has_verified_metrics: true,
    }));
  }, [initialData]);

  const pendingInstitutions = useMemo(() => {
    const verifiedSlugs = new Set(
      initialData.series_by_bank.map((bs) => bs.bank.slug)
    );
    return allRegisteredBanks.filter(
      (b) =>
        (!verifiedSlugs.has(b.slug) || !b.has_verified_metrics) &&
        (selectedBank === 'all' || selectedBank === b.slug)
    );
  }, [allRegisteredBanks, initialData.series_by_bank, selectedBank]);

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

  // Dynamically group verified bank series by reporting currency so newly added banks/currencies automatically chart cleanly.
  const currencyChartGroups = useMemo(() => {
    const byCurrency = new Map<string, typeof filteredSeries>();
    for (const bs of filteredSeries) {
      const ccy = bs.bank.currency_code;
      const list = byCurrency.get(ccy) ?? [];
      list.push(bs);
      byCurrency.set(ccy, list);
    }

    return Array.from(byCurrency.entries()).map(([currencyCode, banks]) => {
      if (banks.length === 1) {
        const single = banks[0];
        return {
          currencyCode,
          mode: 'single' as const,
          banks,
          data: single.periods.map((p) => ({
            year: p.financial_year_label,
            assets: toBillions(p.metrics.total_assets?.value, p.unit_scale),
            deposits: toBillions(p.metrics.total_deposits?.value, p.unit_scale),
            net_profit: toBillions(p.metrics.net_profit?.value, p.unit_scale),
          })),
        };
      }

      const byYear: Record<string, Record<string, string | number>> = {};
      for (const bs of banks) {
        for (const p of bs.periods) {
          if (!byYear[p.financial_year_label]) {
            byYear[p.financial_year_label] = { year: p.financial_year_label };
          }
          byYear[p.financial_year_label][`${bs.bank.slug}_assets`] = toBillions(
            p.metrics.total_assets?.value,
            p.unit_scale
          );
        }
      }

      return {
        currencyCode,
        mode: 'multi' as const,
        banks,
        data: Object.values(byYear),
      };
    });
  }, [filteredSeries]);

  const latestRatioData = useMemo(() => {
    return filteredSeries.map((bs) => {
      const latest = bs.periods[bs.periods.length - 1];
      return {
        name: `${bs.bank.short_name} (${latest.financial_year_label})`,
        ROA: getRatioValue(latest, 'roa_pct', 'roa_computed_pct') ?? 0,
        ROE: getRatioValue(latest, 'roe_pct', 'roe_computed_pct') ?? 0,
        LDR:
          getRatioValue(
            latest,
            'loan_to_deposit_ratio_pct',
            'loan_to_deposit_ratio_pct'
          ) ?? 0,
        CIR:
          getRatioValue(
            latest,
            'cost_to_income_ratio_pct',
            'cost_to_income_ratio_pct'
          ) ?? 0,
      };
    });
  }, [filteredSeries]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Financial Performance Overview"
        description={`Verified statement figures and deterministic ratios across ${allRegisteredBanks.length} registered institutions.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <label
                htmlFor="bank-filter"
                className="block text-[11px] font-medium text-[#64748B] mb-1"
              >
                Institution
              </label>
              <select
                id="bank-filter"
                value={selectedBank}
                onChange={(e) => setSelectedBank(e.target.value)}
                className="h-9 rounded-lg border border-[#DFE7E3] bg-white px-3 text-sm text-[#172B2A]"
              >
                <option value="all">
                  All Banks ({allRegisteredBanks.length})
                </option>
                {allRegisteredBanks.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.short_name} ({b.currency_code}
                    {b.has_verified_metrics ? '' : ' · Pending Verification'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="year-filter"
                className="block text-[11px] font-medium text-[#64748B] mb-1"
              >
                Financial Year
              </label>
              <select
                id="year-filter"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="h-9 rounded-lg border border-[#DFE7E3] bg-white px-3 text-sm text-[#172B2A]"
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
        }
      />

      {!initialData.comparability.comparable && selectedBank === 'all' && (
        <NoticeBanner tone="warning" title="Currency & Basis Guard Active:">
          {initialData.comparability.reason} Monetary charts below are separated
          by currency so balances in different currencies are never conflated.
        </NoticeBanner>
      )}

      {pendingInstitutions.length > 0 && (
        <Card className="p-5 space-y-3 border-[#FDE68A] bg-[#FFFBEB]/40">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#D97706]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[#172B2A]">
                Registered Institutions Awaiting Verified Metrics ({pendingInstitutions.length})
              </h2>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline"
            >
              <span>Upload or Verify Reports</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
          </div>
          <p className="text-xs text-[#64748B]">
            Newly registered banks and uploaded annual reports appear in verified dashboard KPIs once at least one extracted metric is verified by an authorized reviewer.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pendingInstitutions.map((b) => (
              <div
                key={b.slug}
                className="flex flex-col justify-between rounded-lg border border-[#DFE7E3] bg-white p-3.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/banks/${b.slug}`}
                      className="text-sm font-semibold text-[#172B2A] hover:text-[#0F766E]"
                    >
                      {b.name}
                    </Link>
                    <StatusBadge status="pending_review" />
                  </div>
                  <div className="mt-1 text-xs text-[#64748B]">
                    {b.country} · {b.currency_code} · {b.annual_reports_count}{' '}
                    report{b.annual_reports_count === 1 ? '' : 's'}
                    {b.pending_reports_count > 0
                      ? ` (${b.pending_reports_count} awaiting review)`
                      : ''}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#DFE7E3] pt-2.5 text-xs">
                  <Link
                    href={`/reports?bank=${b.slug}`}
                    className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Review Reports</span>
                  </Link>
                  <Link
                    href={`/banks/${b.slug}`}
                    className="text-[#64748B] hover:text-[#172B2A]"
                  >
                    Profile
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {filteredSeries.length === 0 ? (
        pendingInstitutions.length === 0 && (
          <EmptyState
            title="No verified periods match the current filter"
            description="Select All Periods or choose a financial year aligned with the selected institution."
          />
        )
      ) : (
        <>
          {/* Bank Snapshot KPI Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {filteredSeries.map((bs) => {
              const latest = bs.periods[bs.periods.length - 1];
              const previous =
                bs.periods.length > 1
                  ? bs.periods[bs.periods.length - 2]
                  : null;
              const assets = latest.metrics.total_assets;
              const deposits = latest.metrics.total_deposits;
              const loans = latest.metrics.loans_and_advances;
              const netProfit = latest.metrics.net_profit;
              const opExp = latest.metrics.operating_expenses;
              const assetsYoy = formatYoyIndicator(
                latest.derived_calculations.assets_yoy_growth_pct?.value,
                true
              );
              const profitYoy = formatYoyIndicator(
                latest.derived_calculations.net_profit_yoy_growth_pct?.value,
                true
              );
              const depositsYoy = formatYoyIndicator(
                latest.derived_calculations.deposits_yoy_growth_pct?.value,
                true
              );
              const roa = getRatioValue(latest, 'roa_pct', 'roa_computed_pct');
              const roe = getRatioValue(latest, 'roe_pct', 'roe_computed_pct');
              const ldr = getRatioValue(
                latest,
                'loan_to_deposit_ratio_pct',
                'loan_to_deposit_ratio_pct'
              );
              const cir = getRatioValue(
                latest,
                'cost_to_income_ratio_pct',
                'cost_to_income_ratio_pct'
              );
              const sourceReportId = assets?.evidence?.[0]?.annual_report_id;
              const sourcePage = assets?.evidence?.[0]?.page_number;

              return (
                <Card
                  key={bs.bank.slug}
                  className="p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/banks/${bs.bank.slug}`}
                          className="text-[15px] font-semibold text-[#172B2A] hover:text-[#0F766E] inline-flex items-center gap-1"
                        >
                          <span>{bs.bank.name}</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 text-[#94A3B8]"
                            strokeWidth={1.75}
                          />
                        </Link>
                        <div className="mt-1 text-xs text-[#64748B]">
                          FY {latest.financial_year_label}
                          {latest.period_end ? ` (ended ${latest.period_end})` : ''}
                          {previous
                            ? ` vs FY ${previous.financial_year_label}`
                            : ''}
                        </div>
                      </div>
                      <StatusBadge status="verified" />
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <StatusBadge status={latest.reporting_basis} />
                      <span className="inline-flex items-center rounded-md border border-[#DFE7E3] bg-[#F7FAF9] px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                        {latest.currency_code} ({latest.unit_scale})
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#DFE7E3] pt-4">
                      <div>
                        <dt className="text-xs font-medium text-[#64748B]">
                          Total Assets
                        </dt>
                        <dd className="mt-0.5 text-[22px] font-semibold tracking-tight text-[#172B2A] tabular-nums">
                          {formatFinancialValue(
                            assets?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        </dd>
                        <dd
                          className={`text-[11px] font-medium tabular-nums ${assetsYoy.toneClass}`}
                          title={formatExactThousands(
                            assets?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        >
                          {assetsYoy.text}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs font-medium text-[#64748B]">
                          Net Profit
                        </dt>
                        <dd className="mt-0.5 text-[22px] font-semibold tracking-tight text-[#172B2A] tabular-nums">
                          {formatFinancialValue(
                            netProfit?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        </dd>
                        <dd
                          className={`text-[11px] font-medium tabular-nums ${profitYoy.toneClass}`}
                          title={formatExactThousands(
                            netProfit?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        >
                          {profitYoy.text}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs font-medium text-[#64748B]">
                          Customer Deposits
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-[#172B2A] tabular-nums">
                          {formatFinancialValue(
                            deposits?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        </dd>
                        <dd
                          className={`text-[11px] font-medium tabular-nums ${depositsYoy.toneClass}`}
                        >
                          {depositsYoy.text}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs font-medium text-[#64748B]">
                          Loans &amp; Advances
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold text-[#172B2A] tabular-nums">
                          {formatFinancialValue(
                            loans?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        </dd>
                        <dd className="text-[11px] text-[#64748B] tabular-nums">
                          OpEx:{' '}
                          {formatFinancialValue(
                            opExp?.value,
                            latest.currency_code,
                            latest.unit_scale
                          )}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs font-medium text-[#64748B]">
                          ROA / ROE
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium text-[#172B2A] tabular-nums">
                          {roa !== null ? roa.toFixed(2) : '—'}% /{' '}
                          {roe !== null ? roe.toFixed(2) : '—'}%
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs font-medium text-[#64748B]">
                          LDR / CIR
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium text-[#172B2A] tabular-nums">
                          {ldr !== null ? ldr.toFixed(1) : '—'}% /{' '}
                          {cir !== null ? cir.toFixed(1) : '—'}%
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#DFE7E3] pt-3 text-xs">
                    {sourceReportId && sourcePage ? (
                      <Link
                        href={`/reports/${sourceReportId}?page=${sourcePage}`}
                        className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:text-[#0D9488]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Verify Balance Sheet (p. {sourcePage})</span>
                      </Link>
                    ) : (
                      <span className="text-[#94A3B8]">Source verified</span>
                    )}
                    <Link
                      href={`/banks/${bs.bank.slug}`}
                      className="inline-flex items-center gap-1 font-medium text-[#172B2A] hover:text-[#0F766E]"
                    >
                      <span>Profile &amp; Financials</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Currency-Separated Dynamic Trend Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {currencyChartGroups.map((grp) => (
              <Card key={grp.currencyCode} className="p-5">
                <div className="mb-4 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-medium text-[#172B2A]">
                      {grp.mode === 'multi'
                        ? `${grp.currencyCode} Peers: Total Assets (${grp.currencyCode} Billions)`
                        : `${grp.banks[0].bank.short_name}: Scale & Profit (${grp.currencyCode} Billions)`}
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {grp.banks.map((b) => b.bank.short_name).join(' vs. ')}
                    </p>
                  </div>
                  <StatusBadge status="verified" label={grp.currencyCode} />
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {grp.mode === 'multi' ? (
                      <LineChart data={grp.data}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={CHART_PALETTE.grid}
                        />
                        <XAxis
                          dataKey="year"
                          tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                          unit="B"
                        />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        {grp.banks.map((bs, idx) => (
                          <Line
                            key={bs.bank.slug}
                            type="monotone"
                            dataKey={`${bs.bank.slug}_assets`}
                            name={`${bs.bank.short_name} (${grp.currencyCode} B)`}
                            stroke={
                              CHART_SERIES_COLORS[
                                idx % CHART_SERIES_COLORS.length
                              ]
                            }
                            strokeWidth={2}
                            dot={{ r: 3.5 }}
                            isAnimationActive={false}
                          />
                        ))}
                      </LineChart>
                    ) : (
                      <BarChart data={grp.data}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={CHART_PALETTE.grid}
                        />
                        <XAxis
                          dataKey="year"
                          tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                          unit="B"
                        />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar
                          dataKey="assets"
                          name={`Total Assets (${grp.currencyCode} B)`}
                          fill={CHART_PALETTE.primary}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />
                        <Bar
                          dataKey="deposits"
                          name={`Customer Deposits (${grp.currencyCode} B)`}
                          fill={CHART_PALETTE.secondary}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />
                        <Bar
                          dataKey="net_profit"
                          name={`Net Profit (${grp.currencyCode} B)`}
                          fill={CHART_PALETTE.third}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </Card>
            ))}
          </div>

          {/* Dimensionless Ratio Comparison */}
          <Card className="p-5">
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-medium text-[#172B2A]">
                  Profitability &amp; Efficiency Ratios (% — Latest Selected Period)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Deterministically computed from verified statement figures. Review Methodology for impairment expense presentation differences.
                </p>
              </div>
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D9488]"
              >
                <span>Open Multi-Bank Comparison</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latestRatioData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART_PALETTE.grid}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: CHART_PALETTE.axisText }}
                    unit="%"
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="ROA"
                    name="ROA (%)"
                    fill={CHART_PALETTE.primary}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="ROE"
                    name="ROE (%)"
                    fill={CHART_PALETTE.secondary}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="LDR"
                    name="Loan-to-Deposit (%)"
                    fill={CHART_PALETTE.third}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="CIR"
                    name="Cost-to-Income (%)"
                    fill={CHART_PALETTE.fourth}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
