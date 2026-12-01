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
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Balance Sheet Trajectory ({currencyCode} Billions)
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Total Assets, Customer Deposits, and Loans &amp; Advances
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} unit="B" />
              <Tooltip />
              <Legend />
              <Bar dataKey="assets" name="Assets" fill="#0f172a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="deposits" name="Deposits" fill="#0d9488" radius={[4, 4, 0, 0]} />
              <Bar dataKey="loans" name="Loans" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Net Profit Trajectory ({currencyCode} Billions)
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Audited Profit After Tax across reported years
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} unit="B" />
              <Tooltip />
              <Legend />
              <Bar dataKey="net_profit" name="Net Profit" fill="#059669" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
