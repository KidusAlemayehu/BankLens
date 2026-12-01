'use client';

import React from 'react';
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
import { BankPeriodData } from '@/lib/types';
import { CHART_PALETTE, CHART_TOOLTIP_STYLE } from '@/lib/chartTheme';
import { Card } from '@/components/ui/Primitives';

export function BankTrendCharts({
  periods,
  currencyCode,
}: {
  periods: BankPeriodData[];
  currencyCode: string;
}) {
  const chartData = periods.map((p) => ({
    year: p.financial_year_label,
    assets: Number(((p.metrics.total_assets?.value ?? 0) / 1_000_000).toFixed(2)),
    deposits: Number(((p.metrics.total_deposits?.value ?? 0) / 1_000_000).toFixed(2)),
    loans: Number(((p.metrics.loans_and_advances?.value ?? 0) / 1_000_000).toFixed(2)),
    net_profit: Number(((p.metrics.net_profit?.value ?? 0) / 1_000_000).toFixed(2)),
  }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="text-base font-medium text-[#172B2A]">
          Balance Sheet Trajectory ({currencyCode} Billions)
        </h2>
        <p className="mb-4 text-xs text-[#64748B]">
          Total Assets, Customer Deposits, and Loans &amp; Advances
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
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
                name="Assets"
                fill={CHART_PALETTE.primary}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="deposits"
                name="Deposits"
                fill={CHART_PALETTE.secondary}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="loans"
                name="Loans"
                fill={CHART_PALETTE.third}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-medium text-[#172B2A]">
          Net Profit Trajectory ({currencyCode} Billions)
        </h2>
        <p className="mb-4 text-xs text-[#64748B]">
          Audited Profit After Tax across reported years
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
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
                dataKey="net_profit"
                name="Net Profit"
                fill={CHART_PALETTE.primary}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
